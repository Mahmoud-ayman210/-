import { useEffect, useState } from 'react';
import { arrayUnion, collection, doc, getDocs, limit, query, serverTimestamp, updateDoc, where } from 'firebase/firestore';
import { Award, Calendar, CheckCircle2, Trophy, Users } from 'lucide-react';
import { db, translateAppError } from '../firebase';
import { useAuth } from '../context/AuthContext';
import { PageId, Tournament } from '../types/arena';
import { ASSETS, CATEGORY_LABELS, TOURNAMENT_STATUS_LABELS, formatArabicDateTime } from '../data/catalog';

interface TournamentsPageProps {
  onNavigate: (page: PageId) => void;
}

export function TournamentsPage({ onNavigate }: TournamentsPageProps) {
  const { firebaseUser, team, isGuest, showToast } = useAuth();
  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [selectedId, setSelectedId] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState('');

  const loadTournaments = async () => {
    setLoading(true);
    try {
      const snap = await getDocs(
        query(
          collection(db, 'tournaments'),
          where('status', 'in', ['registration', 'groups', 'knockout', 'finished']),
          limit(20)
        )
      );
      const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Tournament, 'id'>) }));
      setTournaments(list);
      if (list.length > 0 && !selectedId) {
        setSelectedId(list[0].id);
      }
    } catch {
      // تجاهل
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTournaments();
  }, []);

  const handleRegister = async (t: Tournament) => {
    if (!firebaseUser) {
      onNavigate('auth');
      return;
    }
    if (isGuest) {
      showToast('التسجيل في البطولات متاح للحسابات الدائمة فقط.', 'error');
      return;
    }
    if (!team) {
      showToast('يرجى الانضمام لفريق أولاً.', 'error');
      onNavigate('teams');
      return;
    }
    if (team.captainId !== firebaseUser.uid) {
      showToast('قائد الفريق فقط يملك صلاحية تسجيل الفريق في البطولة.', 'error');
      return;
    }
    if (!team.isComplete || team.memberCount !== 3) {
      showToast('يجب اكتمال الفريق (٣ لاعبين) قبل التسجيل في البطولات.', 'error');
      return;
    }
    if (t.registeredTeamIds.includes(team.id)) {
      showToast('فريقك مسجل بالفعل في هذه البطولة.', 'info');
      return;
    }
    if (t.registeredTeamIds.length >= t.maxTeams) {
      showToast('اكتمل العدد الأقصى للفرق في هذه البطولة.', 'error');
      return;
    }

    setBusyId(t.id);
    try {
      await updateDoc(doc(db, 'tournaments', t.id), {
        registeredTeamIds: arrayUnion(team.id),
        updatedAt: serverTimestamp(),
      });
      showToast(`تم تسجيل فريق «${team.name}» في بطولة «${t.title}»!`, 'success');
      await loadTournaments();
    } catch (err) {
      showToast(translateAppError(err, 'تعذر التسجيل في البطولة.'), 'error');
    } finally {
      setBusyId('');
    }
  };

  const selected = tournaments.find((t) => t.id === selectedId) || tournaments[0] || null;
  const knockoutMatches = selected?.matches.filter((m) => m.stage !== 'groups') || [];
  const groupMatches = selected?.matches.filter((m) => m.stage === 'groups') || [];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      <div className="border-b border-slate-800 pb-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold font-display text-white">البطولات الرسمية</h1>
          <p className="text-sm text-slate-400 mt-1">
            بطولات موسمية تبدأ بدور المجموعات ثم الأدوار الإقصائية (نصف النهائي والنهائي).
          </p>
        </div>
      </div>

      {loading ? (
        <div className="grid md:grid-cols-2 gap-5">
          <div className="h-48 rounded-xl bg-[#0F1629] border border-slate-800 animate-pulse" />
          <div className="h-48 rounded-xl bg-[#0F1629] border border-slate-800 animate-pulse" />
        </div>
      ) : tournaments.length === 0 ? (
        <div className="bg-[#0F1629] border border-slate-800 rounded-2xl p-10 text-center space-y-4">
          <img
            src={ASSETS.trophy}
            alt="كأس البطولات"
            referrerPolicy="no-referrer"
            className="w-20 h-20 rounded-2xl object-cover mx-auto border border-slate-700"
          />
          <h2 className="text-xl font-bold font-display text-white">لا توجد بطولات منشورة حالياً</h2>
          <p className="text-sm text-slate-400 max-w-md mx-auto">
            تُعلن البطولات عبر لوحة الإدارة مع جدول المجموعات والمباريات. يمكنك متابعة المسابقات اليومية في هذه الأثناء.
          </p>
        </div>
      ) : (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          {/* قائمة البطولات */}
          <div className="lg:col-span-4 space-y-3">
            {tournaments.map((t) => {
              const active = selected?.id === t.id;
              return (
                <button
                  key={t.id}
                  onClick={() => setSelectedId(t.id)}
                  className={`w-full text-right p-5 rounded-xl border transition-colors cursor-pointer ${
                    active
                      ? 'bg-violet-950/30 border-violet-500'
                      : 'bg-[#0F1629] border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <div className="text-xs text-sky-400 font-semibold">
                    {TOURNAMENT_STATUS_LABELS[t.status]} · {CATEGORY_LABELS[t.category]}
                  </div>
                  <div className="text-base font-bold font-display text-white mt-1">{t.title}</div>
                  <div className="flex items-center justify-between text-xs text-slate-400 mt-3 tabular-nums">
                    <span>{t.registeredTeamIds.length} / {t.maxTeams} فريق</span>
                    <span>{formatArabicDateTime(t.startsAt)}</span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* تفاصيل البطولة المختارة */}
          {selected && (
            <div className="lg:col-span-8 space-y-6">
              <div className="bg-[#0F1629] border border-slate-800 rounded-2xl p-6 space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="text-xs text-amber-400 font-semibold">
                      {TOURNAMENT_STATUS_LABELS[selected.status]} · الجائزة: {selected.prizeTitle || 'كأس البطولة'}
                    </div>
                    <h2 className="text-2xl font-extrabold font-display text-white">{selected.title}</h2>
                    <p className="text-sm text-slate-400">{selected.description}</p>
                  </div>

                  {selected.status === 'registration' && (
                    team && selected.registeredTeamIds.includes(team.id) ? (
                      <div className="px-4 py-2 rounded-lg bg-emerald-950/40 border border-emerald-500/40 text-emerald-300 text-xs font-bold flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4" />
                        <span>فريقك مسجل</span>
                      </div>
                    ) : (
                      <button
                        disabled={busyId === selected.id}
                        onClick={() => handleRegister(selected)}
                        className="px-5 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-sm font-bold whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        {busyId === selected.id ? 'جاري التسجيل...' : 'تسجيل الفريق في البطولة'}
                      </button>
                    )
                  )}
                </div>

                {selected.status === 'finished' && selected.winnerTeamName && (
                  <div className="p-4 rounded-xl bg-amber-950/30 border border-amber-500/40 flex items-center gap-4">
                    <Trophy className="w-8 h-8 text-amber-400 shrink-0" />
                    <div>
                      <div className="text-xs text-amber-300">بطل البطولة المتوّج</div>
                      <div className="text-lg font-extrabold font-display text-white">{selected.winnerTeamName}</div>
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap gap-4 text-xs text-slate-400 border-t border-slate-800 pt-4 tabular-nums">
                  <span className="flex items-center gap-1.5">
                    <Users className="w-4 h-4" />
                    <span>الفرق المسجلة: {selected.registeredTeamIds.length} من {selected.maxTeams}</span>
                  </span>
                  <span className="flex items-center gap-1.5">
                    <Calendar className="w-4 h-4" />
                    <span>موعد الانطلاق: {formatArabicDateTime(selected.startsAt)}</span>
                  </span>
                </div>
              </div>

              {/* المجموعات */}
              {selected.groups.length > 0 && (
                <div className="space-y-4">
                  <h3 className="text-lg font-bold font-display text-white">ترتيب المجموعات</h3>
                  <div className="grid sm:grid-cols-2 gap-4">
                    {selected.groups.map((grp) => (
                      <div key={grp.name} className="bg-[#0F1629] border border-slate-800 rounded-xl overflow-hidden">
                        <div className="px-4 py-3 bg-[#161F38] border-b border-slate-800 text-sm font-bold text-white">
                          {grp.name}
                        </div>
                        <table className="w-full text-xs">
                          <thead className="text-slate-400 border-b border-slate-800">
                            <tr>
                              <th className="text-right py-2.5 px-4">الفريق</th>
                              <th className="text-center py-2.5 px-2">لعب</th>
                              <th className="text-center py-2.5 px-2">فاز</th>
                              <th className="text-left py-2.5 px-4">نقاط</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-800/70 tabular-nums">
                            {grp.teams.map((gt) => (
                              <tr key={gt.teamId}>
                                <td className="py-2.5 px-4 font-semibold text-white">{gt.teamName}</td>
                                <td className="py-2.5 px-2 text-center text-slate-300">{gt.played}</td>
                                <td className="py-2.5 px-2 text-center text-slate-300">{gt.won}</td>
                                <td className="py-2.5 px-4 text-left font-bold text-sky-400">{gt.points}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* مرحلة خروج المغلوب: نصف النهائي والنهائي */}
              {knockoutMatches.length > 0 && (
                <div className="space-y-4">
                  <h3 className="text-lg font-bold font-display text-white flex items-center gap-2">
                    <Award className="w-5 h-5 text-amber-400" />
                    <span>مواجهات خروج المغلوب (نصف النهائي والنهائي)</span>
                  </h3>
                  <div className="grid sm:grid-cols-2 gap-4">
                    {knockoutMatches.map((m) => (
                      <div key={m.id} className="bg-[#0F1629] border border-slate-800 rounded-xl p-4 space-y-3">
                        <div className="flex items-center justify-between text-xs text-slate-400">
                          <span className="text-violet-300 font-semibold">{m.stageLabel}</span>
                          <span>{m.status === 'completed' ? 'مكتملة' : m.status === 'live' ? 'مباشرة' : 'مجدولة'}</span>
                        </div>
                        <div className="space-y-2 tabular-nums">
                          <div className={`flex items-center justify-between p-2.5 rounded-lg bg-[#070B18] border ${m.winnerId === m.teamAId && m.winnerId ? 'border-amber-500/60' : 'border-slate-800'}`}>
                            <span className="text-sm font-bold text-white">{m.teamAName || 'متأهل ١'}</span>
                            <span className="text-sm font-extrabold text-sky-400">{m.scoreA}</span>
                          </div>
                          <div className={`flex items-center justify-between p-2.5 rounded-lg bg-[#070B18] border ${m.winnerId === m.teamBId && m.winnerId ? 'border-amber-500/60' : 'border-slate-800'}`}>
                            <span className="text-sm font-bold text-white">{m.teamBName || 'متأهل ٢'}</span>
                            <span className="text-sm font-extrabold text-sky-400">{m.scoreB}</span>
                          </div>
                        </div>
                        <div className="text-[11px] text-slate-500">الموعد: {formatArabicDateTime(m.scheduledAt)}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* جدول مباريات المجموعات */}
              {groupMatches.length > 0 && (
                <div className="space-y-3">
                  <h3 className="text-lg font-bold font-display text-white">جدول مباريات المجموعات</h3>
                  <div className="bg-[#0F1629] border border-slate-800 rounded-xl divide-y divide-slate-800">
                    {groupMatches.map((m) => (
                      <div key={m.id} className="p-4 flex flex-wrap items-center justify-between gap-3 text-sm tabular-nums">
                        <div className="text-xs text-slate-400">{m.groupName || m.stageLabel}</div>
                        <div className="font-bold text-white flex items-center gap-3">
                          <span>{m.teamAName}</span>
                          <span className="px-2.5 py-0.5 rounded bg-[#070B18] border border-slate-800 text-sky-400 text-xs">
                            {m.scoreA} - {m.scoreB}
                          </span>
                          <span>{m.teamBName}</span>
                        </div>
                        <div className="text-xs text-slate-400">{formatArabicDateTime(m.scheduledAt)}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
