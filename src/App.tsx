import { useEffect, useState } from 'react';
import { ShieldAlert, X } from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Navbar } from './components/Navbar';
import { HomePage } from './pages/HomePage';
import { AuthPage } from './pages/AuthPage';
import { DashboardPage } from './pages/DashboardPage';
import { TeamsPage } from './pages/TeamsPage';
import { CompetitionsPage } from './pages/CompetitionsPage';
import { LiveArenaPage } from './pages/LiveArenaPage';
import { TournamentsPage } from './pages/TournamentsPage';
import { LeaderboardPage } from './pages/LeaderboardPage';
import { ProfilePage } from './pages/ProfilePage';
import { HistoryPage } from './pages/HistoryPage';
import { AdminPage } from './pages/AdminPage';
import { Competition, PageId } from './types/arena';

function AppShell() {
  const { authReady, firebaseUser, bannedMessage, toast, clearToast, logout } = useAuth();
  const [currentPage, setCurrentPage] = useState<PageId>('home');
  const [activeCompetition, setActiveCompetition] = useState<Competition | null>(null);
  const [inviteCodeFromUrl, setInviteCodeFromUrl] = useState<string>('');

  // التقاط كود دعوة الفريق من الرابط إن وجد (?teamCode=...)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get('teamCode');
    if (code) {
      setInviteCodeFromUrl(code.toUpperCase());
      setCurrentPage('teams');
    }
  }, []);

  const handleNavigate = (page: PageId) => {
    if (page !== 'live') {
      setActiveCompetition(null);
    }
    setCurrentPage(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleEnterLiveCompetition = (comp: Competition) => {
    setActiveCompetition(comp);
    setCurrentPage('live');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#070B18] flex items-center justify-center p-6">
        <div className="text-center space-y-3">
          <div className="w-10 h-10 border-2 border-violet-500 border-t-transparent rounded-full animate-spin mx-auto" />
          <div className="text-sm font-semibold text-slate-300">جاري تجهيز ساحة التحدي...</div>
        </div>
      </div>
    );
  }

  if (bannedMessage) {
    return (
      <div className="min-h-screen bg-[#070B18] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-[#0F1629] border border-rose-500/40 rounded-2xl p-8 text-center space-y-5">
          <ShieldAlert className="w-12 h-12 text-rose-400 mx-auto" />
          <h1 className="text-xl font-bold font-display text-white">حساب موقوف</h1>
          <p className="text-sm text-slate-300 leading-relaxed">{bannedMessage}</p>
          <button
            onClick={logout}
            className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-sm font-bold cursor-pointer"
          >
            تسجيل الخروج
          </button>
        </div>
      </div>
    );
  }

  const protectedPages: PageId[] = ['dashboard', 'profile', 'admin'];
  const effectivePage: PageId =
    protectedPages.includes(currentPage) && !firebaseUser ? 'auth' : currentPage;

  return (
    <div className="min-h-screen flex flex-col bg-[#070B18] text-slate-100">
      <Navbar currentPage={effectivePage} onNavigate={handleNavigate} />

      <main className="flex-1">
        {effectivePage === 'home' && (
          <HomePage onNavigate={handleNavigate} onEnterLiveCompetition={handleEnterLiveCompetition} />
        )}
        {effectivePage === 'auth' && <AuthPage onNavigate={handleNavigate} />}
        {effectivePage === 'dashboard' && (
          <DashboardPage onNavigate={handleNavigate} onEnterLiveCompetition={handleEnterLiveCompetition} />
        )}
        {effectivePage === 'teams' && (
          <TeamsPage onNavigate={handleNavigate} initialInviteCode={inviteCodeFromUrl} />
        )}
        {effectivePage === 'competitions' && (
          <CompetitionsPage onNavigate={handleNavigate} onEnterLiveCompetition={handleEnterLiveCompetition} />
        )}
        {effectivePage === 'live' && (
          <LiveArenaPage competition={activeCompetition} onNavigate={handleNavigate} />
        )}
        {effectivePage === 'tournaments' && <TournamentsPage onNavigate={handleNavigate} />}
        {effectivePage === 'leaderboard' && <LeaderboardPage />}
        {effectivePage === 'profile' && <ProfilePage />}
        {effectivePage === 'history' && <HistoryPage />}
        {effectivePage === 'admin' && (
          <AdminPage onNavigate={handleNavigate} onEnterLiveCompetition={handleEnterLiveCompetition} />
        )}
      </main>

      <footer className="border-t border-slate-800/80 bg-[#070B18] py-6">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-400">
          <div className="font-bold text-slate-200">ساحة التحدي · منصة المسابقات الجماعية</div>
          <div className="flex flex-wrap items-center gap-5">
            <button onClick={() => handleNavigate('competitions')} className="hover:text-white cursor-pointer">
              المسابقات
            </button>
            <button onClick={() => handleNavigate('tournaments')} className="hover:text-white cursor-pointer">
              البطولات
            </button>
            <button onClick={() => handleNavigate('leaderboard')} className="hover:text-white cursor-pointer">
              جدول الترتيب
            </button>
            <button onClick={() => handleNavigate('history')} className="hover:text-white cursor-pointer">
              سجل النتائج
            </button>
          </div>
        </div>
      </footer>

      {/* تنبيهات Toast الفورية بالعربية */}
      {toast && (
        <div className="fixed bottom-5 left-5 z-50 max-w-sm w-[calc(100%-2.5rem)] sm:w-auto">
          <div
            className={`px-4 py-3 rounded-xl border shadow-2xl flex items-center justify-between gap-3 text-xs sm:text-sm font-semibold ${
              toast.variant === 'error'
                ? 'bg-rose-950/95 border-rose-500/50 text-rose-100'
                : toast.variant === 'success'
                ? 'bg-emerald-950/95 border-emerald-500/50 text-emerald-100'
                : 'bg-[#0F1629]/95 border-violet-500/50 text-slate-100'
            }`}
          >
            <span>{toast.message}</span>
            <button onClick={clearToast} aria-label="إغلاق التنبيه" className="text-slate-300 hover:text-white cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <AppShell />
      </AuthProvider>
    </ErrorBoundary>
  );
}
