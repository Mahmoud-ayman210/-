import { useEffect, useState } from 'react';
import { collection, doc, getDocs, limit, query, serverTimestamp, updateDoc, where, arrayUnion } from 'firebase/firestore';
import { Clock, Play, Trophy, Users, CheckCircle2, ShieldAlert } from 'lucide-react';
import { db, translateAppError } from '../firebase';
import { useAuth } from '../context/AuthContext';
import { Competition, CompetitionCategory, PageId } from '../types/arena';
import { CATEGORY_LABELS, COMPETITION_STATUS_LABELS, QUESTION_CATEGORIES, formatArabicDateTime } from '../data/catalog';

interface CompetitionsPageProps {
  onNavigate: (page: PageId) => void;
  onEnterLiveCompetition: (competition: Competition) => void;
}

export function CompetitionsPage({ onNavigate, onEnterLiveCompetition }: CompetitionsPageProps) {
  const { firebaseUser, team, isGuest, showToast } = useAuth();
  const [competitions, setCompetitions] = useState<Competition[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<'all' | 'live' | 'upcoming' | 'finished'>('all');
  const [catFilter, setCatFilter] = useState<'all' | CompetitionCategory>('all');
  const [busyId, setBusyId] = useState('');

  const loadCompetitions = async () => {
    setLoading(true);
    try {
      const snap = await getDocs(
        query(
          collection(db, 'competitions'),
          where('status', 'in', ['upcoming', 'live', 'finished']),
          limit(40)
        )
      );
      setCompetitions(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Competition, 'id'>) })));
    } catch {
      // تجاهل
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCompetitions();
  }, []);

  const handleRegisterTeam = async (comp: Competition) => {
    if (!firebaseUser) {
      onNavigate('auth');
      return;
    }
    if (isGuest) {
      showToast('يجب التسجيل بحساب كامل للمشاركة في المسابقات.', 'error');
      return;
    }
    if (!team) {
      showToast('يجب أن تكون منضماً إلى فريق أولاً.', 'error');
      onNavigate('teams');
      return;
    }
    if (team.captainId !== firebaseUser.uid) {
      showToast('قائد الفريق فقط يمكنه تسجيل الفريق في المسابقات.', 'error');
      return;
    }
    if (!team.isComplete || team.memberCount !== 3) {
      showToast('لا يمكن المشاركة في المسابقة قبل اكتمال الفريق (٣ لاعبين).', 'error');
      return;
    }
    if (comp.registeredTeamIds.includes(team.id)) {
      showToast('فريقك مسجل بالفعل في هذه المسابقة.', 'info');
      return;
    }
    if (comp.registeredTeamIds.length >= comp.maxTeams) {
      showToast('اكتمل الحد الأقصى للفرق في هذه المسابقة.', 'error');
      return;
    }

    setBusyId(comp.id);
    try {
      await updateDoc(doc(db, 'competitions', comp.id), {
        registeredTeamIds: arrayUnion(team.id),
        updatedAt: serverTimestamp(),
      });
      showToast(`تم تسجيل فريق «${team.name}» في المسابقة بنجاح!`, 'success');
      await loadCompetitions();
    } catch (err) {
      showToast(translateAppError(err, 'تعذر تسجيل الفريق في المسابقة.'), 'error');
    } finally {
      setBusyId('');
    }
  };

  const filtered = competitions.filter((c) => {
    if (statusFilter !== 'all' && c.status !== statusFilter) return false;
    if (catFilter !== 'all' && c.category !== catFilter) return false;
    return true;
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-800 pb-5">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold font-display text-white">المسابقات الجماعية</h1>
          <p className="text-sm text-slate-400 mt-1">
            تصفح المسابقات المباشرة والقادمة عبر ٨ مجالات معرفية، وسجّل فريقك المكتمل.
          </p>
        </div>

        <button
          onClick={() => onNavigate(firebaseUser ? 'live' : 'auth')}
          className="px-5 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-sm font-bold flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Play className="w-4 h-4" />
          <span>غرفة التحدي الفوري</span>
        </button>
      </div>

      {/* أشرطة التصفية */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-1 p-1 bg-[#0F1629] border border-slate-800 rounded-lg">
          {[
            { id: 'all', label: 'الكل' },
            { id: 'live', label: 'مباشرة الآن' },
            { id: 'upcoming', label: 'قادمة' },
            { id: 'finished', label: 'منتهية' },
          ].map((s) => (
            <button
              key={s.id}
              onClick={() => setStatusFilter(s.id as typeof statusFilter)}
              className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                statusFilter === s.id ? 'bg-violet-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>

        <select
          value={catFilter}
          onChange={(e) => setCatFilter(e.target.value as typeof catFilter)}
          className="px-3.5 py-2 rounded-lg bg-[#0F1629] border border-slate-800 text-xs font-semibold text-slate-200 outline-none focus:border-violet-500"
        >
          <option value="all">جميع المجالات</option>
          <option value="mixed">مسابقة شاملة</option>
          {QUESTION_CATEGORIES.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
            </option>
          ))}
        </select>
      </div>

      {team && !team.isComplete && (
        <div className="p-4 rounded-xl bg-amber-950/30 border border-amber-500/40 flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm text-amber-200">
          <div className="flex items-center gap-2.5">
            <ShieldAlert className="w-5 h-5 text-amber-400 shrink-0" />
            <span>فريقك «{team.name}» يضم {team.memberCount} من ٣ لاعبين. يجب اكتمال الفريق للتسجيل في المسابقات الرسمية.</span>
          </div>
          <button
            onClick={() => onNavigate('teams')}
            className="px-3.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs cursor-pointer"
          >
            إكمال الفريق
          </button>
        </div>
      )}

      {loading ? (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-56 rounded-xl bg-[#0F1629] border border-slate-800 animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-[#0F1629] border border-slate-800 rounded-2xl p-10 text-center space-y-4">
          <Trophy className="w-10 h-10 text-slate-600 mx-auto" />
          <h3 className="text-lg font-bold font-display text-white">لا توجد مسابقات مطابقة للبحث حالياً</h3>
          <p className="text-sm text-slate-400 max-w-md mx-auto">
            يمكنك تغيير خيارات التصفية أو الدخول مباشرة إلى غرفة التحدي الفوري لبدء منافسة سريعة الآن.
          </p>
          <button
            onClick={() => onNavigate(firebaseUser ? 'live' : 'auth')}
            className="px-5 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-sm font-bold cursor-pointer"
          >
            ابدأ تحدي فوري
          </button>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((comp) => {
            const isRegistered = team ? comp.registeredTeamIds.includes(team.id) : false;
            return (
              <div
                key={comp.id}
                className="bg-[#0F1629] border border-slate-800 rounded-xl p-6 flex flex-col justify-between gap-5"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2 text-xs text-slate-400">
                    <span className={comp.status === 'live' ? 'text-sky-400 font-bold' : comp.status === 'upcoming' ? 'text-amber-400 font-semibold' : 'text-slate-500'}>
                      {COMPETITION_STATUS_LABELS[comp.status]}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{CATEGORY_LABELS[comp.category]}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{comp.questionIds.length} سؤال</span>
                  </div>

                  <h3 className="text-lg font-bold font-display text-white">{comp.title}</h3>
                  <p className="text-xs text-slate-400 leading-relaxed line-clamp-2">
                    {comp.description || 'مسابقة جماعية مباشرة بنظام النقاط والسرعة.'}
                  </p>
                </div>

                <div className="space-y-3 pt-4 border-t border-slate-800 text-xs text-slate-400">
                  <div className="flex items-center justify-between tabular-nums">
                    <span className="flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5" />
                      <span>{comp.registeredTeamIds.length} / {comp.maxTeams} فريق</span>
                    </span>
                    <span className="flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5" />
                      <span>{comp.timePerQuestion} ثانية للسؤال</span>
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>الموعد: {formatArabicDateTime(comp.scheduledAt)}</span>
                    {comp.prizeTitle && <span className="text-amber-400 font-semibold">الجائزة: {comp.prizeTitle}</span>}
                  </div>

                  {comp.status === 'live' && (
                    <button
                      onClick={() => (firebaseUser ? onEnterLiveCompetition(comp) : onNavigate('auth'))}
                      className="w-full py-2.5 px-4 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-bold text-xs flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5" />
                      <span>دخول البث المباشر</span>
                    </button>
                  )}

                  {comp.status === 'upcoming' && (
                    <div className="flex gap-2">
                      {isRegistered ? (
                        <div className="w-full py-2.5 px-4 rounded-lg bg-emerald-950/40 border border-emerald-500/40 text-emerald-300 font-bold text-xs flex items-center justify-center gap-2">
                          <CheckCircle2 className="w-4 h-4" />
                          <span>فريقك مسجل في المسابقة</span>
                        </div>
                      ) : (
                        <button
                          disabled={busyId === comp.id}
                          onClick={() => handleRegisterTeam(comp)}
                          className="w-full py-2.5 px-4 rounded-lg bg-violet-600 hover:bg-violet-500 text-white font-bold text-xs transition-colors disabled:opacity-60 cursor-pointer"
                        >
                          {busyId === comp.id ? 'جاري التسجيل...' : 'تسجيل الفريق'}
                        </button>
                      )}
                    </div>
                  )}

                  {comp.status === 'finished' && (
                    <div className="py-2 px-3 rounded-lg bg-[#070B18] border border-slate-800 text-center text-xs text-slate-300">
                      الفائز: <span className="text-amber-400 font-bold">{comp.winnerTeamName || 'تم تسجيل النتيجة'}</span>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
