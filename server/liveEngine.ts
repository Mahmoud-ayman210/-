import { WebSocket } from 'ws';
import { getQuestionsForCompetition, ServerQuestion } from './questionVault.ts';

export interface LiveParticipant {
  uid: string;
  displayName: string;
  teamId: string;
  teamName: string;
  avatarUrl: string;
  isSpectator: boolean;
  socket: WebSocket;
}

export interface TeamStanding {
  teamId: string;
  teamName: string;
  avatarUrl: string;
  score: number;
  correctCount: number;
  answersCount: number;
  totalResponseMs: number;
  lastDelta: number;
  lastCorrect: boolean | null;
  lockedCurrentQuestion: boolean;
}

export interface FinishedCompetitionRecord {
  id: string;
  competitionId: string;
  competitionTitle: string;
  category: string;
  winnerTeamId: string;
  winnerTeamName: string;
  standings: {
    rank: number;
    teamId: string;
    teamName: string;
    avatarUrl: string;
    score: number;
    correctCount: number;
    avgResponseMs: number;
  }[];
  finishedAt: string;
}

interface AnswerSubmission {
  teamId: string;
  selectedIndex: number;
  isCorrect: boolean;
  pointsAwarded: number;
  speedBonus: number;
  responseMs: number;
  submittedByUid: string;
  submittedByName: string;
}

interface LiveRoom {
  competitionId: string;
  title: string;
  category: string;
  status: 'lobby' | 'question' | 'reveal' | 'finished';
  questions: ServerQuestion[];
  currentIndex: number;
  questionStartedAt: number;
  remainingSeconds: number;
  timePerQuestion: number;
  basePoints: number;
  speedBonusMax: number;
  participants: Map<string, LiveParticipant>;
  standings: Map<string, TeamStanding>;
  currentAnswers: Map<string, AnswerSubmission>; // keyed by teamId for current question (prevents duplicates!)
  timerHandle: ReturnType<typeof setInterval> | null;
  revealTimeout: ReturnType<typeof setTimeout> | null;
  hostUid: string;
}

const rooms = new Map<string, LiveRoom>();
const finishedRecords: FinishedCompetitionRecord[] = [];

export function getFinishedHistory(): FinishedCompetitionRecord[] {
  return finishedRecords.slice(0, 30);
}

function getSortedLeaderboard(room: LiveRoom): TeamStanding[] {
  return Array.from(room.standings.values()).sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (b.correctCount !== a.correctCount) return b.correctCount - a.correctCount;
    return a.totalResponseMs - b.totalResponseMs;
  });
}

function sanitizeCurrentQuestion(room: LiveRoom) {
  const q = room.questions[room.currentIndex];
  if (!q) return null;
  return {
    id: q.id,
    category: q.category,
    text: q.text,
    options: q.options,
    imageUrl: q.imageUrl,
    timeLimit: room.timePerQuestion || q.timeLimit,
    points: room.basePoints || q.points,
  };
}

function buildRoomSnapshot(room: LiveRoom) {
  const activeTeams = Array.from(room.standings.values()).length;
  const connectedParticipants = Array.from(room.participants.values()).map((p) => ({
    uid: p.uid,
    displayName: p.displayName,
    teamId: p.teamId,
    teamName: p.teamName,
    avatarUrl: p.avatarUrl,
    isSpectator: p.isSpectator,
  }));

  return {
    competitionId: room.competitionId,
    title: room.title,
    category: room.category,
    status: room.status,
    currentIndex: room.currentIndex,
    totalQuestions: room.questions.length,
    remainingSeconds: room.remainingSeconds,
    timePerQuestion: room.timePerQuestion,
    basePoints: room.basePoints,
    speedBonusMax: room.speedBonusMax,
    question: room.status === 'question' || room.status === 'reveal' ? sanitizeCurrentQuestion(room) : null,
    leaderboard: getSortedLeaderboard(room),
    participants: connectedParticipants,
    activeTeamsCount: activeTeams,
    hostUid: room.hostUid,
  };
}

