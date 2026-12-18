import { useEffect, useState } from 'react';
import { collection, getDocs, limit, query, where } from 'firebase/firestore';
import { Medal, Search, Trophy, Users } from 'lucide-react';
import { db } from '../firebase';
import { Team, UserPublic } from '../types/arena';

export function LeaderboardPage() {
  const [tab, setTab] = useState<'teams' | 'players'>('teams');
  const [teams, setTeams] = useState<Team[]>([]);
  const [players, setPlayers] = useState<UserPublic[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const [teamsSnap, usersSnap] = await Promise.all([
          getDocs(query(collection(db, 'teams'), where('memberCount', '>=', 1), limit(50))),
          getDocs(query(collection(db, 'users'), where('status', '==', 'active'), limit(50))),
        ]);
        if (!active) return;
        const tList = teamsSnap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Team, 'id'>) }))
          .sort((a, b) => b.totalPoints - a.totalPoints || b.wins - a.wins);
        const uList = usersSnap.docs
          .map((d) => d.data() as UserPublic)
          .filter((u) => !u.isGuest)
          .sort((a, b) => b.totalPoints - a.totalPoints || b.wins - a.wins);
        setTeams(tList);
        setPlayers(uList);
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

  const term = search.trim().toLowerCase();
  const filteredTeams = teams.filter((t) => !term || t.name.toLowerCase().includes(term));
  const filteredPlayers = players.filter(
    (p) =>
      !term ||
      p.displayName.toLowerCase().includes(term) ||
      p.username.toLowerCase().includes(term)
  );

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-800 pb-5">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold font-display text-white">ترتيب الفرق واللاعبين</h1>
          <p className="text-sm text-slate-400 mt-1">التصنيف العام المعتمد بناءً على النقاط الرسمية والانتصارات.</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-[#0F1629] border border-slate-800 rounded-lg">
            <button
              onClick={() => setTab('teams')}
              className={`px-4 py-1.5 rounded-md text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                tab === 'teams' ? 'bg-violet-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>ترتيب الفرق</span>
            </button>
            <button
              onClick={() => setTab('players')}
              className={`px-4 py-1.5 rounded-md text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                tab === 'players' ? 'bg-violet-600 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Trophy className="w-3.5 h-3.5" />
              <span>ترتيب اللاعبين</span>
            </button>
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-slate-500 absolute right-3 top-2.5" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="بحث بالاسم..."
              className="pr-9 pl-3 py-2 rounded-lg bg-[#0F1629] border border-slate-800 focus:border-violet-500 outline-none text-xs text-white w-48"
            />
          </div>
        </div>
      </div>

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-14 rounded-xl bg-[#0F1629] border border-slate-800 animate-pulse" />
          ))}
        </div>
      ) : tab === 'teams' ? (
        filteredTeams.length === 0 ? (
          <div className="bg-[#0F1629] border border-slate-800 rounded-xl p-10 text-center text-sm text-slate-400">
            لا توجد فرق مسجلة مطابقة للبحث.
          </div>
        ) : (
          <div className="bg-[#0F1629] border border-slate-800 rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-[#161F38] border-b border-slate-800 text-xs text-slate-400">
                  <tr>
                    <th className="text-right py-3.5 px-5">المركز</th>
                    <th className="text-right py-3.5 px-5">الفريق</th>
                    <th className="text-center py-3.5 px-4">الأعضاء</th>
                    <th className="text-center py-3.5 px-4">الانتصارات</th>
                    <th className="text-left py-3.5 px-5">مجموع النقاط</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80 tabular-nums">
                  {filteredTeams.map((t, idx) => (
                    <tr key={t.id} className="hover:bg-slate-800/30 transition-colors">
                      <td className="py-3.5 px-5 font-bold">
                        <span className={`inline-flex items-center gap-1.5 ${idx === 0 ? 'text-amber-400' : idx === 1 ? 'text-slate-200' : idx === 2 ? 'text-amber-600' : 'text-slate-400'}`}>
                          {idx < 3 && <Medal className="w-4 h-4" />}
                          <span>#{idx + 1}</span>
                        </span>
                      </td>
                      <td className="py-3.5 px-5">
                        <div className="flex items-center gap-3">
                          <img
                            src={t.avatarUrl}
                            alt={t.name}
                            referrerPolicy="no-referrer"
                            className="w-9 h-9 rounded-lg object-cover border border-slate-700"
                          />
                          <span className="font-bold text-white">{t.name}</span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-center text-slate-300">{t.memberCount} / 3</td>
                      <td className="py-3.5 px-4 text-center text-amber-400 font-semibold">{t.wins}</td>
                      <td className="py-3.5 px-5 text-left font-extrabold text-sky-400">{t.totalPoints}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )
      ) : filteredPlayers.length === 0 ? (
        <div className="bg-[#0F1629] border border-slate-800 rounded-xl p-10 text-center text-sm text-slate-400">
          لا يوجد لاعبون مسجلون مطابقون للبحث.
        </div>
      ) : (
        <div className="bg-[#0F1629] border border-slate-800 rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[#161F38] border-b border-slate-800 text-xs text-slate-400">
                <tr>
                  <th className="text-right py-3.5 px-5">المركز</th>
                  <th className="text-right py-3.5 px-5">اللاعب</th>
                  <th className="text-center py-3.5 px-4">المباريات</th>
                  <th className="text-center py-3.5 px-4">الإجابات الصحيحة</th>
                  <th className="text-left py-3.5 px-5">إجمالي النقاط</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80 tabular-nums">
                {filteredPlayers.map((p, idx) => (
                  <tr key={p.uid} className="hover:bg-slate-800/30 transition-colors">
                    <td className="py-3.5 px-5 font-bold text-slate-300">#{idx + 1}</td>
                    <td className="py-3.5 px-5">
                      <div className="flex items-center gap-3">
                        <img
                          src={p.avatarUrl}
                          alt={p.displayName}
                          referrerPolicy="no-referrer"
                          className="w-9 h-9 rounded-lg object-cover border border-slate-700"
                        />
                        <div>
                          <div className="font-bold text-white">{p.displayName}</div>
                          <div className="text-xs text-slate-500">@{p.username}</div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-center text-slate-300">{p.gamesPlayed}</td>
                    <td className="py-3.5 px-4 text-center text-violet-400 font-semibold">{p.correctAnswers}</td>
                    <td className="py-3.5 px-5 text-left font-extrabold text-sky-400">{p.totalPoints}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
