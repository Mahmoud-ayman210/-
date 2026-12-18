import React, { useEffect, useState } from 'react';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  Award,
  Ban,
  BarChart3,
  CheckCircle2,
  Edit3,
  HelpCircle,
  MailPlus,
  Play,
  Plus,
  Search,
  ShieldCheck,
  ShieldOff,
  Trash2,
  Trophy,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import { db, translateAppError } from '../firebase';
import { useAuth } from '../context/AuthContext';
import {
  Competition,
  CompetitionCategory,
  MatchResult,
  PageId,
  Prize,
  QuestionCategory,
  QuestionPublic,
  QuestionSecret,
  Team,
  Tournament,
  TournamentGroup,
  TournamentMatch,
  UserPublic,
} from '../types/arena';
import {
  CATEGORY_LABELS,
  COMPETITION_STATUS_LABELS,
  QUESTION_CATEGORIES,
  TOURNAMENT_STATUS_LABELS,
  formatArabicDateTime,
} from '../data/catalog';

interface AdminPageProps {
  onNavigate: (page: PageId) => void;
  onEnterLiveCompetition: (comp: Competition) => void;
}

type AdminTab = 'overview' | 'questions' | 'competitions' | 'tournaments' | 'players' | 'teams' | 'prizes';
type PlayerFilter = 'all' | 'admin' | 'player' | 'guest' | 'banned';

interface AdminInviteRecord {
  emailKey: string;
  email: string;
  grantedBy: string;
  grantedAt?: unknown;
}

const PRIMARY_ADMIN_EMAIL = 'mahmoud.ayman53134@gmail.com';