function broadcast(room: LiveRoom, payload: Record<string, unknown>) {
  const msg = JSON.stringify(payload);
  for (const participant of room.participants.values()) {
    if (participant.socket.readyState === WebSocket.OPEN) {
      participant.socket.send(msg);
    }
  }
}

function clearTimers(room: LiveRoom) {
  if (room.timerHandle) {
    clearInterval(room.timerHandle);
    room.timerHandle = null;
  }
  if (room.revealTimeout) {
    clearTimeout(room.revealTimeout);
    room.revealTimeout = null;
  }
}

function finishCompetition(room: LiveRoom) {
  clearTimers(room);
  room.status = 'finished';

  const leaderboard = getSortedLeaderboard(room);
  const winner = leaderboard[0];

  const record: FinishedCompetitionRecord = {
    id: `res_${room.competitionId}_${Date.now()}`,
    competitionId: room.competitionId,
    competitionTitle: room.title,
    category: room.category,
    winnerTeamId: winner ? winner.teamId : '',
    winnerTeamName: winner ? winner.teamName : 'لا يوجد فائز',
    standings: leaderboard.map((item, idx) => ({
      rank: idx + 1,
      teamId: item.teamId,
      teamName: item.teamName,
      avatarUrl: item.avatarUrl,
      score: item.score,
      correctCount: item.correctCount,
      avgResponseMs: item.answersCount > 0 ? Math.round(item.totalResponseMs / item.answersCount) : 0,
    })),
    finishedAt: new Date().toISOString(),
  };

  finishedRecords.unshift(record);
  if (finishedRecords.length > 50) finishedRecords.pop();

  broadcast(room, {
    type: 'competition:finished',
    state: buildRoomSnapshot(room),
    result: record,
  });
}

function revealCurrentQuestion(room: LiveRoom) {
  clearTimers(room);
  room.status = 'reveal';

  const q = room.questions[room.currentIndex];
  const answersSummary: Record<string, { selectedIndex: number; isCorrect: boolean; pointsAwarded: number; speedBonus: number }> = {};
  for (const [teamId, ans] of room.currentAnswers.entries()) {
    answersSummary[teamId] = {
      selectedIndex: ans.selectedIndex,
      isCorrect: ans.isCorrect,
      pointsAwarded: ans.pointsAwarded,
      speedBonus: ans.speedBonus,
    };
  }

  broadcast(room, {
    type: 'question:reveal',
    correctIndex: q ? q.correctIndex : 0,
    explanation: q ? q.explanation : '',
    answersSummary,
    state: buildRoomSnapshot(room),
  });

  room.revealTimeout = setTimeout(() => {
    if (room.currentIndex + 1 >= room.questions.length) {
      finishCompetition(room);
    } else {
      room.currentIndex += 1;
      startQuestionPhase(room);
    }
  }, 4200);
}

function startQuestionPhase(room: LiveRoom) {
  clearTimers(room);
  const q = room.questions[room.currentIndex];
  if (!q) {
    finishCompetition(room);
    return;
  }

  room.status = 'question';
  room.currentAnswers.clear();
  for (const standing of room.standings.values()) {
    standing.lockedCurrentQuestion = false;
    standing.lastDelta = 0;
    standing.lastCorrect = null;
  }

  const duration = room.timePerQuestion || q.timeLimit || 20;
  room.remainingSeconds = duration;
  room.questionStartedAt = Date.now();

  broadcast(room, {
    type: 'question:started',
    state: buildRoomSnapshot(room),
  });

  room.timerHandle = setInterval(() => {
    room.remainingSeconds = Math.max(0, room.remainingSeconds - 1);
    broadcast(room, {
      type: 'timer:tick',
      remainingSeconds: room.remainingSeconds,
    });
    if (room.remainingSeconds <= 0) {
      revealCurrentQuestion(room);
    }
  }, 1000);
}

