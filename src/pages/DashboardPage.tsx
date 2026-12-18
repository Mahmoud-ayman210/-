import { useEffect, useState } from 'react';
import { collection, query, where, limit, getDocs } from 'firebase/firestore';
import { Play, Users, Trophy, Bell, Award, ArrowLeft, ShieldAlert } from 'lucide-react';
import { db } from '../firebase';
import { useAuth } from '../context/AuthContext';
import { Competition, PageId } from '../types/arena';
import { CATEGORY_LABELS, NOTIFICATION_TYPE_LABELS, formatArabicDateTime } from '../data/catalog';

interface DashboardPageProps {
  onNavigate: (page: PageId) => void;
  onEnterLiveCompetition: (competition: Competition) => void;
}

export function DashboardPage({ onNavigate, onEnterLiveCompetition }: DashboardPageProps) {
  const { profile, team, teamMembers, notifications, isGuest, markNotificationRead } = useAuth();
  const [myCompetitions, setMyCompetitions] = useState<Competition[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const snap = await getDocs(
          query(
            collection(db, 'competitions'),
            where('status', 'in', ['upcoming', 'live']),
            limit(10)
          )
        );
        if (!active) return;
        setMyCompetitions(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Competition, 'id'>) })));
      } catch {
        // تجاهل
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  if (!profile) {
    return null;
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      {/* ترويسة لوحة اللاعب */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-6">
        <div className="flex items-center gap-4">
          <img
            src={profile.avatarUrl}
            alt={profile.displayName}
            referrerPolicy="no-referrer"
            className="w-16 h-16 rounded-xl object-cover border border-slate-700 bg-[#0F1629]"
          />
          <div>
            <h1 className="text-2xl font-extrabold font-display text-white">أهلاً بك، {profile.displayName}</h1>
            <p className="text-xs text-slate-400 mt-1">
              @{profile.username} · {profile.role === 'admin' ? 'مشرف المنصة' : isGuest ? 'حساب ضيف بصلاحيات محدودة' : 'لاعب مسجل'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={() => onNavigate('live')}
            className="px-5 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-sm font-bold flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Play className="w-4 h-4" />
            <span>دخول اللعب المباشر</span>
          </button>
          <button
            onClick={() => onNavigate('teams')}
            className="px-4 py-2.5 rounded-xl bg-[#0F1629] hover:bg-slate-800 border border-slate-700 text-slate-200 text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer"
          >
            إدارة الفريق
          </button>
        </div>
      </div>

      {isGuest && (
        <div className="p-4 rounded-xl bg-amber-950/30 border border-amber-500/40 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <ShieldAlert className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
            <div className="text-sm text-amber-100">
              أنت تتصفح حالياً كضيف. يمكنك مشاهدة المسابقات والترتيب، وللمشاركة في الفرق الرسمية والبطولات يرجى إنشاء حساب كامل.
            </div>
          </div>
          <button
            onClick={() => onNavigate('auth')}
            className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
          >
            تسجيل حساب كامل
          </button>
        </div>
      )}

      {/* بطاقات الإحصائيات الفردية */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#0F1629] border border-slate-800 rounded-xl p-5">
          <div className="text-xs text-slate-400">إجمالي النقاط</div>
          <div className="text-2xl font-extrabold font-display text-white mt-1 tabular-nums">{profile.totalPoints}</div>
        </div>
        <div className="bg-[#0F1629] border border-slate-800 rounded-xl p-5">
          <div className="text-xs text-slate-400">المسابقات الملعوبة</div>
          <div className="text-2xl font-extrabold font-display text-sky-400 mt-1 tabular-nums">{profile.gamesPlayed}</div>
        </div>
        <div className="bg-[#0F1629] border border-slate-800 rounded-xl p-5">
          <div className="text-xs text-slate-400">الانتصارات</div>
          <div className="text-2xl font-extrabold font-display text-amber-400 mt-1 tabular-nums">{profile.wins}</div>
        </div>
        <div className="bg-[#0F1629] border border-slate-800 rounded-xl p-5">
          <div className="text-xs text-slate-400">الإجابات الصحيحة</div>
          <div className="text-2xl font-extrabold font-display text-violet-400 mt-1 tabular-nums">{profile.correctAnswers}</div>
        </div>
      </div>

      {/* الفريق + المسابقات المتاحة + الإشعارات */}
      <div className="grid lg:grid-cols-12 gap-6">
        {/* حالة الفريق */}
        <div className="lg:col-span-5 bg-[#0F1629] border border-slate-800 rounded-xl p-6 space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold font-display text-white flex items-center gap-2">
              <Users className="w-5 h-5 text-violet-400" />
              <span>حالة الفريق</span>
            </h2>
            <button
              onClick={() => onNavigate('teams')}
              className="text-xs font-semibold text-sky-400 hover:text-sky-300 cursor-pointer"
            >
              تفاصيل الفريق
            </button>
          </div>

          {!team ? (
            <div className="py-6 text-center space-y-4">
              <p className="text-sm text-slate-400">لست منضماً إلى أي فريق حتى الآن. أنشئ فريقاً أو ادخل بكود الدعوة.</p>
              <button
                onClick={() => onNavigate('teams')}
                className="px-4 py-2 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold cursor-pointer"
              >
                تكوين فريق الآن
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center gap-3.5">
                <img
                  src={team.avatarUrl}
                  alt={team.name}
                  referrerPolicy="no-referrer"
                  className="w-12 h-12 rounded-xl object-cover border border-slate-700"
                />
                <div className="min-w-0 flex-1">
                  <div className="text-base font-bold text-white truncate">{team.name}</div>
                  <div className="text-xs text-slate-400 tabular-nums">
                    {team.memberCount} / 3 لاعبين · كود الدعوة: <span className="text-sky-400 font-bold">{team.inviteCode}</span>
                  </div>
                </div>
              </div>

              <div className="text-xs px-3 py-2 rounded-lg bg-[#070B18] border border-slate-800 flex items-center justify-between">
                <span className="text-slate-300">أهلية المسابقات الرسمية:</span>
                <span className={team.isComplete ? 'text-emerald-400 font-bold' : 'text-amber-400 font-bold'}>
                  {team.isComplete ? 'مكتمل وجاهز للمشاركة' : `ينقصه ${3 - team.memberCount} لاعب`}
                </span>
              </div>

              <div className="space-y-2 pt-2 border-t border-slate-800">
                {teamMembers.map((m) => (
                  <div key={m.uid} className="flex items-center justify-between text-sm py-1.5">
                    <div className="flex items-center gap-2.5">
                      <span className="text-white font-medium">{m.displayName}</span>
                      <span className="text-xs text-slate-500">
                        {m.role === 'captain' ? 'قائد' : 'عضو'}
                      </span>
                    </div>
                    <span className={`text-xs font-medium ${m.isOnline ? 'text-emerald-400' : 'text-slate-500'}`}>
                      {m.isOnline ? 'متصل الآن' : 'غير متصل'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* المسابقات النشطة والقادمة */}
        <div className="lg:col-span-7 bg-[#0F1629] border border-slate-800 rounded-xl p-6 space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold font-display text-white flex items-center gap-2">
              <Trophy className="w-5 h-5 text-amber-400" />
              <span>أقرب المسابقات</span>
            </h2>
            <button
              onClick={() => onNavigate('competitions')}
              className="text-xs font-semibold text-violet-400 hover:text-violet-300 flex items-center gap-1 cursor-pointer"
            >
              <span>الكل</span>
              <ArrowLeft className="w-3.5 h-3.5" />
            </button>
          </div>

          {loading ? (
            <div className="space-y-3">
              <div className="h-16 rounded-lg bg-[#070B18] animate-pulse" />
              <div className="h-16 rounded-lg bg-[#070B18] animate-pulse" />
            </div>
          ) : myCompetitions.length === 0 ? (
            <div className="py-8 text-center space-y-3">
              <Award className="w-8 h-8 text-slate-600 mx-auto" />
              <p className="text-sm text-slate-400">لا توجد مسابقات مجدولة حالياً، يمكنك خوض مواجهة مباشرة فورية.</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-800">
              {myCompetitions.slice(0, 4).map((comp) => (
                <div key={comp.id} className="py-3.5 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-bold text-white">{comp.title}</div>
                    <div className="text-xs text-slate-400 mt-0.5">
                      {CATEGORY_LABELS[comp.category]} · {formatArabicDateTime(comp.scheduledAt)}
                    </div>
                  </div>
                  <button
                    onClick={() => (comp.status === 'live' ? onEnterLiveCompetition(comp) : onNavigate('competitions'))}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer ${
                      comp.status === 'live'
                        ? 'bg-sky-600 hover:bg-sky-500 text-white'
                        : 'bg-[#161F38] hover:bg-violet-600 text-slate-200'
                    }`}
                  >
                    {comp.status === 'live' ? 'دخول مباشر' : 'التسجيل'}
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* آخر الإشعارات */}
          <div className="pt-4 border-t border-slate-800 space-y-3">
            <div className="text-sm font-bold text-white flex items-center gap-2">
              <Bell className="w-4 h-4 text-sky-400" />
              <span>آخر التنبيهات</span>
            </div>
            {notifications.length === 0 ? (
              <p className="text-xs text-slate-500">لا توجد تنبيهات مسجلة.</p>
            ) : (
              <div className="space-y-2">
                {notifications.slice(0, 3).map((n) => (
                  <button
                    key={n.id}
                    onClick={() => markNotificationRead(n)}
                    className="w-full text-right p-3 rounded-lg bg-[#070B18] border border-slate-800/80 hover:border-slate-700 transition-colors cursor-pointer"
                  >
                    <div className="flex items-center justify-between text-xs text-violet-400 mb-0.5">
                      <span>{NOTIFICATION_TYPE_LABELS[n.type] || 'إشعار'}</span>
                      {!n.isRead && <span className="text-sky-400 font-semibold">جديد</span>}
                    </div>
                    <div className="text-xs font-semibold text-white">{n.title}</div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