export function AdminPage({ onNavigate, onEnterLiveCompetition }: AdminPageProps) {
  const { firebaseUser, isAdmin, showToast } = useAuth();
  const [tab, setTab] = useState<AdminTab>('overview');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const [players, setPlayers] = useState<UserPublic[]>([]);
  const [adminInvites, setAdminInvites] = useState<AdminInviteRecord[]>([]);
  const [inviteEmailInput, setInviteEmailInput] = useState('');
  const [playerSearch, setPlayerSearch] = useState('');
  const [playerFilter, setPlayerFilter] = useState<PlayerFilter>('all');
  const [teams, setTeams] = useState<Team[]>([]);
  const [questions, setQuestions] = useState<QuestionPublic[]>([]);
  const [secrets, setSecrets] = useState<Record<string, QuestionSecret>>({});
  const [competitions, setCompetitions] = useState<Competition[]>([]);
  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [results, setResults] = useState<MatchResult[]>([]);
  const [prizes, setPrizes] = useState<Prize[]>([]);
  const [activeLiveRooms, setActiveLiveRooms] = useState<{ competitionId: string; title: string; participantsCount: number; status: string }[]>([]);

  // نموذج السؤال
  const [editingQId, setEditingQId] = useState<string | null>(null);
  const [qCategory, setQCategory] = useState<QuestionCategory>('general');
  const [qText, setQText] = useState('');
  const [qOpt0, setQOpt0] = useState('');
  const [qOpt1, setQOpt1] = useState('');
  const [qOpt2, setQOpt2] = useState('');
  const [qOpt3, setQOpt3] = useState('');
  const [qCorrect, setQCorrect] = useState(0);
  const [qExplanation, setQExplanation] = useState('');
  const [qImage, setQImage] = useState('');
  const [qTime, setQTime] = useState(20);
  const [qPoints, setQPoints] = useState(100);

  // نموذج المسابقة
  const [compTitle, setCompTitle] = useState('');
  const [compDesc, setCompDesc] = useState('');
  const [compCat, setCompCat] = useState<CompetitionCategory>('mixed');
  const [compSchedule, setCompSchedule] = useState('');
  const [compTime, setCompTime] = useState(20);
  const [compBasePts, setCompBasePts] = useState(100);
  const [compSpeedBonus, setCompSpeedBonus] = useState(50);
  const [compMaxTeams, setCompMaxTeams] = useState(16);
  const [compPrize, setCompPrize] = useState('كأس ساحة التحدي الذهبي');
  const [compSelectedQs, setCompSelectedQs] = useState<string[]>([]);

  // نموذج البطولة
  const [tourTitle, setTourTitle] = useState('');
  const [tourDesc, setTourDesc] = useState('');
  const [tourCat, setTourCat] = useState<CompetitionCategory>('mixed');
  const [tourMaxTeams, setTourMaxTeams] = useState<4 | 8 | 16>(8);
  const [tourStartsAt, setTourStartsAt] = useState('');
  const [tourPrize, setTourPrize] = useState('درع البطولة الكبرى');

  // نموذج الجائزة
  const [prizeTitle, setPrizeTitle] = useState('');
  const [prizeDesc, setPrizeDesc] = useState('');
  const [prizeTier, setPrizeTier] = useState<'gold' | 'silver' | 'bronze' | 'special'>('gold');
  const [prizePts, setPrizePts] = useState(500);
  const [prizeComp, setPrizeComp] = useState('');
  const [prizeTeam, setPrizeTeam] = useState('');

  const loadAll = async () => {
    if (!isAdmin) return;
    setLoading(true);
    try {
      const [uSnap, invSnap, tSnap, qSnap, sSnap, cSnap, trSnap, rSnap, pSnap, liveRes] = await Promise.all([
        getDocs(query(collection(db, 'users'), limit(100))),
        getDocs(query(collection(db, 'adminInvites'), limit(50))),
        getDocs(query(collection(db, 'teams'), where('memberCount', '>=', 1), limit(100))),
        getDocs(
          query(
            collection(db, 'questions'),
            where('category', 'in', QUESTION_CATEGORIES.map((c) => c.id)),
            limit(100)
          )
        ),
        getDocs(query(collection(db, 'questionSecrets'), limit(100))),
        getDocs(query(collection(db, 'competitions'), where('status', 'in', ['upcoming', 'live', 'finished']), limit(50))),
        getDocs(query(collection(db, 'tournaments'), where('status', 'in', ['registration', 'groups', 'knockout', 'finished']), limit(30))),
        getDocs(
          query(
            collection(db, 'results'),
            where('category', 'in', ['general', 'football', 'sports', 'movies', 'history', 'science', 'puzzles', 'religion', 'mixed']),
            limit(30)
          )
        ),
        getDocs(query(collection(db, 'prizes'), where('status', 'in', ['available', 'awarded']), limit(30))),
        fetch('/api/live/history').then((r) => (r.ok ? r.json() : { activeRooms: [] })).catch(() => ({ activeRooms: [] })),
      ]);

      setPlayers(uSnap.docs.map((d) => d.data() as UserPublic));
      setAdminInvites(invSnap.docs.map((d) => d.data() as AdminInviteRecord));
      setTeams(tSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Team, 'id'>) })));
      setQuestions(qSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<QuestionPublic, 'id'>) })));
      const secMap: Record<string, QuestionSecret> = {};
      sSnap.docs.forEach((d) => {
        secMap[d.id] = d.data() as QuestionSecret;
      });
      setSecrets(secMap);
      setCompetitions(cSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Competition, 'id'>) })));
      setTournaments(trSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Tournament, 'id'>) })));
      setResults(rSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<MatchResult, 'id'>) })));
      setPrizes(pSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Prize, 'id'>) })));
      setActiveLiveRooms(Array.isArray(liveRes.activeRooms) ? liveRes.activeRooms : []);
    } catch (err) {
      showToast(translateAppError(err, 'تعذر تحميل بعض بيانات الإدارة.'), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, [isAdmin]);

  if (!isAdmin) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center space-y-4">
        <ShieldCheck className="w-12 h-12 text-rose-400 mx-auto" />
        <h1 className="text-2xl font-extrabold font-display text-white">صلاحية المشرف مطلوبة</h1>
        <p className="text-sm text-slate-400">هذه المنطقة مخصصة لإدارة منصة ساحة التحدي فقط.</p>
        <button
          onClick={() => onNavigate('home')}
          className="px-5 py-2.5 rounded-xl bg-violet-600 text-white text-sm font-bold cursor-pointer"
        >
          العودة للرئيسية
        </button>
      </div>
    );
  }

  const syncQuestionToServer = async (q: {
    id: string;
    category: QuestionCategory;
    text: string;
    options: [string, string, string, string];
    correctIndex: number;
    explanation: string;
    imageUrl: string;
    timeLimit: number;
    points: number;
  }) => {
    if (!firebaseUser) return;
    const token = await firebaseUser.getIdToken();
    await fetch('/api/admin/questions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(q),
    });
  };

  const handleSaveQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    if (qText.trim().length < 5 || !qOpt0.trim() || !qOpt1.trim() || !qOpt2.trim() || !qOpt3.trim()) {
      showToast('يرجى كتابة نص السؤال وجميع الاختيارات الأربعة.', 'error');
      return;
    }

    setBusy(true);
    try {
      const qId = editingQId || doc(collection(db, 'questions')).id;
      const options: [string, string, string, string] = [qOpt0.trim(), qOpt1.trim(), qOpt2.trim(), qOpt3.trim()];

      if (editingQId) {
        await updateDoc(doc(db, 'questions', qId), {
          category: qCategory,
          text: qText.trim(),
          options,
          imageUrl: qImage.trim(),
          timeLimit: Number(qTime),
          points: Number(qPoints),
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(doc(db, 'questions', qId), {
          category: qCategory,
          text: qText.trim(),
          options,
          imageUrl: qImage.trim(),
          timeLimit: Number(qTime),
          points: Number(qPoints),
          createdBy: firebaseUser.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      await setDoc(doc(db, 'questionSecrets', qId), {
        questionId: qId,
        correctIndex: qCorrect,
        explanation: qExplanation.trim(),
        updatedAt: serverTimestamp(),
      });

      await syncQuestionToServer({
        id: qId,
        category: qCategory,
        text: qText.trim(),
        options,
        correctIndex: qCorrect,
        explanation: qExplanation.trim(),
        imageUrl: qImage.trim(),
        timeLimit: Number(qTime),
        points: Number(qPoints),
      });

      setEditingQId(null);
      setQText('');
      setQOpt0('');
      setQOpt1('');
      setQOpt2('');
      setQOpt3('');
      setQExplanation('');
      setQImage('');
      showToast('تم حفظ السؤال ومزامنته مع الخادم بنجاح!', 'success');
      await loadAll();
    } catch (err) {
      showToast(translateAppError(err, 'تعذر حفظ السؤال.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteQuestion = async (qId: string) => {
    if (!firebaseUser) return;
    setBusy(true);
    try {
      await deleteDoc(doc(db, 'questions', qId));
      await deleteDoc(doc(db, 'questionSecrets', qId)).catch(() => {});
      const token = await firebaseUser.getIdToken();
      await fetch(`/api/admin/questions/${qId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      showToast('تم حذف السؤال بنجاح.', 'info');
      await loadAll();
    } catch (err) {
      showToast(translateAppError(err, 'تعذر حذف السؤال.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleCreateCompetition = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    if (compTitle.trim().length < 3) {
      showToast('يرجى إدخال عنوان المسابقة.', 'error');
      return;
    }

    const qIds = compSelectedQs.length > 0 ? compSelectedQs : ['q_gen_1', 'q_fb_1', 'q_sci_1', 'q_his_1', 'q_puz_1', 'q_rel_1'];

    setBusy(true);
    try {
      const compRef = await addDoc(collection(db, 'competitions'), {
        title: compTitle.trim(),
        description: compDesc.trim(),
        category: compCat,
        status: 'upcoming',
        scheduledAt: compSchedule || new Date(Date.now() + 3600 * 1000).toISOString(),
        questionIds: qIds,
        timePerQuestion: Number(compTime),
        basePoints: Number(compBasePts),
        speedBonusMax: Number(compSpeedBonus),
        prizeTitle: compPrize.trim(),
        registeredTeamIds: [],
        maxTeams: Number(compMaxTeams),
        winnerTeamId: '',
        winnerTeamName: '',
        createdBy: firebaseUser.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      // إشعار جميع اللاعبين بإنشاء مسابقة جديدة
      await addDoc(collection(db, 'notifications'), {
        userId: 'all',
        type: 'competition_created',
        title: `مسابقة جديدة: ${compTitle.trim()}`,
        message: `تم فتح باب التسجيل للفرق المكتملة في مجال ${CATEGORY_LABELS[compCat]}.`,
        linkTab: 'competitions',
        isRead: false,
        createdAt: serverTimestamp(),
      });

      // مزامنة الأسئلة المختارة مع الخادم
      for (const qId of qIds) {
        const qDoc = questions.find((q) => q.id === qId);
        const sec = secrets[qId];
        if (qDoc && sec) {
          await syncQuestionToServer({
            id: qDoc.id,
            category: qDoc.category,
            text: qDoc.text,
            options: qDoc.options,
            correctIndex: sec.correctIndex,
            explanation: sec.explanation,
            imageUrl: qDoc.imageUrl,
            timeLimit: qDoc.timeLimit,
            points: qDoc.points,
          });
        }
      }

      setCompTitle('');
      setCompDesc('');
      setCompSelectedQs([]);
      showToast(`تم إنشاء المسابقة (${compRef.id.slice(0, 6)}) وإشعار اللاعبين!`, 'success');
      await loadAll();
    } catch (err) {
      showToast(translateAppError(err, 'تعذر إنشاء المسابقة.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleSetCompetitionStatus = async (comp: Competition, status: 'upcoming' | 'live' | 'finished') => {
    setBusy(true);
    try {
      await updateDoc(doc(db, 'competitions', comp.id), {
        status,
        updatedAt: serverTimestamp(),
      });
      if (status === 'live') {
        await addDoc(collection(db, 'notifications'), {
          userId: 'all',
          type: 'competition_started',
          title: `انطلقت الآن: ${comp.title}`,
          message: 'ساحة اللعب المباشر مفتوحة الآن! ادخل مع فريقك قبل إغلاق السؤال الأول.',
          linkTab: 'live',
          isRead: false,
          createdAt: serverTimestamp(),
        });
      }
      showToast(`تم تغيير حالة المسابقة إلى: ${COMPETITION_STATUS_LABELS[status]}`, 'success');
      await loadAll();
    } catch (err) {
      showToast(translateAppError(err, 'تعذر تحديث حالة المسابقة.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleCreateTournament = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    if (tourTitle.trim().length < 3) {
      showToast('يرجى كتابة اسم البطولة.', 'error');
      return;
    }

    setBusy(true);
    try {
      const starts = tourStartsAt || new Date(Date.now() + 7200 * 1000).toISOString();
      await addDoc(collection(db, 'tournaments'), {
        title: tourTitle.trim(),
        description: tourDesc.trim(),
        category: tourCat,
        maxTeams: tourMaxTeams,
        status: 'registration',
        registeredTeamIds: [],
        groups: [],
        matches: [],
        prizeTitle: tourPrize.trim(),
        winnerTeamId: '',
        winnerTeamName: '',
        startsAt: starts,
        createdBy: firebaseUser.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await addDoc(collection(db, 'notifications'), {
        userId: 'all',
        type: 'tournament_schedule',
        title: `بطولة جديدة: ${tourTitle.trim()}`,
        message: `تم تحديد موعد البطولة لـ ${tourMaxTeams} فرق. سجّل فريقك المكتمل الآن!`,
        linkTab: 'tournaments',
        isRead: false,
        createdAt: serverTimestamp(),
      });

      setTourTitle('');
      setTourDesc('');
      showToast('تم إنشاء البطولة وإرسال تنبيه الموعد للجميع!', 'success');
      await loadAll();
    } catch (err) {
      showToast(translateAppError(err, 'تعذر إنشاء البطولة.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleGenerateGroups = async (t: Tournament) => {
    // نأخذ الفرق المسجلة، وإذا كانت أقل من 2 نستخدم فرق المنصة المكتملة أو المسجلة المتوفرة للقرعة
    const participantIds = t.registeredTeamIds.length >= 2 ? t.registeredTeamIds : teams.slice(0, t.maxTeams).map((x) => x.id);
    if (participantIds.length < 2) {
      showToast('يلزم وجود فريقين على الأقل لإجراء القرعة وتكوين المجموعات.', 'error');
      return;
    }

    setBusy(true);
    try {
      const groupCount = participantIds.length >= 6 ? 2 : 1;
      const groups: TournamentGroup[] = Array.from({ length: groupCount }, (_, i) => ({
        name: i === 0 ? 'المجموعة الأولى (أ)' : 'المجموعة الثانية (ب)',
        teams: [],
      }));

      participantIds.forEach((tid, idx) => {
        const teamObj = teams.find((x) => x.id === tid);
        groups[idx % groupCount].teams.push({
          teamId: tid,
          teamName: teamObj?.name || `فريق ${idx + 1}`,
          played: 0,
          won: 0,
          points: 0,
        });
      });

      const matches: TournamentMatch[] = [];
      groups.forEach((grp) => {
        for (let i = 0; i < grp.teams.length; i++) {
          for (let j = i + 1; j < grp.teams.length; j++) {
            matches.push({
              id: `m_${grp.name}_${i}_${j}`,
              stage: 'groups',
              stageLabel: 'دور المجموعات',
              groupName: grp.name,
              teamAId: grp.teams[i].teamId,
              teamAName: grp.teams[i].teamName,
              teamBId: grp.teams[j].teamId,
              teamBName: grp.teams[j].teamName,
              scoreA: 0,
              scoreB: 0,
              winnerId: '',
              winnerName: '',
              scheduledAt: t.startsAt,
              status: 'scheduled',
            });
          }
        }
      });

      await updateDoc(doc(db, 'tournaments', t.id), {
        status: 'groups',
        groups,
        matches,
        updatedAt: serverTimestamp(),
      });
      showToast('تم تقسيم الفرق إلى مجموعات وتوليد جدول المباريات بنجاح!', 'success');
      await loadAll();
    } catch (err) {
      showToast(translateAppError(err, 'تعذر توليد المجموعات.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleGenerateKnockout = async (t: Tournament) => {
    const qualifiers = t.groups.flatMap((g) => g.teams.slice(0, 2));
    if (qualifiers.length < 2) {
      showToast('لا توجد فرق متأهلة كافية للأدوار الإقصائية.', 'error');
      return;
    }

    setBusy(true);
    try {
      const knockoutMatches: TournamentMatch[] = [];
      if (qualifiers.length >= 4) {
        knockoutMatches.push(
          {
            id: `sf_1_${Date.now()}`,
            stage: 'semifinal',
            stageLabel: 'نصف النهائي ١',
            teamAId: qualifiers[0].teamId,
            teamAName: qualifiers[0].teamName,
            teamBId: qualifiers[3].teamId,
            teamBName: qualifiers[3].teamName,
            scoreA: 0,
            scoreB: 0,
            winnerId: '',
            winnerName: '',
            scheduledAt: t.startsAt,
            status: 'scheduled',
          },
          {
            id: `sf_2_${Date.now()}`,
            stage: 'semifinal',
            stageLabel: 'نصف النهائي ٢',
            teamAId: qualifiers[1].teamId,
            teamAName: qualifiers[1].teamName,
            teamBId: qualifiers[2].teamId,
            teamBName: qualifiers[2].teamName,
            scoreA: 0,
            scoreB: 0,
            winnerId: '',
            winnerName: '',
            scheduledAt: t.startsAt,
            status: 'scheduled',
          }
        );
      } else {
        knockoutMatches.push({
          id: `final_${Date.now()}`,
          stage: 'final',
          stageLabel: 'المباراة النهائية',
          teamAId: qualifiers[0].teamId,
          teamAName: qualifiers[0].teamName,
          teamBId: qualifiers[1].teamId,
          teamBName: qualifiers[1].teamName,
          scoreA: 0,
          scoreB: 0,
          winnerId: '',
          winnerName: '',
          scheduledAt: t.startsAt,
          status: 'scheduled',
        });
      }

      await updateDoc(doc(db, 'tournaments', t.id), {
        status: 'knockout',
        matches: [...t.matches, ...knockoutMatches],
        updatedAt: serverTimestamp(),
      });

      await addDoc(collection(db, 'notifications'), {
        userId: 'all',
        type: 'victory_qualified',
        title: `تأهل الفرق في بطولة ${t.title}`,
        message: 'انطلقت مواجهات خروج المغلوب الآن! تابع جدول نصف النهائي والنهائي.',
        linkTab: 'tournaments',
        isRead: false,
        createdAt: serverTimestamp(),
      });

      showToast('تم إنشاء مواجهات خروج المغلوب وإشعار المتأهلين!', 'success');
      await loadAll();
    } catch (err) {
      showToast(translateAppError(err, 'تعذر إنشاء مرحلة خروج المغلوب.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleRecordTournamentMatch = async (t: Tournament, matchId: string, scoreA: number, scoreB: number) => {
    setBusy(true);
    try {
      const updatedMatches = t.matches.map((m) => {
        if (m.id !== matchId) return m;
        const winnerIsA = scoreA >= scoreB;
        return {
          ...m,
          scoreA,
          scoreB,
          winnerId: winnerIsA ? m.teamAId : m.teamBId,
          winnerName: winnerIsA ? m.teamAName : m.teamBName,
          status: 'completed' as const,
        };
      });

      // تحديث نقاط المجموعات إذا كانت مباراة مجموعات
      const updatedGroups = t.groups.map((grp) => ({
        ...grp,
        teams: grp.teams.map((gt) => {
          let played = 0;
          let won = 0;
          let points = 0;
          updatedMatches
            .filter((m) => m.stage === 'groups' && m.status === 'completed' && (m.teamAId === gt.teamId || m.teamBId === gt.teamId))
            .forEach((m) => {
              played += 1;
              if (m.winnerId === gt.teamId) {
                won += 1;
                points += 3;
              }
            });
          return { ...gt, played, won, points };
        }).sort((a, b) => b.points - a.points),
      }));

      // التحقق إذا اكتمل نصف النهائي لتوليد النهائي تلقائياً
      const sfMatches = updatedMatches.filter((m) => m.stage === 'semifinal' && m.status === 'completed');
      const hasFinal = updatedMatches.some((m) => m.stage === 'final');
      if (sfMatches.length === 2 && !hasFinal) {
        updatedMatches.push({
          id: `final_${Date.now()}`,
          stage: 'final',
          stageLabel: 'المباراة النهائية',
          teamAId: sfMatches[0].winnerId,
          teamAName: sfMatches[0].winnerName,
          teamBId: sfMatches[1].winnerId,
          teamBName: sfMatches[1].winnerName,
          scoreA: 0,
          scoreB: 0,
          winnerId: '',
          winnerName: '',
          scheduledAt: t.startsAt,
          status: 'scheduled',
        });
      }

      const finalMatch = updatedMatches.find((m) => m.stage === 'final' && m.status === 'completed');

      await updateDoc(doc(db, 'tournaments', t.id), {
        groups: updatedGroups,
        matches: updatedMatches,
        status: finalMatch ? 'finished' : t.status,
        winnerTeamId: finalMatch ? finalMatch.winnerId : t.winnerTeamId,
        winnerTeamName: finalMatch ? finalMatch.winnerName : t.winnerTeamName,
        updatedAt: serverTimestamp(),
      });

      if (finalMatch) {
        await addDoc(collection(db, 'notifications'), {
          userId: 'all',
          type: 'victory_qualified',
          title: `بطل بطولة ${t.title}: ${finalMatch.winnerName}`,
          message: `حسم فريق «${finalMatch.winnerName}» المباراة النهائية وتُوّج بالبطولة!`,
          linkTab: 'tournaments',
          isRead: false,
          createdAt: serverTimestamp(),
        });
      }

      showToast('تم تسجيل نتيجة المباراة وتحديث الجدول بنجاح.', 'success');
      await loadAll();
    } catch (err) {
      showToast(translateAppError(err, 'تعذر حفظ نتيجة المباراة.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleBanUser = async (u: UserPublic) => {
    if (u.uid === firebaseUser?.uid) {
      showToast('لا يمكنك حظر حسابك الشخصي.', 'error');
      return;
    }
    setBusy(true);
    try {
      const nextStatus = u.status === 'banned' ? 'active' : 'banned';
      await updateDoc(doc(db, 'users', u.uid), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
      showToast(nextStatus === 'banned' ? `تم حظر حساب ${u.displayName}` : `تم فك الحظر عن ${u.displayName}`, 'info');
      await loadAll();
    } catch (err) {
      showToast(translateAppError(err, 'تعذر تغيير حالة الحساب.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleInviteAdminEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return;
    const cleanEmail = inviteEmailInput.trim().toLowerCase();
    if (cleanEmail.length < 5 || !cleanEmail.includes('@') || !cleanEmail.includes('.')) {
      showToast('يرجى إدخال بريد إلكتروني صحيح.', 'error');
      return;
    }
    if (cleanEmail === PRIMARY_ADMIN_EMAIL) {
      showToast('هذا البريد يمتلك صلاحية المشرف الرئيسي بالفعل.', 'info');
      return;
    }

    const emailKey = cleanEmail.replace(/[^a-z0-9_-]/g, '_');
    setBusy(true);
    try {
      await setDoc(doc(db, 'adminInvites', emailKey), {
        emailKey,
        email: cleanEmail,
        grantedBy: firebaseUser.uid,
        grantedAt: serverTimestamp(),
      });

      const token = await firebaseUser.getIdToken();
      await fetch('/api/admin/invite-email', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ email: cleanEmail }),
      });

      setInviteEmailInput('');
      showToast('تم تعيين البريد كمشرف مساعد! فور تسجيل دخوله بحساب Google سيحصل على صلاحيات الإدارة.', 'success');
      await loadAll();
    } catch (err) {
      showToast(translateAppError(err, 'تعذر إضافة المشرف المساعد.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleRevokeAdminInvite = async (invite: AdminInviteRecord) => {
    if (!firebaseUser) return;
    setBusy(true);
    try {
      await deleteDoc(doc(db, 'adminInvites', invite.emailKey));
      const token = await firebaseUser.getIdToken();
      await fetch('/api/admin/revoke-email', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ email: invite.email }),
      });
      showToast(`تم سحب صلاحية الإشراف عن ${invite.email}.`, 'info');
      await loadAll();
    } catch (err) {
      showToast(translateAppError(err, 'تعذر سحب الدعوة.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleAdminRole = async (u: UserPublic) => {
    if (!firebaseUser) return;
    if (u.uid === firebaseUser.uid) {
      showToast('لا يمكنك تعديل صلاحية الإشراف الخاصة بحسابك.', 'error');
      return;
    }

    setBusy(true);
    try {
      let userEmail = '';
      try {
        const privSnap = await getDoc(doc(db, 'users', u.uid, 'private', 'info'));
        if (privSnap.exists()) {
          userEmail = String((privSnap.data() as { email?: string }).email || '').toLowerCase();
        }
      } catch {
        // تجاهل
      }

      if (userEmail === PRIMARY_ADMIN_EMAIL && u.role === 'admin') {
        showToast('لا يمكن سحب الإشراف من الحساب المؤسس للمنصة.', 'error');
        setBusy(false);
        return;
      }

      const token = await firebaseUser.getIdToken();

      if (u.role !== 'admin') {
        await setDoc(doc(db, 'admins', u.uid), {
          uid: u.uid,
          email: userEmail,
          grantedAt: serverTimestamp(),
        });
        await updateDoc(doc(db, 'users', u.uid), {
          role: 'admin',
          updatedAt: serverTimestamp(),
        });
        await fetch('/api/admin/register-uid', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ targetUid: u.uid }),
        });
        showToast(`تمت ترقية «${u.displayName}» إلى مشرف معك بنجاح!`, 'success');
      } else {
        await deleteDoc(doc(db, 'admins', u.uid)).catch(() => {});
        await updateDoc(doc(db, 'users', u.uid), {
          role: 'player',
          updatedAt: serverTimestamp(),
        });
        await fetch('/api/admin/unregister-uid', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ targetUid: u.uid }),
        });
        showToast(`تم سحب صلاحية الإشراف من «${u.displayName}» وإعادته لحساب عادي.`, 'info');
      }

      await loadAll();
    } catch (err) {
      showToast(translateAppError(err, 'تعذر تعديل صلاحيات الحساب.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteTeamAdmin = async (t: Team) => {
    setBusy(true);
    try {
      const batch = writeBatch(db);
      for (const mId of t.memberIds) {
        batch.delete(doc(db, 'teams', t.id, 'members', mId));
        batch.update(doc(db, 'users', mId), { teamId: '', updatedAt: serverTimestamp() });
      }
      batch.delete(doc(db, 'teams', t.id));
      await batch.commit();
      showToast(`تم حذف فريق «${t.name}» بنجاح.`, 'info');
      await loadAll();
    } catch (err) {
      showToast(translateAppError(err, 'تعذر حذف الفريق.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleCreatePrize = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prizeTitle.trim()) return;
    setBusy(true);
    try {
      await addDoc(collection(db, 'prizes'), {
        title: prizeTitle.trim(),
        description: prizeDesc.trim(),
        tier: prizeTier,
        pointsValue: Number(prizePts),
        recipientTeamName: prizeTeam.trim(),
        competitionTitle: prizeComp.trim(),
        status: prizeTeam.trim() ? 'awarded' : 'available',
        createdAt: serverTimestamp(),
      });
      setPrizeTitle('');
      setPrizeDesc('');
      setPrizeTeam('');
      setPrizeComp('');
      showToast('تمت إضافة الجائزة بنجاح!', 'success');
      await loadAll();
    } catch (err) {
      showToast(translateAppError(err, 'تعذر إضافة الجائزة.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const tabs: { id: AdminTab; label: string; icon: React.ReactNode }[] = [
    { id: 'overview', label: 'الإحصائيات المباشرة', icon: <BarChart3 className="w-4 h-4" /> },
    { id: 'questions', label: 'بنك الأسئلة', icon: <HelpCircle className="w-4 h-4" /> },
    { id: 'competitions', label: 'المسابقات', icon: <Play className="w-4 h-4" /> },
    { id: 'tournaments', label: 'البطولات', icon: <Trophy className="w-4 h-4" /> },
    { id: 'players', label: 'اللاعبون والصلاحيات', icon: <Users className="w-4 h-4" /> },
    { id: 'teams', label: 'الفرق', icon: <ShieldCheck className="w-4 h-4" /> },
    { id: 'prizes', label: 'الجوائز والنتائج', icon: <Award className="w-4 h-4" /> },
  ];

  const filteredPlayers = players.filter((p) => {
    const q = playerSearch.trim().toLowerCase();
    const matchesSearch =
      !q ||
      p.displayName.toLowerCase().includes(q) ||
      p.username.toLowerCase().includes(q);
    if (!matchesSearch) return false;
    if (playerFilter === 'admin') return p.role === 'admin';
    if (playerFilter === 'player') return p.role !== 'admin' && !p.isGuest;
    if (playerFilter === 'guest') return p.isGuest && p.role !== 'admin';
    if (playerFilter === 'banned') return p.status === 'banned';
    return true;
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      <div className="border-b border-slate-800 pb-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold font-display text-white">لوحة تحكم الإدارة</h1>
          <p className="text-sm text-slate-400 mt-1">
            إدارة كاملة للأسئلة والمسابقات والبطولات واللاعبين والفرق والجوائز في منصة ساحة التحدي.
          </p>
        </div>
        <button
          onClick={loadAll}
          className="px-4 py-2 rounded-lg bg-[#0F1629] border border-slate-800 hover:border-violet-500 text-xs font-semibold text-slate-200 cursor-pointer"
        >
          تحديث البيانات
        </button>
      </div>

      {/* شريط التبويبات */}
      <div className="flex flex-wrap gap-1.5 p-1.5 bg-[#0F1629] border border-slate-800 rounded-xl">
        {tabs.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              tab === t.id ? 'bg-violet-600 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            {t.icon}
            <span>{t.label}</span>
          </button>
        ))}
      </div>

      {loading ? (
        <div className="grid md:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 rounded-xl bg-[#0F1629] border border-slate-800 animate-pulse" />
          ))}
        </div>
      ) : (
        <>
          {/* 1. الإحصائيات ومتابعة المباشر */}
          {tab === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
                <div className="bg-[#0F1629] border border-slate-800 rounded-xl p-5">
                  <div className="text-xs text-slate-400">إجمالي اللاعبين</div>
                  <div className="text-2xl font-extrabold font-display text-white mt-1 tabular-nums">{players.length}</div>
                </div>
                <div className="bg-[#0F1629] border border-slate-800 rounded-xl p-5">
                  <div className="text-xs text-slate-400">الفرق المسجلة</div>
                  <div className="text-2xl font-extrabold font-display text-sky-400 mt-1 tabular-nums">{teams.length}</div>
                </div>
                <div className="bg-[#0F1629] border border-slate-800 rounded-xl p-5">
                  <div className="text-xs text-slate-400">الأسئلة المضافة</div>
                  <div className="text-2xl font-extrabold font-display text-violet-400 mt-1 tabular-nums">{questions.length}</div>
                </div>
                <div className="bg-[#0F1629] border border-slate-800 rounded-xl p-5">
                  <div className="text-xs text-slate-400">المسابقات</div>
                  <div className="text-2xl font-extrabold font-display text-amber-400 mt-1 tabular-nums">{competitions.length}</div>
                </div>
                <div className="bg-[#0F1629] border border-slate-800 rounded-xl p-5">
                  <div className="text-xs text-slate-400">البطولات</div>
                  <div className="text-2xl font-extrabold font-display text-emerald-400 mt-1 tabular-nums">{tournaments.length}</div>
                </div>
              </div>

              <div className="bg-[#0F1629] border border-slate-800 rounded-2xl p-6 space-y-4">
                <h2 className="text-lg font-bold font-display text-white">متابعة غرف اللعب المباشر الآن</h2>
                {activeLiveRooms.length === 0 ? (
                  <p className="text-sm text-slate-400">لا توجد غرف نشطة في هذه اللحظة.</p>
                ) : (
                  <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {activeLiveRooms.map((r) => (
                      <div key={r.competitionId} className="p-4 rounded-xl bg-[#070B18] border border-slate-800 space-y-1">
                        <div className="text-sm font-bold text-white">{r.title}</div>
                        <div className="text-xs text-sky-400 tabular-nums">المشاركون: {r.participantsCount}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 2. إدارة الأسئلة */}
          {tab === 'questions' && (
            <div className="grid lg:grid-cols-12 gap-6 items-start">
              <form onSubmit={handleSaveQuestion} className="lg:col-span-5 bg-[#0F1629] border border-slate-800 rounded-2xl p-6 space-y-4">
                <h2 className="text-lg font-bold font-display text-white">
                  {editingQId ? 'تعديل السؤال' : 'إضافة سؤال جديد'}
                </h2>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">المجال</label>
                  <select
                    value={qCategory}
                    onChange={(e) => setQCategory(e.target.value as QuestionCategory)}
                    className="w-full px-3 py-2 rounded-lg bg-[#070B18] border border-slate-800 text-sm text-white"
                  >
                    {QUESTION_CATEGORIES.map((c) => (
                      <option key={c.id} value={c.id}>{c.label}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">نص السؤال</label>
                  <textarea
                    value={qText}
                    onChange={(e) => setQText(e.target.value)}
                    rows={2}
                    required
                    className="w-full px-3 py-2 rounded-lg bg-[#070B18] border border-slate-800 text-sm text-white"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <input value={qOpt0} onChange={(e) => setQOpt0(e.target.value)} placeholder="الاختيار الأول" required className="px-3 py-2 rounded-lg bg-[#070B18] border border-slate-800 text-xs text-white" />
                  <input value={qOpt1} onChange={(e) => setQOpt1(e.target.value)} placeholder="الاختيار الثاني" required className="px-3 py-2 rounded-lg bg-[#070B18] border border-slate-800 text-xs text-white" />
                  <input value={qOpt2} onChange={(e) => setQOpt2(e.target.value)} placeholder="الاختيار الثالث" required className="px-3 py-2 rounded-lg bg-[#070B18] border border-slate-800 text-xs text-white" />
                  <input value={qOpt3} onChange={(e) => setQOpt3(e.target.value)} placeholder="الاختيار الرابع" required className="px-3 py-2 rounded-lg bg-[#070B18] border border-slate-800 text-xs text-white" />
                </div>

                <div className="grid grid-cols-3 gap-2.5">
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">الإجابة الصحيحة</label>
                    <select value={qCorrect} onChange={(e) => setQCorrect(Number(e.target.value))} className="w-full px-2.5 py-2 rounded-lg bg-[#070B18] border border-slate-800 text-xs text-white">
                      <option value={0}>الأول</option>
                      <option value={1}>الثاني</option>
                      <option value={2}>الثالث</option>
                      <option value={3}>الرابع</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">الوقت (ث)</label>
                    <input type="number" min={5} max={120} value={qTime} onChange={(e) => setQTime(Number(e.target.value))} className="w-full px-2.5 py-2 rounded-lg bg-[#070B18] border border-slate-800 text-xs text-white tabular-nums" />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">النقاط</label>
                    <input type="number" min={10} max={1000} value={qPoints} onChange={(e) => setQPoints(Number(e.target.value))} className="w-full px-2.5 py-2 rounded-lg bg-[#070B18] border border-slate-800 text-xs text-white tabular-nums" />
                  </div>
                </div>

                <input
                  value={qImage}
                  onChange={(e) => setQImage(e.target.value)}
                  dir="ltr"
                  placeholder="رابط صورة السؤال (اختياري)"
                  className="w-full px-3 py-2 rounded-lg bg-[#070B18] border border-slate-800 text-xs text-white text-left"
                />
                <input
                  value={qExplanation}
                  onChange={(e) => setQExplanation(e.target.value)}
                  placeholder="شرح الإجابة (اختياري)"
                  className="w-full px-3 py-2 rounded-lg bg-[#070B18] border border-slate-800 text-xs text-white"
                />

                <div className="flex gap-2">
                  <button type="submit" disabled={busy} className="flex-1 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer">
                    <Plus className="w-4 h-4" />
                    <span>{editingQId ? 'حفظ التعديل' : 'إضافة السؤال'}</span>
                  </button>
                  {editingQId && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingQId(null);
                        setQText('');
                        setQOpt0('');
                        setQOpt1('');
                        setQOpt2('');
                        setQOpt3('');
                      }}
                      className="px-3 py-2 rounded-xl bg-slate-800 text-slate-300 text-xs cursor-pointer"
                    >
                      إلغاء
                    </button>
                  )}
                </div>
              </form>

              <div className="lg:col-span-7 bg-[#0F1629] border border-slate-800 rounded-2xl p-6 space-y-4">
                <h2 className="text-lg font-bold font-display text-white">الأسئلة المخصصة ({questions.length})</h2>
                {questions.length === 0 ? (
                  <p className="text-sm text-slate-400">لم تُضف أسئلة مخصصة بعد. البنك الافتراضي (٢٠ سؤالاً) متاح تلقائياً في الخادم، ويمكنك إضافة أسئلتك من النموذج.</p>
                ) : (
                  <div className="divide-y divide-slate-800 max-h-[540px] overflow-y-auto">
                    {questions.map((q) => (
                      <div key={q.id} className="py-3.5 flex items-start justify-between gap-3">
                        <div className="space-y-1">
                          <div className="text-xs text-sky-400 font-semibold tabular-nums">
                            {CATEGORY_LABELS[q.category]} · {q.timeLimit} ث · {q.points} نقطة
                          </div>
                          <div className="text-sm font-bold text-white">{q.text}</div>
                          {secrets[q.id] && (
                            <div className="text-xs text-emerald-400">
                              الصحيحة: {q.options[secrets[q.id].correctIndex]}
                            </div>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            onClick={() => {
                              setEditingQId(q.id);
                              setQCategory(q.category);
                              setQText(q.text);
                              setQOpt0(q.options[0]);
                              setQOpt1(q.options[1]);
                              setQOpt2(q.options[2]);
                              setQOpt3(q.options[3]);
                              setQImage(q.imageUrl);
                              setQTime(q.timeLimit);
                              setQPoints(q.points);
                              setQCorrect(secrets[q.id]?.correctIndex ?? 0);
                              setQExplanation(secrets[q.id]?.explanation ?? '');
                            }}
                            className="p-2 rounded-lg bg-[#070B18] border border-slate-800 text-slate-300 hover:text-white cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDeleteQuestion(q.id)}
                            className="p-2 rounded-lg bg-rose-950/40 border border-rose-500/30 text-rose-300 hover:bg-rose-950/70 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 3. إدارة المسابقات */}
          {tab === 'competitions' && (
            <div className="grid lg:grid-cols-12 gap-6 items-start">
              <form onSubmit={handleCreateCompetition} className="lg:col-span-5 bg-[#0F1629] border border-slate-800 rounded-2xl p-6 space-y-4">
                <h2 className="text-lg font-bold font-display text-white">إنشاء مسابقة جديدة</h2>
                <input value={compTitle} onChange={(e) => setCompTitle(e.target.value)} placeholder="عنوان المسابقة" required className="w-full px-3 py-2 rounded-lg bg-[#070B18] border border-slate-800 text-sm text-white" />
                <textarea value={compDesc} onChange={(e) => setCompDesc(e.target.value)} placeholder="وصف مختصر للمسابقة" rows={2} className="w-full px-3 py-2 rounded-lg bg-[#070B18] border border-slate-800 text-sm text-white" />

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">المجال</label>
                    <select value={compCat} onChange={(e) => setCompCat(e.target.value as CompetitionCategory)} className="w-full px-3 py-2 rounded-lg bg-[#070B18] border border-slate-800 text-xs text-white">
                      <option value="mixed">مسابقة شاملة</option>
                      {QUESTION_CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">موعد الانطلاق</label>
                    <input type="datetime-local" value={compSchedule} onChange={(e) => setCompSchedule(e.target.value)} className="w-full px-2.5 py-2 rounded-lg bg-[#070B18] border border-slate-800 text-xs text-white" />
                  </div>
                </div>

                <div className="grid grid-cols-4 gap-2">
                  <div>
                    <label className="block text-[10px] text-slate-400 mb-1">الزمن (ث)</label>
                    <input type="number" min={10} max={120} value={compTime} onChange={(e) => setCompTime(Number(e.target.value))} className="w-full px-2 py-1.5 rounded bg-[#070B18] border border-slate-800 text-xs text-white tabular-nums" />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-400 mb-1">النقاط</label>
                    <input type="number" min={50} max={1000} value={compBasePts} onChange={(e) => setCompBasePts(Number(e.target.value))} className="w-full px-2 py-1.5 rounded bg-[#070B18] border border-slate-800 text-xs text-white tabular-nums" />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-400 mb-1">السرعة</label>
                    <input type="number" min={0} max={500} value={compSpeedBonus} onChange={(e) => setCompSpeedBonus(Number(e.target.value))} className="w-full px-2 py-1.5 rounded bg-[#070B18] border border-slate-800 text-xs text-white tabular-nums" />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-400 mb-1">أقصى فرق</label>
                    <input type="number" min={2} max={64} value={compMaxTeams} onChange={(e) => setCompMaxTeams(Number(e.target.value))} className="w-full px-2 py-1.5 rounded bg-[#070B18] border border-slate-800 text-xs text-white tabular-nums" />
                  </div>
                </div>

                <input value={compPrize} onChange={(e) => setCompPrize(e.target.value)} placeholder="الجائزة المخصصة" className="w-full px-3 py-2 rounded-lg bg-[#070B18] border border-slate-800 text-xs text-white" />

                {questions.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="text-xs font-semibold text-slate-300">اختر الأسئلة ({compSelectedQs.length} محدد - أو يعتمد البنك الافتراضي)</div>
                    <div className="max-h-36 overflow-y-auto space-y-1 p-2 rounded-lg bg-[#070B18] border border-slate-800">
                      {questions.map((q) => (
                        <label key={q.id} className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={compSelectedQs.includes(q.id)}
                            onChange={(e) =>
                              setCompSelectedQs((prev) =>
                                e.target.checked ? [...prev, q.id] : prev.filter((id) => id !== q.id)
                              )
                            }
                          />
                          <span className="truncate">{q.text}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                )}

                <button type="submit" disabled={busy} className="w-full py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold cursor-pointer">
                  إنشاء المسابقة ونشرها
                </button>
              </form>

              <div className="lg:col-span-7 bg-[#0F1629] border border-slate-800 rounded-2xl p-6 space-y-4">
                <h2 className="text-lg font-bold font-display text-white">المسابقات المجدولة والمباشرة ({competitions.length})</h2>
                <div className="divide-y divide-slate-800">
                  {competitions.map((c) => (
                    <div key={c.id} className="py-4 flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="text-xs text-sky-400">
                          {COMPETITION_STATUS_LABELS[c.status]} · {CATEGORY_LABELS[c.category]} · {formatArabicDateTime(c.scheduledAt)}
                        </div>
                        <div className="text-sm font-bold text-white">{c.title}</div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {c.status === 'upcoming' && (
                          <button onClick={() => handleSetCompetitionStatus(c, 'live')} className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold cursor-pointer">
                            بدء البث المباشر
                          </button>
                        )}
                        {c.status === 'live' && (
                          <>
                            <button onClick={() => onEnterLiveCompetition(c)} className="px-3 py-1.5 rounded-lg bg-violet-600 text-white text-xs font-bold cursor-pointer">
                              إدارة الغرفة
                            </button>
                            <button onClick={() => handleSetCompetitionStatus(c, 'finished')} className="px-3 py-1.5 rounded-lg bg-slate-800 text-slate-300 text-xs cursor-pointer">
                              إنهاء
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* 4. إدارة البطولات */}
          {tab === 'tournaments' && (
            <div className="grid lg:grid-cols-12 gap-6 items-start">
              <form onSubmit={handleCreateTournament} className="lg:col-span-4 bg-[#0F1629] border border-slate-800 rounded-2xl p-6 space-y-4">
                <h2 className="text-lg font-bold font-display text-white">إنشاء بطولة جديدة</h2>
                <input value={tourTitle} onChange={(e) => setTourTitle(e.target.value)} placeholder="اسم البطولة" required className="w-full px-3 py-2 rounded-lg bg-[#070B18] border border-slate-800 text-sm text-white" />
                <textarea value={tourDesc} onChange={(e) => setTourDesc(e.target.value)} placeholder="وصف البطولة وقوانينها" rows={2} className="w-full px-3 py-2 rounded-lg bg-[#070B18] border border-slate-800 text-sm text-white" />
                <select value={tourCat} onChange={(e) => setTourCat(e.target.value as CompetitionCategory)} className="w-full px-3 py-2 rounded-lg bg-[#070B18] border border-slate-800 text-xs text-white">
                  <option value="mixed">مجالات شاملة</option>
                  {QUESTION_CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
                </select>
                <div className="grid grid-cols-2 gap-3">
                  <select value={tourMaxTeams} onChange={(e) => setTourMaxTeams(Number(e.target.value) as 4 | 8 | 16)} className="px-3 py-2 rounded-lg bg-[#070B18] border border-slate-800 text-xs text-white">
                    <option value={4}>٤ فرق</option>
                    <option value={8}>٨ فرق</option>
                    <option value={16}>١٦ فريقاً</option>
                  </select>
                  <input type="datetime-local" value={tourStartsAt} onChange={(e) => setTourStartsAt(e.target.value)} className="px-2 py-2 rounded-lg bg-[#070B18] border border-slate-800 text-xs text-white" />
                </div>
                <input value={tourPrize} onChange={(e) => setTourPrize(e.target.value)} placeholder="جائزة البطولة" className="w-full px-3 py-2 rounded-lg bg-[#070B18] border border-slate-800 text-xs text-white" />
                <button type="submit" disabled={busy} className="w-full py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold cursor-pointer">
                  إطلاق البطولة
                </button>
              </form>

              <div className="lg:col-span-8 space-y-4">
                {tournaments.map((t) => (
                  <div key={t.id} className="bg-[#0F1629] border border-slate-800 rounded-2xl p-6 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <div className="text-xs text-amber-400">{TOURNAMENT_STATUS_LABELS[t.status]} · {t.registeredTeamIds.length}/{t.maxTeams} فريق</div>
                        <h3 className="text-lg font-bold font-display text-white">{t.title}</h3>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {t.status === 'registration' && (
                          <button onClick={() => handleGenerateGroups(t)} className="px-3.5 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold cursor-pointer">
                            تقسيم المجموعات والجدول
                          </button>
                        )}
                        {t.status === 'groups' && (
                          <button onClick={() => handleGenerateKnockout(t)} className="px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer">
                            توليد خروج المغلوب
                          </button>
                        )}
                      </div>
                    </div>

                    {t.matches.length > 0 && (
                      <div className="divide-y divide-slate-800 bg-[#070B18] border border-slate-800 rounded-xl">
                        {t.matches.map((m) => (
                          <div key={m.id} className="p-3 flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums">
                            <span className="text-violet-300">{m.stageLabel}</span>
                            <span className="text-white font-bold">{m.teamAName} ضد {m.teamBName}</span>
                            {m.status === 'completed' ? (
                              <span className="text-emerald-400 font-bold">انتهت ({m.scoreA} - {m.scoreB}) · الفائز: {m.winnerName}</span>
                            ) : (
                              <div className="flex items-center gap-1.5">
                                <button onClick={() => handleRecordTournamentMatch(t, m.id, 300, 150)} className="px-2.5 py-1 rounded bg-violet-600 text-white cursor-pointer">
                                  فوز {m.teamAName}
                                </button>
                                <button onClick={() => handleRecordTournamentMatch(t, m.id, 150, 300)} className="px-2.5 py-1 rounded bg-sky-600 text-white cursor-pointer">
                                  فوز {m.teamBName}
                                </button>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 5. إدارة اللاعبين والصلاحيات */}
          {tab === 'players' && (
            <div className="space-y-6">
              {/* تعيين مشرف مساعد بالبريد الإلكتروني */}
              <div className="grid lg:grid-cols-12 gap-6 items-start">
                <form onSubmit={handleInviteAdminEmail} className="lg:col-span-5 bg-[#0F1629] border border-slate-800 rounded-2xl p-6 space-y-4">
                  <div className="flex items-center gap-2.5">
                    <MailPlus className="w-5 h-5 text-violet-400 shrink-0" />
                    <h2 className="text-lg font-bold font-display text-white">تعيين مشرف مساعد بالبريد الإلكتروني</h2>
                  </div>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    أضف البريد الإلكتروني لحساب المشرف الثاني الذي تريد منحه صلاحيات الإدارة معك. بمجرد تسجيل دخوله بحساب Google أو بريد مؤكد، ستُفتح له لوحة الإدارة تلقائياً.
                  </p>
                  <div className="flex flex-col sm:flex-row gap-2.5">
                    <input
                      type="email"
                      value={inviteEmailInput}
                      onChange={(e) => setInviteEmailInput(e.target.value)}
                      placeholder="أدخل البريد الإلكتروني للمشرف الجديد"
                      required
                      className="flex-1 px-3.5 py-2.5 rounded-xl bg-[#070B18] border border-slate-800 text-sm text-white placeholder:text-slate-500"
                    />
                    <button
                      type="submit"
                      disabled={busy}
                      className="px-4 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <UserPlus className="w-4 h-4" />
                      <span>منح صلاحية مشرف</span>
                    </button>
                  </div>
                </form>

                <div className="lg:col-span-7 bg-[#0F1629] border border-slate-800 rounded-2xl p-6 space-y-3">
                  <h3 className="text-base font-bold font-display text-white">
                    حسابات المشرفين المدعوة بالبريد ({adminInvites.length})
                  </h3>
                  {adminInvites.length === 0 ? (
                    <p className="text-xs text-slate-400">
                      لا توجد دعوات إشراف إضافية حالياً. يمكنك إضافة بريد إلكتروني من النموذج المقابل أو ترقية أي زائر أو لاعب مباشرة من الجدول أدناه.
                    </p>
                  ) : (
                    <div className="divide-y divide-slate-800">
                      {adminInvites.map((inv) => (
                        <div key={inv.emailKey} className="py-3 flex flex-wrap items-center justify-between gap-3">
                          <div className="space-y-0.5">
                            <div dir="ltr" className="text-sm font-bold text-white text-right">
                              {inv.email}
                            </div>
                            <div className="text-xs text-emerald-400">مصرّح له بصلاحيات المشرف الكاملة</div>
                          </div>
                          <button
                            disabled={busy}
                            onClick={() => handleRevokeAdminInvite(inv)}
                            className="px-3 py-1.5 rounded-lg bg-rose-950/50 border border-rose-500/30 text-rose-300 hover:bg-rose-950/80 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            <ShieldOff className="w-3.5 h-3.5" />
                            <span>سحب الدعوة</span>
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* التحكم في صلاحيات اللاعبين والزوار */}
              <div className="bg-[#0F1629] border border-slate-800 rounded-2xl overflow-hidden">
                <div className="p-5 border-b border-slate-800 flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h2 className="text-lg font-bold font-display text-white">التحكم في صلاحيات اللاعبين والزوار</h2>
                    <p className="text-xs text-slate-400 mt-0.5">
                      يمكنك ترقية أي لاعب مسجل أو زائر (ضيف) إلى مشرف معك، أو سحب الإشراف، أو إيقاف وحظر أي حساب.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <div className="relative">
                      <Search className="w-4 h-4 text-slate-500 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        value={playerSearch}
                        onChange={(e) => setPlayerSearch(e.target.value)}
                        placeholder="ابحث بالاسم أو المعرّف..."
                        className="pr-9 pl-3 py-2 rounded-xl bg-[#070B18] border border-slate-800 text-xs text-white w-56"
                      />
                    </div>

                    <div className="flex flex-wrap gap-1 p-1 bg-[#070B18] border border-slate-800 rounded-xl">
                      {(
                        [
                          { id: 'all', label: 'الكل' },
                          { id: 'admin', label: 'المشرفون' },
                          { id: 'player', label: 'المسجلون' },
                          { id: 'guest', label: 'الزوار والضيوف' },
                          { id: 'banned', label: 'المحظورون' },
                        ] as { id: PlayerFilter; label: string }[]
                      ).map((f) => (
                        <button
                          key={f.id}
                          onClick={() => setPlayerFilter(f.id)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer ${
                            playerFilter === f.id ? 'bg-violet-600 text-white' : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          {f.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-[#161F38] border-b border-slate-800 text-xs text-slate-400">
                      <tr>
                        <th className="text-right py-3 px-4">اللاعب / الزائر</th>
                        <th className="text-center py-3 px-4">الصلاحية ونوع الحساب</th>
                        <th className="text-center py-3 px-4">النقاط</th>
                        <th className="text-center py-3 px-4">الحالة</th>
                        <th className="text-left py-3 px-4">التحكم والصلاحيات</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800 tabular-nums">
                      {filteredPlayers.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="py-10 text-center text-xs text-slate-400">
                            لا توجد حسابات مطابقة لخيار البحث أو التصنيف الحالي.
                          </td>
                        </tr>
                      ) : (
                        filteredPlayers.map((p) => (
                          <tr key={p.uid}>
                            <td className="py-3 px-4">
                              <div className="font-bold text-white">{p.displayName}</div>
                              <div className="text-xs text-slate-500">@{p.username}</div>
                            </td>
                            <td className="py-3 px-4 text-center text-xs">
                              {p.role === 'admin' ? (
                                <span className="font-bold text-amber-400">
                                  مشرف {p.isGuest ? '(حساب زائر)' : ''}
                                </span>
                              ) : p.isGuest ? (
                                <span className="text-sky-400 font-semibold">زائر / ضيف</span>
                              ) : (
                                <span className="text-slate-300">لاعب مسجل</span>
                              )}
                            </td>
                            <td className="py-3 px-4 text-center text-sky-400 font-bold">{p.totalPoints}</td>
                            <td className="py-3 px-4 text-center text-xs">
                              <span className={p.status === 'banned' ? 'text-rose-400 font-bold' : 'text-emerald-400'}>
                                {p.status === 'banned' ? 'محظور' : 'نشط'}
                              </span>
                            </td>
                            <td className="py-3 px-4 text-left">
                              {p.uid === firebaseUser?.uid ? (
                                <span className="text-xs text-slate-500 font-semibold">حسابك الحالي</span>
                              ) : (
                                <div className="inline-flex flex-wrap items-center justify-end gap-2">
                                  <button
                                    disabled={busy}
                                    onClick={() => handleToggleAdminRole(p)}
                                    className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                                      p.role === 'admin'
                                        ? 'bg-amber-950/50 text-amber-300 border border-amber-500/30 hover:bg-amber-950/80'
                                        : 'bg-violet-950/60 text-violet-200 border border-violet-500/40 hover:bg-violet-900/70'
                                    }`}
                                  >
                                    {p.role === 'admin' ? (
                                      <>
                                        <ShieldOff className="w-3.5 h-3.5" />
                                        <span>سحب الإشراف</span>
                                      </>
                                    ) : (
                                      <>
                                        <UserCheck className="w-3.5 h-3.5" />
                                        <span>ترقية لمشرف</span>
                                      </>
                                    )}
                                  </button>

                                  <button
                                    disabled={busy}
                                    onClick={() => handleToggleBanUser(p)}
                                    className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                                      p.status === 'banned'
                                        ? 'bg-emerald-950/50 text-emerald-300 border border-emerald-500/30'
                                        : 'bg-rose-950/50 text-rose-300 border border-rose-500/30'
                                    }`}
                                  >
                                    {p.status === 'banned' ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Ban className="w-3.5 h-3.5" />}
                                    <span>{p.status === 'banned' ? 'فك الحظر' : 'إيقاف وحظر'}</span>
                                  </button>
                                </div>
                              )}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* 6. إدارة الفرق */}
          {tab === 'teams' && (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {teams.map((t) => (
                <div key={t.id} className="bg-[#0F1629] border border-slate-800 rounded-xl p-5 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-base font-bold text-white">{t.name}</div>
                    <div className="text-xs text-slate-400 tabular-nums mt-0.5">
                      {t.memberCount}/3 لاعبين · كود: {t.inviteCode} · {t.totalPoints} نقطة
                    </div>
                  </div>
                  <button
                    disabled={busy}
                    onClick={() => handleDeleteTeamAdmin(t)}
                    className="p-2 rounded-lg bg-rose-950/40 border border-rose-500/30 text-rose-300 hover:bg-rose-950/70 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* 7. الجوائز ومراجعة النتائج */}
          {tab === 'prizes' && (
            <div className="grid lg:grid-cols-12 gap-6 items-start">
              <form onSubmit={handleCreatePrize} className="lg:col-span-5 bg-[#0F1629] border border-slate-800 rounded-2xl p-6 space-y-4">
                <h2 className="text-lg font-bold font-display text-white">إضافة ومنح جائزة</h2>
                <input value={prizeTitle} onChange={(e) => setPrizeTitle(e.target.value)} placeholder="عنوان الجائزة" required className="w-full px-3 py-2 rounded-lg bg-[#070B18] border border-slate-800 text-sm text-white" />
                <input value={prizeDesc} onChange={(e) => setPrizeDesc(e.target.value)} placeholder="وصف الجائزة" className="w-full px-3 py-2 rounded-lg bg-[#070B18] border border-slate-800 text-sm text-white" />
                <div className="grid grid-cols-2 gap-3">
                  <select value={prizeTier} onChange={(e) => setPrizeTier(e.target.value as typeof prizeTier)} className="px-3 py-2 rounded-lg bg-[#070B18] border border-slate-800 text-xs text-white">
                    <option value="gold">المركز الذهبي</option>
                    <option value="silver">المركز الفضي</option>
                    <option value="bronze">المركز البرونزي</option>
                    <option value="special">جائزة خاصة</option>
                  </select>
                  <input type="number" min={0} value={prizePts} onChange={(e) => setPrizePts(Number(e.target.value))} placeholder="قيمة النقاط" className="px-3 py-2 rounded-lg bg-[#070B18] border border-slate-800 text-xs text-white tabular-nums" />
                </div>
                <input value={prizeComp} onChange={(e) => setPrizeComp(e.target.value)} placeholder="اسم المسابقة المرتبطة" className="w-full px-3 py-2 rounded-lg bg-[#070B18] border border-slate-800 text-xs text-white" />
                <input value={prizeTeam} onChange={(e) => setPrizeTeam(e.target.value)} placeholder="اسم الفريق الفائز (اختياري)" className="w-full px-3 py-2 rounded-lg bg-[#070B18] border border-slate-800 text-xs text-white" />
                <button type="submit" disabled={busy} className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer">
                  حفظ الجائزة
                </button>
              </form>

              <div className="lg:col-span-7 space-y-6">
                <div className="bg-[#0F1629] border border-slate-800 rounded-2xl p-6 space-y-3">
                  <h2 className="text-lg font-bold font-display text-white">الجوائز المسجلة ({prizes.length})</h2>
                  {prizes.length === 0 ? (
                    <p className="text-xs text-slate-400">لا توجد جوائز مسجلة بعد.</p>
                  ) : (
                    <div className="divide-y divide-slate-800">
                      {prizes.map((pr) => (
                        <div key={pr.id} className="py-3 flex items-center justify-between text-xs">
                          <div>
                            <div className="text-sm font-bold text-white">{pr.title}</div>
                            <div className="text-slate-400">{pr.competitionTitle || 'جائزة عامة'} · {pr.recipientTeamName ? `ممنوحة لـ ${pr.recipientTeamName}` : 'متاحة'}</div>
                          </div>
                          <span className="text-amber-400 font-bold tabular-nums">{pr.pointsValue} نقطة</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="bg-[#0F1629] border border-slate-800 rounded-2xl p-6 space-y-3">
                  <h2 className="text-lg font-bold font-display text-white">مراجعة النتائج النهائية ({results.length})</h2>
                  {results.length === 0 ? (
                    <p className="text-xs text-slate-400">لا توجد نتائج مسجلة في قاعدة البيانات بعد.</p>
                  ) : (
                    <div className="divide-y divide-slate-800">
                      {results.map((r) => (
                        <div key={r.id} className="py-3 flex items-center justify-between text-xs">
                          <div>
                            <div className="text-sm font-bold text-white">{r.competitionTitle}</div>
                            <div className="text-slate-400">الفائز: {r.winnerTeamName}</div>
                          </div>
                          <span className="text-slate-500">{formatArabicDateTime(r.finishedAt)}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
