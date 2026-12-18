import { useEffect, useState } from 'react';
import { collection, query, where, limit, getDocs } from 'firebase/firestore';
import { ArrowLeft, Trophy, Users, Zap, Clock } from 'lucide-react';
import { db } from '../firebase';
import { useAuth } from '../context/AuthContext';
import { Competition, PageId, Tournament } from '../types/arena';
import { ASSETS, CATEGORY_LABELS, COMPETITION_STATUS_LABELS, QUESTION_CATEGORIES, formatArabicDateTime } from '../data/catalog';

interface HomePageProps {
  onNavigate: (page: PageId) => void;
  onEnterLiveCompetition: (competition: Competition) => void;
}

export function HomePage({ onNavigate, onEnterLiveCompetition }: HomePageProps) {
  const { firebaseUser } = useAuth();
  const [competitions, setCompetitions] = useState<Competition[]>([]);
  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    async function loadPublicData() {
      try {
        const [compSnap, tourSnap] = await Promise.all([
          getDocs(
            query(
              collection(db, 'competitions'),
              where('status', 'in', ['upcoming', 'live', 'finished']),
              limit(8)
            )
          ),
          getDocs(
            query(
              collection(db, 'tournaments'),
              where('status', 'in', ['registration', 'groups', 'knockout', 'finished']),
              limit(4)
            )
          ),
        ]);
        if (!mounted) return;
        setCompetitions(
          compSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Competition, 'id'>) }))
        );
        setTournaments(
          tourSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Tournament, 'id'>) }))
        );
      } catch {
        // عرض الحالة الافتراضية النظيفة إذا لم تُضف مسابقات بعد
      } finally {
        if (mounted) setLoading(false);
      }
    }
    loadPublicData();
    return () => {
      mounted = false;
    };
  }, []);

  const liveCompetitions = competitions.filter((c) => c.status === 'live');
  const upcomingCompetitions = competitions.filter((c) => c.status === 'upcoming');

  return (
    <div className="space-y-16 pb-16">
      {/* القسم الترحيبي الرئيسي (Hero) */}
      <section className="border-b border-slate-800/80 bg-[#070B18]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 lg:py-16">
          <div className="grid lg:grid-cols-12 gap-10 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
              <div className="text-sm font-semibold text-sky-400">
                منصة المسابقات الجماعية المباشرة · نظام الفرق الثلاثية
              </div>
              <h1 className="text-3xl sm:text-5xl font-extrabold font-display text-white leading-[1.2] tracking-tight">
                كوّن فريقك ونافس في أسرع تحديات المعرفة المباشرة
              </h1>
              <p className="text-base sm:text-lg text-slate-300 leading-relaxed max-w-xl">
                «ساحة التحدي» تجمع بين حماس الألعاب التنافسية ودقة المسابقات الثقافية والرياضية. اجمع ٣ لاعبين في فريق واحد، أجب قبل انتهاء المؤقت، وتصدّر جدول البطولات.
              </p>

              <div className="flex flex-wrap items-center gap-4 pt-2">
                <button
                  onClick={() => onNavigate(firebaseUser ? 'live' : 'auth')}
                  className="px-6 py-3.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white font-bold text-sm sm:text-base flex items-center gap-2.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>{firebaseUser ? 'دخول ساحة اللعب المباشر' : 'ابدأ اللعب الآن'}</span>
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <button
                  onClick={() => onNavigate('teams')}
                  className="px-6 py-3.5 rounded-xl bg-[#0F1629] hover:bg-slate-800 border border-slate-700 text-slate-100 font-semibold text-sm sm:text-base transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  إنشاء أو الانضمام لفريق
                </button>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="relative h-full min-h-[280px] sm:min-h-[360px] rounded-2xl overflow-hidden border border-slate-800 bg-[#0F1629]">
                <img
                  src={ASSETS.heroArena}
                  alt="استوديو ساحة التحدي للمسابقات المباشرة"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#070B18] via-transparent to-transparent" />
                <div className="absolute bottom-5 right-5 left-5 flex flex-wrap items-center justify-between gap-4 text-xs sm:text-sm text-slate-200 bg-[#070B18]/85 backdrop-blur-md border border-slate-800 rounded-xl px-4 py-3">
                  <span>توقيت موحّد للجميع</span>
                  <span aria-hidden="true">·</span>
                  <span>نقاط إضافية للسرعة</span>
                  <span aria-hidden="true">·</span>
                  <span>فرق من ٣ لاعبين</span>
                </div>
              </div>
            </div>
          </div>

          {/* شريط الإحصاءات والمزايا أسفل الهيرو */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mt-10 pt-8 border-t border-slate-800/80">
            <div className="bg-[#0F1629] border border-slate-800 rounded-xl p-5">
              <div className="text-2xl font-extrabold font-display text-white tabular-nums">٨ مجالات</div>
              <div className="text-xs text-slate-400 mt-1">أسئلة متنوعة من الرياضة إلى العلوم</div>
            </div>
            <div className="bg-[#0F1629] border border-slate-800 rounded-xl p-5">
              <div className="text-2xl font-extrabold font-display text-sky-400 tabular-nums">٣ لاعبين</div>
              <div className="text-xs text-slate-400 mt-1">التشكيل المعتمد لكل فريق متنافس</div>
            </div>
            <div className="bg-[#0F1629] border border-slate-800 rounded-xl p-5">
              <div className="text-2xl font-extrabold font-display text-violet-400 tabular-nums">بث فوري</div>
              <div className="text-xs text-slate-400 mt-1">عرض الأسئلة واحتساب النقاط لحظياً</div>
            </div>
            <div className="bg-[#0F1629] border border-slate-800 rounded-xl p-5">
              <div className="text-2xl font-extrabold font-display text-amber-400 tabular-nums">بطولات</div>
              <div className="text-xs text-slate-400 mt-1">نظام المجموعات ثم خروج المغلوب</div>
            </div>
          </div>
        </div>
      </section>

      {/* المسابقات الحالية والقادمة */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl sm:text-3xl font-bold font-display text-white">المسابقات الحالية والقادمة</h2>
            <p className="text-sm text-slate-400 mt-1">
              سجّل فريقك المكتمل في المسابقات المجدولة أو ادخل المواجهات المباشرة الجارية الآن.
            </p>
          </div>
          <button
            onClick={() => onNavigate('competitions')}
            className="text-sm font-semibold text-violet-400 hover:text-violet-300 flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>عرض جميع المسابقات</span>
            <ArrowLeft className="w-4 h-4" />
          </button>
        </div>

        {loading ? (
          <div className="grid md:grid-cols-3 gap-5">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-44 rounded-xl bg-[#0F1629] border border-slate-800 animate-pulse" />
            ))}
          </div>
        ) : competitions.length === 0 ? (
          <div className="bg-[#0F1629] border border-slate-800 rounded-xl p-8 flex flex-col sm:flex-row items-center justify-between gap-6">
            <div className="space-y-2 text-center sm:text-right">
              <h3 className="text-lg font-bold font-display text-white">غرفة التحدي السريع جاهزة الآن</h3>
              <p className="text-sm text-slate-400 max-w-xl">
                لا توجد مسابقات مجدولة منشورة بعد، لكن يمكنك دخول ساحة اللعب المباشر فوراً لخوض تحدٍ مباشر مع فريقك أو كتجربة سريعة.
              </p>
            </div>
            <button
              onClick={() => onNavigate(firebaseUser ? 'live' : 'auth')}
              className="px-5 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-sm font-bold whitespace-nowrap shrink-0 cursor-pointer"
            >
              ابدأ مواجهة مباشرة
            </button>
          </div>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-5">
            {[...liveCompetitions, ...upcomingCompetitions, ...competitions.filter((c) => c.status === 'finished')]
              .slice(0, 6)
              .map((comp) => (
                <div
                  key={comp.id}
                  className="bg-[#0F1629] border border-slate-800 hover:border-violet-500/50 rounded-xl p-6 flex flex-col justify-between gap-5 transition-colors"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center gap-2 text-xs text-slate-400">
                      <span className={comp.status === 'live' ? 'text-sky-400 font-bold' : comp.status === 'upcoming' ? 'text-amber-400 font-semibold' : 'text-slate-500'}>
                        {COMPETITION_STATUS_LABELS[comp.status]}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{CATEGORY_LABELS[comp.category] || comp.category}</span>
                    </div>
                    <h3 className="text-lg font-bold font-display text-white leading-snug">{comp.title}</h3>
                    <p className="text-xs text-slate-400 line-clamp-2 leading-relaxed">
                      {comp.description || 'مسابقة جماعية مباشرة بنظام السرعة والدقة.'}
                    </p>
                  </div>

                  <div className="space-y-3 pt-3 border-t border-slate-800/80">
                    <div className="flex items-center justify-between text-xs text-slate-400 tabular-nums">
                      <span className="flex items-center gap-1.5">
                        <Users className="w-3.5 h-3.5" />
                        <span>{comp.registeredTeamIds.length} / {comp.maxTeams} فريق</span>
                      </span>
                      <span className="flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5" />
                        <span>{formatArabicDateTime(comp.scheduledAt)}</span>
                      </span>
                    </div>
                    <button
                      onClick={() => {
                        if (!firebaseUser) {
                          onNavigate('auth');
                        } else if (comp.status === 'live') {
                          onEnterLiveCompetition(comp);
                        } else {
                          onNavigate('competitions');
                        }
                      }}
                      className="w-full py-2.5 px-4 rounded-lg bg-[#161F38] hover:bg-violet-600 text-white text-xs font-bold transition-colors cursor-pointer"
                    >
                      {comp.status === 'live' ? 'دخول البث المباشر' : 'التفاصيل والتسجيل'}
                    </button>
                  </div>
                </div>
              ))}
          </div>
        )}
      </section>

      {/* آلية اللعب المبسطة في 3 خطوات */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
        <div>
          <h2 className="text-2xl font-bold font-display text-white">كيف تبدأ المنافسة؟</h2>
          <p className="text-sm text-slate-400 mt-1">ثلاث خطوات واضحة للانتقال من التسجيل إلى منصة التتويج.</p>
        </div>

        <div className="grid md:grid-cols-3 gap-6">
          <div className="bg-[#0F1629] border border-slate-800 rounded-xl p-6 space-y-3">
            <div className="text-sm font-bold font-display text-violet-400 tabular-nums">٠١. سجّل حسابك</div>
            <h3 className="text-lg font-bold text-white">دخول مرن وسريع</h3>
            <p className="text-sm text-slate-400 leading-relaxed">
              سجّل بحساب Google أو البريد الإلكتروني أو رقم الهاتف لتوثيق إحصائياتك وإنجازاتك.
            </p>
          </div>
          <div className="bg-[#0F1629] border border-slate-800 rounded-xl p-6 space-y-3">
            <div className="text-sm font-bold font-display text-sky-400 tabular-nums">٠٢. كوّن فريقاً ثلاثياً</div>
            <h3 className="text-lg font-bold text-white">اكتمال الفريق شرط اللعب</h3>
            <p className="text-sm text-slate-400 leading-relaxed">
              أنشئ فريقك وشارك كود الدعوة مع صديقين. عند اكتمال ٣ لاعبين يصبح الفريق مؤهلاً للمنافسة.
            </p>
          </div>
          <div className="bg-[#0F1629] border border-slate-800 rounded-xl p-6 space-y-3">
            <div className="text-sm font-bold font-display text-amber-400 tabular-nums">٠٣. أجب قبل الجميع</div>
            <h3 className="text-lg font-bold text-white">نقاط أساسية + مكافأة سرعة</h3>
            <p className="text-sm text-slate-400 leading-relaxed">
              تُعرض الأسئلة لجميع الفرق في اللحظة ذاتها مع مؤقت تنازلي واحتساب فوري على الخادم.
            </p>
          </div>
        </div>
      </section>

      {/* مجالات الأسئلة والبطولات */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 grid lg:grid-cols-12 gap-8 items-center">
        <div className="lg:col-span-7 space-y-5">
          <h2 className="text-2xl font-bold font-display text-white">٨ مجالات معرفية متجددة</h2>
          <p className="text-sm text-slate-400 leading-relaxed">
            تغطي بنك الأسئلة في ساحة التحدي ثمانية محاور رئيسية مع صور توضيحية وتوقيت مخصص لكل سؤال:
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {QUESTION_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                onClick={() => onNavigate('competitions')}
                className="p-3.5 rounded-xl bg-[#0F1629] border border-slate-800 hover:border-violet-500/60 text-right text-sm font-semibold text-slate-200 transition-colors cursor-pointer"
              >
                {cat.label}
              </button>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 bg-[#0F1629] border border-slate-800 rounded-2xl p-6 flex items-center gap-5">
          <img
            src={ASSETS.trophy}
            alt="كأس البطولات"
            referrerPolicy="no-referrer"
            className="w-24 h-24 rounded-xl object-cover shrink-0 border border-slate-700"
          />
          <div className="space-y-2">
            <div className="text-xs font-semibold text-amber-400 flex items-center gap-1.5">
              <Trophy className="w-3.5 h-3.5" />
              <span>بطولات الموسم ({tournaments.length} متاحة)</span>
            </div>
            <h3 className="text-lg font-bold font-display text-white">المجموعات وخروج المغلوب</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              تأهل من دور المجموعات إلى نصف النهائي والنهائي للفوز بلقب البطولة وجوائزها.
            </p>
            <button
              onClick={() => onNavigate('tournaments')}
              className="text-xs font-bold text-sky-400 hover:text-sky-300 flex items-center gap-1 cursor-pointer"
            >
              <Zap className="w-3.5 h-3.5" />
              <span>استعراض البطولات</span>
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