export function getOrCreateRoom(params: {
  competitionId: string;
  title: string;
  category: string;
  questionIds: string[];
  timePerQuestion: number;
  basePoints: number;
  speedBonusMax: number;
  hostUid: string;
}): LiveRoom {
  const existing = rooms.get(params.competitionId);
  if (existing && existing.status !== 'finished') {
    return existing;
  }

  const questions = getQuestionsForCompetition(params.questionIds, params.category);
  const room: LiveRoom = {
    competitionId: params.competitionId,
    title: params.title || 'مواجهة مباشرة',
    category: params.category || 'mixed',
    status: 'lobby',
    questions,
    currentIndex: 0,
    questionStartedAt: 0,
    remainingSeconds: params.timePerQuestion || 20,
    timePerQuestion: params.timePerQuestion || 20,
    basePoints: params.basePoints || 100,
    speedBonusMax: params.speedBonusMax ?? 50,
    participants: new Map(),
    standings: new Map(),
    currentAnswers: new Map(),
    timerHandle: null,
    revealTimeout: null,
    hostUid: params.hostUid,
  };

  rooms.set(params.competitionId, room);
  return room;
}

export function handleRoomJoin(
  socket: WebSocket,
  payload: {
    competitionId: string;
    title: string;
    category: string;
    questionIds: string[];
    timePerQuestion: number;
    basePoints: number;
    speedBonusMax: number;
    uid: string;
    displayName: string;
    teamId: string;
    teamName: string;
    avatarUrl: string;
    isSpectator: boolean;
  }
) {
  const room = getOrCreateRoom({
    competitionId: payload.competitionId,
    title: payload.title,
    category: payload.category,
    questionIds: payload.questionIds,
    timePerQuestion: payload.timePerQuestion,
    basePoints: payload.basePoints,
    speedBonusMax: payload.speedBonusMax,
    hostUid: payload.uid,
  });

  if (!room.hostUid) {
    room.hostUid = payload.uid;
  }

  room.participants.set(payload.uid, {
    uid: payload.uid,
    displayName: payload.displayName,
    teamId: payload.teamId,
    teamName: payload.teamName,
    avatarUrl: payload.avatarUrl,
    isSpectator: payload.isSpectator,
    socket,
  });

  if (!payload.isSpectator && payload.teamId && !room.standings.has(payload.teamId)) {
    room.standings.set(payload.teamId, {
      teamId: payload.teamId,
      teamName: payload.teamName,
      avatarUrl: payload.avatarUrl,
      score: 0,
      correctCount: 0,
      answersCount: 0,
      totalResponseMs: 0,
      lastDelta: 0,
      lastCorrect: null,
      lockedCurrentQuestion: false,
    });
  }

  broadcast(room, {
    type: 'room:state',
    state: buildRoomSnapshot(room),
  });

  return room;
}

export function handleStartMatch(competitionId: string, uid: string, isAdmin: boolean): { ok: boolean; error?: string } {
  const room = rooms.get(competitionId);
  if (!room) {
    return { ok: false, error: 'الغرفة غير موجودة حالياً' };
  }
  if (room.status !== 'lobby') {
    return { ok: false, error: 'بدأت المسابقة بالفعل' };
  }
  if (!isAdmin && room.hostUid !== uid && !room.participants.has(uid)) {
    return { ok: false, error: 'ليس لديك صلاحية بدء هذه المسابقة' };
  }

  room.currentIndex = 0;
  startQuestionPhase(room);
  return { ok: true };
}

export function handleResetRoom(competitionId: string, uid: string, isAdmin: boolean) {
  const room = rooms.get(competitionId);
  if (!room) return;
  if (!isAdmin && room.hostUid !== uid) return;
  clearTimers(room);
  room.status = 'lobby';
  room.currentIndex = 0;
  room.currentAnswers.clear();
  for (const standing of room.standings.values()) {
    standing.score = 0;
    standing.correctCount = 0;
    standing.answersCount = 0;
    standing.totalResponseMs = 0;
    standing.lastDelta = 0;
    standing.lastCorrect = null;
    standing.lockedCurrentQuestion = false;
  }
  broadcast(room, {
    type: 'room:state',
    state: buildRoomSnapshot(room),
  });
}

