import { useEffect, useState } from 'react';
import { collection, getDocs, limit, query, where } from 'firebase/firestore';
import { History, Trophy } from 'lucide-react';
import { db } from '../firebase';
import { CompetitionCategory, MatchResult } from '../types/arena';
import { CATEGORY_LABELS, formatArabicDateTime } from '../data/catalog';

export function HistoryPage() {
  const [results, setResults] = useState<MatchResult[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const [fsSnap, liveRes] = await Promise.all([
          getDocs(
            query(
              collection(db, 'results'),
              where('category', 'in', [
                'general',
                'football',
                'sports',
                'movies',
                'history',
                'science',
                'puzzles',
                'religion',
                'mixed',
              ]),
              limit(30)
            )
          ).catch(() => null),
          fetch('/api/live/history')
            .then((r) => (r.ok ? r.json() : { history: [] }))
            .catch(() => ({ history: [] })),
        ]);

        if (!active) return;

        const fsList: MatchResult[] = fsSnap
          ? fsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<MatchResult, 'id'>) }))
          : [];
        const liveList: MatchResult[] = Array.isArray(liveRes.history) ? liveRes.history : [];

        // دمج النتائج دون تكرار لنفس المسابقة والتوقيت
        const seen = new Set(fsList.map((r) => `${r.competitionId}_${r.winnerTeamId}`));
        const combined = [...fsList];
        for (const lr of liveList) {
          if (!seen.has(`${lr.competitionId}_${lr.winnerTeamId}`)) {
            combined.push(lr);
          }
        }
        setResults(combined);
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      <div className="border-b border-slate-800 pb-5">
        <h1 className="text-2xl sm:text-3xl font-extrabold font-display text-white">سجل المسابقات والنتائج</h1>
        <p className="text-sm text-slate-400 mt-1">
          أرشيف النتائج النهائية للمسابقات المكتملة وترتيب الفرق المشاركة ومعدل سرعة الإجابة.
        </p>
      </div>

      {loading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-32 rounded-xl bg-[#0F1629] border border-slate-800 animate-pulse" />
          ))}
        </div>
      ) : results.length === 0 ? (
        <div className="bg-[#0F1629] border border-slate-800 rounded-2xl p-12 text-center space-y-3">
          <History className="w-10 h-10 text-slate-600 mx-auto" />
          <h2 className="text-lg font-bold font-display text-white">لا توجد نتائج مسجلة بعد</h2>
          <p className="text-sm text-slate-400">
            ستظهر هنا جميع نتائج المسابقات فور انتهاء أول مواجهة في ساحة اللعب المباشر.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {results.map((res) => (
            <div key={res.id} className="bg-[#0F1629] border border-slate-800 rounded-2xl p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
                <div>
                  <div className="text-xs text-slate-400">
                    {CATEGORY_LABELS[res.category as CompetitionCategory] || res.category} ·{' '}
                    {formatArabicDateTime(res.finishedAt)}
                  </div>
                  <h2 className="text-lg font-bold font-display text-white mt-0.5">{res.competitionTitle}</h2>
                </div>
                <div className="flex items-center gap-2 text-sm font-bold text-amber-400">
                  <Trophy className="w-4 h-4" />
                  <span>الفائز: {res.winnerTeamName || 'غير محدد'}</span>
                </div>
              </div>

              {res.standings && res.standings.length > 0 && (
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 tabular-nums">
                  {res.standings.map((st) => (
                    <div
                      key={`${res.id}_${st.teamId}_${st.rank}`}
                      className="p-3.5 rounded-xl bg-[#070B18] border border-slate-800 flex items-center justify-between gap-3"
                    >
                      <div>
                        <div className="text-xs text-slate-400">المركز #{st.rank}</div>
                        <div className="text-sm font-bold text-white">{st.teamName}</div>
                        <div className="text-[11px] text-slate-500">
                          {st.correctCount} صحيحة · {(st.avgResponseMs / 1000).toFixed(1)} ث متوسط السرعة
                        </div>
                      </div>
                      <div className="text-base font-extrabold text-sky-400">{st.score}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
