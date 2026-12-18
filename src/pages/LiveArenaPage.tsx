import { useEffect, useRef, useState } from 'react';
import { addDoc, collection, doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { Award, CheckCircle2, Clock, Play, RotateCcw, Trophy, Users, Volume2, VolumeX, XCircle, Zap } from 'lucide-react';
import { db } from '../firebase';
import { useAuth } from '../context/AuthContext';
import { Competition, CompetitionCategory, PageId } from '../types/arena';
import { ASSETS, CATEGORY_LABELS, QUESTION_CATEGORIES } from '../data/catalog';

interface LiveArenaPageProps {
  competition: Competition | null;
  onNavigate: (page: PageId) => void;
}

interface LiveQuestionView {
  id: string;
  category: string;
  text: string;
  options: [string, string, string, string];
  imageUrl: string;
  timeLimit: number;
  points: number;
}

interface TeamStanding {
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

interface RoomSnapshot {
  competitionId: string;
  title: string;
  category: string;
  status: 'lobby' | 'question' | 'reveal' | 'finished';
  currentIndex: number;
  totalQuestions: number;
  remainingSeconds: number;
  timePerQuestion: number;
  basePoints: number;
  speedBonusMax: number;
  question: LiveQuestionView | null;
  leaderboard: TeamStanding[];
  participants: {
    uid: string;
    displayName: string;
    teamId: string;
    teamName: string;
    isSpectator: boolean;
  }[];
  activeTeamsCount: number;
  hostUid: string;
}

function playTone(type: 'correct' | 'wrong' | 'win') {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    if (type === 'correct') {
      osc.frequency.setValueAtTime(523.25, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(783.99, ctx.currentTime + 0.14);
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.25);
      osc.start();
      osc.stop(ctx.currentTime + 0.26);
    } else if (type === 'wrong') {
      osc.frequency.setValueAtTime(220, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(140, ctx.currentTime + 0.18);
      gain.gain.setValueAtTime(0.07, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.22);
      osc.start();
      osc.stop(ctx.currentTime + 0.24);
    } else {
      osc.frequency.setValueAtTime(440, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.3);
      gain.gain.setValueAtTime(0.09, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45);
      osc.start();
      osc.stop(ctx.currentTime + 0.46);
    }
  } catch {
    // تجاهل إذا منع المتصفح الصوت
  }
}

export function LiveArenaPage({ competition, onNavigate }: LiveArenaPageProps) {
  const { firebaseUser, profile, team, isAdmin, isGuest, showToast } = useAuth();
  const [selectedCategory, setSelectedCategory] = useState<CompetitionCategory>(competition?.category || 'mixed');
  const [roomState, setRoomState] = useState<RoomSnapshot | null>(null);
  const [remainingSeconds, setRemainingSeconds] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [lockedAnswer, setLockedAnswer] = useState(false);
  const [revealData, setRevealData] = useState<{
    correctIndex: number;
    explanation: string;
    myAward?: { isCorrect: boolean; pointsAwarded: number };
  } | null>(null);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [connected, setConnected] = useState(false);

  const wsRef = useRef<WebSocket | null>(null);
  const committedResultRef = useRef(false);

  const activeCompId = competition ? competition.id : `quick_${selectedCategory}`;
  const isOfficialMatch = Boolean(competition);
  const canCompeteAsTeam = Boolean(
    !isGuest &&
    team &&
    (isOfficialMatch ? team.isComplete && team.memberCount === 3 : true)
  );

  // المعرّف الفعلي للمتنافس في الجلسة (الفريق المكتمل، أو فريق التدريب السريع في غرفة التدريب)
  const effectiveTeamId = canCompeteAsTeam && team ? team.id : !isOfficialMatch && firebaseUser && !isGuest ? `solo_${firebaseUser.uid}` : '';
  const effectiveTeamName = canCompeteAsTeam && team ? team.name : profile?.displayName || 'متسابق';
  const effectiveAvatar = canCompeteAsTeam && team ? team.avatarUrl : profile?.avatarUrl || ASSETS.falconAvatar;
  const isSpectator = !effectiveTeamId;

  useEffect(() => {
    if (!firebaseUser) return;
    let active = true;
    committedResultRef.current = false;

    async function connectSocket() {
      const token = await firebaseUser!.getIdToken();
      if (!active) return;

      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${protocol}//${window.location.host}/ws`);
      wsRef.current = ws;

      ws.onopen = () => {
        setConnected(true);
        ws.send(
          JSON.stringify({
            type: 'join',
            token,
            competitionId: activeCompId,
            title: competition ? competition.title : `تحدي ${CATEGORY_LABELS[selectedCategory]}`,
            category: competition ? competition.category : selectedCategory,
            questionIds: competition ? competition.questionIds : [],
            timePerQuestion: competition ? competition.timePerQuestion : 20,
            basePoints: competition ? competition.basePoints : 100,
            speedBonusMax: competition ? competition.speedBonusMax : 50,
            displayName: profile?.displayName || 'متسابق',
            teamId: effectiveTeamId,
            teamName: effectiveTeamName,
            avatarUrl: effectiveAvatar,
            isSpectator,
          })
        );
      };

      ws.onmessage = async (event) => {
        try {
          const msg = JSON.parse(event.data) as {
            type: string;
            message?: string;
            state?: RoomSnapshot;
            remainingSeconds?: number;
            correctIndex?: number;
            explanation?: string;
            pointsAwarded?: number;
            isCorrect?: boolean;
            answersSummary?: Record<string, { selectedIndex: number; isCorrect: boolean; pointsAwarded: number }>;
            result?: {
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
            };
          };

          if (msg.type === 'error' && msg.message) {
            showToast(msg.message, 'error');
            return;
          }

          if (msg.type === 'room:state' && msg.state) {
            setRoomState(msg.state);
            setRemainingSeconds(msg.state.remainingSeconds);
            return;
          }

          if (msg.type === 'question:started' && msg.state) {
            setRoomState(msg.state);
            setRemainingSeconds(msg.state.remainingSeconds);
            setSelectedOption(null);
            setLockedAnswer(false);
            setRevealData(null);
            return;
          }

          if (msg.type === 'timer:tick' && typeof msg.remainingSeconds === 'number') {
            setRemainingSeconds(msg.remainingSeconds);
            return;
          }

          if (msg.type === 'answer:locked' && msg.state) {
            setRoomState(msg.state);
            return;
          }

          if (msg.type === 'answer:ack') {
            setLockedAnswer(true);
            return;
          }

          if (msg.type === 'question:reveal' && msg.state) {
            setRoomState(msg.state);
            const mySummary = effectiveTeamId && msg.answersSummary ? msg.answersSummary[effectiveTeamId] : undefined;
            if (soundEnabled && mySummary) {
              playTone(mySummary.isCorrect ? 'correct' : 'wrong');
            }
            setRevealData({
              correctIndex: msg.correctIndex ?? 0,
              explanation: msg.explanation || '',
              myAward: mySummary
                ? { isCorrect: mySummary.isCorrect, pointsAwarded: mySummary.pointsAwarded }
                : undefined,
            });
            return;
          }

          if (msg.type === 'competition:finished' && msg.state) {
            setRoomState(msg.state);
            if (soundEnabled) playTone('win');

            // حفظ النتيجة الرسمية في Firestore إذا كان المستخدم مشرفاً ولم يتم حفظها بعد
            if (isAdmin && msg.result && !committedResultRef.current) {
              committedResultRef.current = true;
              try {
                await addDoc(collection(db, 'results'), {
                  competitionId: msg.result.competitionId,
                  competitionTitle: msg.result.competitionTitle,
                  category: msg.result.category,
                  winnerTeamId: msg.result.winnerTeamId,
                  winnerTeamName: msg.result.winnerTeamName,
                  standings: msg.result.standings,
                  recordedBy: firebaseUser!.uid,
                  finishedAt: serverTimestamp(),
                });

                if (competition) {
                  await updateDoc(doc(db, 'competitions', competition.id), {
                    status: 'finished',
                    winnerTeamId: msg.result.winnerTeamId,
                    winnerTeamName: msg.result.winnerTeamName,
                    updatedAt: serverTimestamp(),
                  }).catch(() => {});
                }

                await addDoc(collection(db, 'notifications'), {
                  userId: 'all',
                  type: 'victory_qualified',
                  title: `انتهاء مسابقة ${msg.result.competitionTitle}`,
                  message: `تُوج فريق «${msg.result.winnerTeamName}» بالمركز الأول!`,
                  linkTab: 'history',
                  isRead: false,
                  createdAt: serverTimestamp(),
                }).catch(() => {});
              } catch {
                // النتيجة محفوظة على الخادم بالفعل
              }
            }
          }
        } catch {
          // تجاهل الرسائل التالفة
        }
      };

      ws.onclose = () => {
        if (active) setConnected(false);
      };
    }

    connectSocket();

    return () => {
      active = false;
      wsRef.current?.close();
    };
  }, [firebaseUser, activeCompId, selectedCategory, effectiveTeamId]);

  if (!firebaseUser) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-5">
        <Trophy className="w-12 h-12 text-violet-400 mx-auto" />
        <h1 className="text-2xl font-extrabold font-display text-white">سجّل دخولك لدخول ساحة اللعب المباشر</h1>
        <p className="text-sm text-slate-400">
          تتطلب المنافسة المباشرة توثيق هويتك لضمان نزاهة التوقيت واحتساب النقاط على الخادم.
        </p>
        <button
          onClick={() => onNavigate('auth')}
          className="px-6 py-3 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-sm font-bold cursor-pointer"
        >
          تسجيل الدخول
        </button>
      </div>
    );
  }

  const handleStart = () => {
    wsRef.current?.send(JSON.stringify({ type: 'start', competitionId: activeCompId }));
  };

  const handleReset = () => {
    wsRef.current?.send(JSON.stringify({ type: 'reset', competitionId: activeCompId }));
  };

  const handleSelectOption = (idx: number) => {
    if (!roomState || roomState.status !== 'question' || lockedAnswer || isSpectator) return;
    setSelectedOption(idx);
    setLockedAnswer(true);
    wsRef.current?.send(
      JSON.stringify({
        type: 'answer',
        competitionId: activeCompId,
        selectedIndex: idx,
      })
    );
  };

  const canStartMatch = isAdmin || (roomState && roomState.hostUid === firebaseUser.uid);
  const progressPct =
    roomState && roomState.timePerQuestion > 0
      ? Math.max(0, Math.min(100, (remainingSeconds / roomState.timePerQuestion) * 100))
      : 0;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      {/* شريط التحكم العلوي للغرفة المباشرة */}
      <div className="bg-[#0F1629] border border-slate-800 rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-xs text-sky-400 font-semibold flex items-center gap-2">
            <span>{connected ? 'متصل بالبث المباشر' : 'جاري الاتصال...'}</span>
            <span aria-hidden="true">·</span>
            <span>{isOfficialMatch ? 'مسابقة رسمية' : 'غرفة تحدي سريعة'}</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold font-display text-white mt-0.5">
            {roomState?.title || competition?.title || 'ساحة اللعب المباشر'}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {!isOfficialMatch && (!roomState || roomState.status === 'lobby') && (
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value as CompetitionCategory)}
              className="px-3 py-2 rounded-lg bg-[#070B18] border border-slate-800 text-xs font-semibold text-white outline-none"
            >
              <option value="mixed">مجالات شاملة</option>
              {QUESTION_CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          )}

          <button
            onClick={() => setSoundEnabled((prev) => !prev)}
            aria-label="تبديل الصوت"
            className="p-2.5 rounded-lg bg-[#070B18] border border-slate-800 text-slate-300 hover:text-white cursor-pointer"
          >
            {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>

          {roomState?.status === 'lobby' && canStartMatch && (
            <button
              onClick={handleStart}
              className="px-5 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-sm font-bold flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Play className="w-4 h-4" />
              <span>بدء المسابقة الآن</span>
            </button>
          )}

          {roomState?.status === 'finished' && canStartMatch && (
            <button
              onClick={handleReset}
              className="px-4 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-sm font-bold flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>جولة جديدة</span>
            </button>
          )}
        </div>
      </div>

      {isSpectator && (
        <div className="p-4 rounded-xl bg-amber-950/30 border border-amber-500/40 text-xs sm:text-sm text-amber-200 flex flex-wrap items-center justify-between gap-3">
          <span>
            أنت تشاهد المسابقة بوضع المشاهدة فقط. للمنافسة الرسمية يلزم تسجيل حساب وتكوين فريق مكتمل من ٣ لاعبين.
          </span>
          <button
            onClick={() => onNavigate(isGuest ? 'auth' : 'teams')}
            className="px-3.5 py-1.5 rounded-lg bg-amber-500 text-slate-950 font-bold text-xs cursor-pointer"
          >
            {isGuest ? 'إنشاء حساب' : 'إكمال الفريق'}
          </button>
        </div>
      )}

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        {/* منطقة السؤال والمؤقت */}
        <div className="lg:col-span-8 space-y-5">
          {!roomState || roomState.status === 'lobby' ? (
            <div className="bg-[#0F1629] border border-slate-800 rounded-2xl p-8 sm:p-12 text-center space-y-6">
              <div className="w-16 h-16 mx-auto rounded-2xl bg-violet-600/20 border border-violet-500/30 flex items-center justify-center text-violet-400">
                <Users className="w-8 h-8" />
              </div>
              <div className="space-y-2">
                <h2 className="text-2xl font-extrabold font-display text-white">في انتظار انطلاق التحدي</h2>
                <p className="text-sm text-slate-400 max-w-md mx-auto">
                  يتم التحقق من جميع الإجابات واحتساب نقاط السرعة مباشرة عبر الخادم. عند الضغط على «بدء المسابقة» سيظهر السؤال الأول لجميع الفرق في اللحظة نفسها.
                </p>
              </div>
              <div className="flex flex-wrap justify-center gap-3 text-xs text-slate-300 tabular-nums">
                <span className="px-3.5 py-2 rounded-lg bg-[#070B18] border border-slate-800">
                  الفرق الجاهزة: {roomState?.activeTeamsCount || 0}
                </span>
                <span className="px-3.5 py-2 rounded-lg bg-[#070B18] border border-slate-800">
                  المتصلون الآن: {roomState?.participants.length || 1}
                </span>
                <span className="px-3.5 py-2 rounded-lg bg-[#070B18] border border-slate-800">
                  عدد الأسئلة: {roomState?.totalQuestions || 6}
                </span>
              </div>
              {canStartMatch && (
                <button
                  onClick={handleStart}
                  className="px-7 py-3.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white font-bold text-sm inline-flex items-center gap-2 cursor-pointer"
                >
                  <Play className="w-4 h-4" />
                  <span>انطلاق المسابقة</span>
                </button>
              )}
            </div>
          ) : roomState.status === 'finished' ? (
            <div className="bg-[#0F1629] border border-slate-800 rounded-2xl p-8 text-center space-y-6">
              <img
                src={ASSETS.trophy}
                alt="الفائز بالمسابقة"
                referrerPolicy="no-referrer"
                className="w-24 h-24 mx-auto rounded-2xl object-cover border border-amber-500/40"
              />
              <div className="space-y-2">
                <div className="text-xs font-bold text-amber-400">إعلان الفريق الفائز</div>
                <h2 className="text-3xl font-extrabold font-display text-white">
                  {roomState.leaderboard[0]?.teamName || 'انتهت المسابقة'}
                </h2>
                {roomState.leaderboard[0] && (
                  <p className="text-sm text-slate-300 tabular-nums">
                    برصيد {roomState.leaderboard[0].score} نقطة و {roomState.leaderboard[0].correctCount} إجابات صحيحة
                  </p>
                )}
              </div>

              <div className="max-w-lg mx-auto divide-y divide-slate-800 bg-[#070B18] border border-slate-800 rounded-xl overflow-hidden text-right">
                {roomState.leaderboard.map((item, idx) => (
                  <div key={item.teamId} className="px-4 py-3 flex items-center justify-between text-sm">
                    <div className="flex items-center gap-3">
                      <span className={`w-6 h-6 rounded-md flex items-center justify-center text-xs font-bold tabular-nums ${
                        idx === 0 ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-300'
                      }`}>
                        {idx + 1}
                      </span>
                      <span className="font-bold text-white">{item.teamName}</span>
                    </div>
                    <span className="font-bold text-sky-400 tabular-nums">{item.score} نقطة</span>
                  </div>
                ))}
              </div>
            </div>
          ) : roomState.question ? (
            <div className="bg-[#0F1629] border border-slate-800 rounded-2xl p-6 sm:p-8 space-y-6">
              {/* رأس السؤال والمؤقت */}
              <div className="space-y-3">
                <div className="flex items-center justify-between text-xs sm:text-sm">
                  <span className="text-slate-400 tabular-nums">
                    السؤال <strong className="text-white">{roomState.currentIndex + 1}</strong> من{' '}
                    <strong className="text-white">{roomState.totalQuestions}</strong> ·{' '}
                    {CATEGORY_LABELS[roomState.question.category as CompetitionCategory] || roomState.question.category}
                  </span>
                  <span
                    className={`flex items-center gap-1.5 font-extrabold text-base tabular-nums ${
                      remainingSeconds <= 5 ? 'text-rose-400' : 'text-sky-400'
                    }`}
                  >
                    <Clock className="w-4 h-4" />
                    <span>{remainingSeconds} ثانية</span>
                  </span>
                </div>

                {/* شريط تقدم المؤقت */}
                <div className="w-full h-2 rounded-full bg-[#070B18] overflow-hidden">
                  <div
                    className={`h-full transition-all duration-500 ${
                      remainingSeconds <= 5 ? 'bg-rose-500' : 'bg-violet-500'
                    }`}
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
              </div>

              {/* صورة السؤال إذا وجدت */}
              {roomState.question.imageUrl && (
                <div className="rounded-xl overflow-hidden border border-slate-800 max-h-64 bg-[#070B18]">
                  <img
                    src={roomState.question.imageUrl}
                    alt="صورة السؤال"
                    referrerPolicy="no-referrer"
                    className="w-full h-full max-h-64 object-contain mx-auto"
                  />
                </div>
              )}

              {/* نص السؤال */}
              <h2 className="text-xl sm:text-2xl font-extrabold font-display text-white leading-relaxed">
                {roomState.question.text}
              </h2>

              {/* الخيارات الأربعة */}
              <div className="grid sm:grid-cols-2 gap-3.5">
                {roomState.question.options.map((opt, idx) => {
                  const isSelected = selectedOption === idx;
                  const isRevealed = roomState.status === 'reveal' && revealData !== null;
                  const isCorrectOpt = isRevealed && revealData?.correctIndex === idx;
                  const isWrongSelected = isRevealed && isSelected && revealData?.correctIndex !== idx;

                  let btnStyle =
                    'bg-[#070B18] border-slate-800 hover:border-violet-500/70 text-slate-100';
                  if (isCorrectOpt) {
                    btnStyle = 'bg-emerald-950/60 border-emerald-500 text-emerald-200';
                  } else if (isWrongSelected) {
                    btnStyle = 'bg-rose-950/60 border-rose-500 text-rose-200';
                  } else if (isSelected) {
                    btnStyle = 'bg-violet-950/70 border-violet-500 text-white';
                  }

                  return (
                    <button
                      key={idx}
                      type="button"
                      disabled={roomState.status !== 'question' || lockedAnswer || isSpectator}
                      onClick={() => handleSelectOption(idx)}
                      className={`p-4 rounded-xl border text-right text-sm sm:text-base font-semibold flex items-center justify-between gap-3 transition-colors disabled:cursor-default cursor-pointer ${btnStyle}`}
                    >
                      <span className="flex items-center gap-3">
                        <span className="w-7 h-7 rounded-lg bg-slate-800/80 text-xs font-bold text-slate-300 flex items-center justify-center shrink-0 tabular-nums">
                          {idx + 1}
                        </span>
                        <span>{opt}</span>
                      </span>
                      {isCorrectOpt && <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />}
                      {isWrongSelected && <XCircle className="w-5 h-5 text-rose-400 shrink-0" />}
                    </button>
                  );
                })}
              </div>

              {/* نتيجة السؤال الفورية */}
              {roomState.status === 'reveal' && revealData && (
                <div className="p-4 rounded-xl bg-[#070B18] border border-slate-700 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-sm font-bold">
                    <span className="text-emerald-400">
                      الإجابة الصحيحة: {roomState.question.options[revealData.correctIndex]}
                    </span>
                    {revealData.myAward && (
                      <span className={revealData.myAward.isCorrect ? 'text-amber-400 tabular-nums' : 'text-rose-400'}>
                        {revealData.myAward.isCorrect
                          ? `+${revealData.myAward.pointsAwarded} نقطة (شاملة مكافأة السرعة)`
                          : 'إجابة غير موفقة (٠ نقطة)'}
                      </span>
                    )}
                  </div>
                  {revealData.explanation && (
                    <p className="text-xs text-slate-400 leading-relaxed">{revealData.explanation}</p>
                  )}
                </div>
              )}

              {roomState.status === 'question' && lockedAnswer && (
                <div className="text-xs text-sky-400 font-semibold flex items-center gap-2">
                  <Zap className="w-4 h-4" />
                  <span>تم قفل إجابة فريقك لهذا السؤال. بانتظار بقية الفرق أو انتهاء المؤقت.</span>
                </div>
              )}
            </div>
          ) : null}
        </div>

        {/* لوحة الترتيب المباشر */}
        <aside className="lg:col-span-4 bg-[#0F1629] border border-slate-800 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <h3 className="text-base font-bold font-display text-white flex items-center gap-2">
              <Award className="w-5 h-5 text-amber-400" />
              <span>لوحة الترتيب المباشر</span>
            </h3>
            <span className="text-xs text-slate-400 tabular-nums">
              {roomState?.leaderboard.length || 0} فريق
            </span>
          </div>

          {!roomState || roomState.leaderboard.length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center">
              ستظهر نتائج الفرق المتنافسة هنا فور انطلاق الجولة.
            </p>
          ) : (
            <div className="space-y-2.5">
              {roomState.leaderboard.map((item, idx) => (
                <div
                  key={item.teamId}
                  className={`p-3 rounded-xl border flex items-center justify-between gap-3 ${
                    item.teamId === effectiveTeamId
                      ? 'bg-violet-950/30 border-violet-500/50'
                      : 'bg-[#070B18] border-slate-800/80'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-6 h-6 rounded-md bg-slate-800 text-xs font-bold text-slate-300 flex items-center justify-center shrink-0 tabular-nums">
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-white truncate">{item.teamName}</div>
                      <div className="text-[11px] text-slate-400 tabular-nums">
                        {item.lockedCurrentQuestion && roomState.status === 'question'
                          ? 'أجاب الآن'
                          : `${item.correctCount} إجابات صحيحة`}
                      </div>
                    </div>
                  </div>
                  <div className="text-left shrink-0">
                    <div className="text-sm font-extrabold text-sky-400 tabular-nums">{item.score}</div>
                    {item.lastDelta > 0 && roomState.status === 'reveal' && (
                      <div className="text-[11px] text-emerald-400 tabular-nums">+{item.lastDelta}</div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