export function handleSubmitAnswer(params: {
  competitionId: string;
  uid: string;
  selectedIndex: number;
}): { ok: boolean; error?: string; pointsAwarded?: number; isCorrect?: boolean } {
  const room = rooms.get(params.competitionId);
  if (!room) {
    return { ok: false, error: 'الغرفة غير نشطة حالياً' };
  }
  if (room.status !== 'question') {
    return { ok: false, error: 'انتهى وقت استقبال الإجابات لهذا السؤال' };
  }

  const participant = room.participants.get(params.uid);
  if (!participant || participant.isSpectator || !participant.teamId) {
    return { ok: false, error: 'لا يمكن للمتفرجين إرسال إجابات' };
  }

  if (typeof params.selectedIndex !== 'number' || params.selectedIndex < 0 || params.selectedIndex > 3) {
    return { ok: false, error: 'اختيار إجابة غير صالح' };
  }

  // منع تكرار الإجابة لنفس الفريق في السؤال نفسه
  if (room.currentAnswers.has(participant.teamId)) {
    return { ok: false, error: 'تم تسجيل إجابة فريقك مسبقاً لهذا السؤال' };
  }

  const q = room.questions[room.currentIndex];
  if (!q) {
    return { ok: false, error: 'السؤال غير متاح' };
  }

  const now = Date.now();
  const durationMs = (room.timePerQuestion || q.timeLimit || 20) * 1000;
  const elapsedMs = Math.max(0, Math.min(durationMs, now - room.questionStartedAt));
  const isCorrect = params.selectedIndex === q.correctIndex;

  let baseAwarded = 0;
  let speedBonus = 0;
  if (isCorrect) {
    baseAwarded = room.basePoints || q.points || 100;
    const speedRatio = Math.max(0, 1 - elapsedMs / durationMs);
    speedBonus = Math.round((room.speedBonusMax ?? 50) * speedRatio);
  }
  const pointsAwarded = baseAwarded + speedBonus;

  room.currentAnswers.set(participant.teamId, {
    teamId: participant.teamId,
    selectedIndex: params.selectedIndex,
    isCorrect,
    pointsAwarded,
    speedBonus,
    responseMs: elapsedMs,
    submittedByUid: participant.uid,
    submittedByName: participant.displayName,
  });

  const standing = room.standings.get(participant.teamId);
  if (standing) {
    standing.score += pointsAwarded;
    standing.answersCount += 1;
    standing.totalResponseMs += elapsedMs;
    if (isCorrect) standing.correctCount += 1;
    standing.lastDelta = pointsAwarded;
    standing.lastCorrect = isCorrect;
    standing.lockedCurrentQuestion = true;
  }

  broadcast(room, {
    type: 'answer:locked',
    teamId: participant.teamId,
    teamName: participant.teamName,
    submittedByName: participant.displayName,
    state: buildRoomSnapshot(room),
  });

  // إذا أجابت جميع الفرق النشطة في الغرفة، انتقل فوراً لعرض النتيجة
  const totalCompetingTeams = room.standings.size;
  if (totalCompetingTeams > 0 && room.currentAnswers.size >= totalCompetingTeams) {
    revealCurrentQuestion(room);
  }

  return { ok: true, pointsAwarded, isCorrect };
}

export function handleDisconnect(uid: string, competitionId?: string) {
  if (competitionId) {
    const room = rooms.get(competitionId);
    if (!room) return;
    room.participants.delete(uid);
    if (room.participants.size === 0) {
      clearTimers(room);
      if (room.status === 'lobby') rooms.delete(competitionId);
    } else {
      broadcast(room, {
        type: 'room:state',
        state: buildRoomSnapshot(room),
      });
    }
    return;
  }

  for (const [id, room] of rooms.entries()) {
    if (room.participants.has(uid)) {
      room.participants.delete(uid);
      if (room.participants.size === 0) {
        clearTimers(room);
        if (room.status === 'lobby') rooms.delete(id);
      } else {
        broadcast(room, {
          type: 'room:state',
          state: buildRoomSnapshot(room),
        });
      }
    }
  }
}

export function getActiveRoomsSummary() {
  return Array.from(rooms.values()).map((r) => ({
    competitionId: r.competitionId,
    title: r.title,
    status: r.status,
    participantsCount: r.participants.size,
    teamsCount: r.standings.size,
  }));
}
