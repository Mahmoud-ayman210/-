import { useState, useRef, useEffect } from 'react';
import { Bell, ChevronDown, LogOut, Menu, ShieldCheck, Trophy, User, Users, History, LayoutDashboard, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { PageId } from '../types/arena';
import { NOTIFICATION_TYPE_LABELS } from '../data/catalog';

interface NavbarProps {
  currentPage: PageId;
  onNavigate: (page: PageId) => void;
}

const NAV_ITEMS: { id: PageId; label: string }[] = [
  { id: 'home', label: 'الرئيسية' },
  { id: 'competitions', label: 'المسابقات' },
  { id: 'teams', label: 'الفرق' },
  { id: 'tournaments', label: 'البطولات' },
  { id: 'leaderboard', label: 'الترتيب' },
];

export function Navbar({ currentPage, onNavigate }: NavbarProps) {
  const { firebaseUser, profile, isAdmin, notifications, unreadCount, markNotificationRead, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const handleNav = (page: PageId) => {
    onNavigate(page);
    setMenuOpen(false);
    setNotifOpen(false);
    setMobileOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 bg-[#070B18]/90 backdrop-blur-md border-b border-slate-800/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
        {/* المنطقة 1: اسم المنصة (سطر واحد دون حشو) */}
        <button
          onClick={() => handleNav('home')}
          className="text-xl font-extrabold font-display tracking-tight text-white hover:text-violet-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          ساحة التحدي
        </button>

        {/* المنطقة 2: 5 روابط رئيسية نظيفة على سطر واحد */}
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-300">
          {NAV_ITEMS.map((item) => {
            const active = currentPage === item.id;
            return (
              <button
                key={item.id}
                onClick={() => handleNav(item.id)}
                className={`py-1.5 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'border-violet-500 text-white font-semibold'
                    : 'border-transparent hover:text-white hover:border-slate-700'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* المنطقة 3: إجراء رئيسي واحد */}
        <div className="flex items-center gap-3 shrink-0" ref={menuRef}>
          {!firebaseUser ? (
            <button
              onClick={() => handleNav('auth')}
              className="px-4 py-2 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              دخول المنصة
            </button>
          ) : (
            <div className="relative flex items-center gap-2">
              {/* جرس الإشعارات الحقيقي */}
              <button
                onClick={() => {
                  setNotifOpen((prev) => !prev);
                  setMenuOpen(false);
                }}
                aria-label="الإشعارات"
                className="relative p-2 rounded-lg bg-[#0F1629] border border-slate-800 hover:border-slate-700 text-slate-300 hover:text-white transition-colors cursor-pointer"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -left-1 min-w-[18px] h-[18px] px-1 rounded-full bg-violet-600 text-[11px] font-bold text-white flex items-center justify-center tabular-nums">
                    {unreadCount}
                  </span>
                )}
              </button>

              {/* زر قائمة الحساب */}
              <button
                onClick={() => {
                  setMenuOpen((prev) => !prev);
                  setNotifOpen(false);
                }}
                className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#0F1629] border border-slate-800 hover:border-violet-500/60 text-sm font-medium text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span className="max-w-[110px] truncate">{profile?.displayName || 'حسابي'}</span>
                <ChevronDown className="w-4 h-4 text-slate-400" />
              </button>

              {/* قائمة الإشعارات */}
              {notifOpen && (
                <div className="absolute left-0 top-12 w-80 sm:w-96 bg-[#0F1629] border border-slate-800 rounded-xl shadow-2xl overflow-hidden z-50">
                  <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between">
                    <span className="text-sm font-bold font-display text-white">الإشعارات</span>
                    <span className="text-xs text-slate-400 tabular-nums">{unreadCount} غير مقروء</span>
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-slate-800/70">
                    {notifications.length === 0 ? (
                      <div className="p-6 text-center text-sm text-slate-400">
                        لا توجد إشعارات جديدة في الوقت الحالي.
                      </div>
                    ) : (
                      notifications.map((n) => (
                        <button
                          key={n.id}
                          onClick={async () => {
                            await markNotificationRead(n);
                            if (n.linkTab) handleNav(n.linkTab as PageId);
                          }}
                          className={`w-full text-right p-4 hover:bg-slate-800/50 transition-colors cursor-pointer ${
                            n.isRead ? 'opacity-70' : 'bg-violet-950/20'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 text-xs text-violet-300 mb-1">
                            <span>{NOTIFICATION_TYPE_LABELS[n.type] || 'تنبيه'}</span>
                            {!n.isRead && <span className="text-[11px] text-sky-400 font-semibold">جديد</span>}
                          </div>
                          <p className="text-sm font-semibold text-white mb-0.5">{n.title}</p>
                          <p className="text-xs text-slate-400 leading-relaxed">{n.message}</p>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}

              {/* القائمة المنسدلة للحساب */}
              {menuOpen && (
                <div className="absolute left-0 top-12 w-60 bg-[#0F1629] border border-slate-800 rounded-xl shadow-2xl overflow-hidden z-50 py-1.5">
                  <button
                    onClick={() => handleNav('dashboard')}
                    className="w-full px-4 py-2.5 text-right text-sm text-slate-200 hover:bg-slate-800/70 flex items-center gap-2.5 cursor-pointer"
                  >
                    <LayoutDashboard className="w-4 h-4 text-violet-400" />
                    <span>لوحة تحكم اللاعب</span>
                  </button>
                  <button
                    onClick={() => handleNav('live')}
                    className="w-full px-4 py-2.5 text-right text-sm text-slate-200 hover:bg-slate-800/70 flex items-center gap-2.5 cursor-pointer"
                  >
                    <Trophy className="w-4 h-4 text-sky-400" />
                    <span>ساحة اللعب المباشر</span>
                  </button>
                  <button
                    onClick={() => handleNav('teams')}
                    className="w-full px-4 py-2.5 text-right text-sm text-slate-200 hover:bg-slate-800/70 flex items-center gap-2.5 cursor-pointer"
                  >
                    <Users className="w-4 h-4 text-amber-400" />
                    <span>فريقي</span>
                  </button>
                  <button
                    onClick={() => handleNav('profile')}
                    className="w-full px-4 py-2.5 text-right text-sm text-slate-200 hover:bg-slate-800/70 flex items-center gap-2.5 cursor-pointer"
                  >
                    <User className="w-4 h-4 text-slate-400" />
                    <span>الملف الشخصي</span>
                  </button>
                  <button
                    onClick={() => handleNav('history')}
                    className="w-full px-4 py-2.5 text-right text-sm text-slate-200 hover:bg-slate-800/70 flex items-center gap-2.5 cursor-pointer"
                  >
                    <History className="w-4 h-4 text-slate-400" />
                    <span>سجل المسابقات والنتائج</span>
                  </button>
                  {isAdmin && (
                    <button
                      onClick={() => handleNav('admin')}
                      className="w-full px-4 py-2.5 text-right text-sm text-amber-300 hover:bg-amber-950/30 flex items-center gap-2.5 border-t border-slate-800 mt-1 pt-2.5 cursor-pointer"
                    >
                      <ShieldCheck className="w-4 h-4" />
                      <span>لوحة تحكم الإدارة</span>
                    </button>
                  )}
                  <button
                    onClick={async () => {
                      setMenuOpen(false);
                      await logout();
                      onNavigate('home');
                    }}
                    className="w-full px-4 py-2.5 text-right text-sm text-rose-400 hover:bg-rose-950/30 flex items-center gap-2.5 border-t border-slate-800 mt-1 pt-2.5 cursor-pointer"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>تسجيل الخروج</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* زر القائمة للهاتف */}
          <button
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label="القائمة"
            className="md:hidden p-2 rounded-lg bg-[#0F1629] border border-slate-800 text-slate-300 hover:text-white cursor-pointer"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* قائمة الهاتف */}
      {mobileOpen && (
        <div className="md:hidden border-t border-slate-800 bg-[#0B1120] px-4 py-3 space-y-1">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.id}
              onClick={() => handleNav(item.id)}
              className={`w-full text-right px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                currentPage === item.id
                  ? 'bg-violet-600/20 text-white font-semibold'
                  : 'text-slate-300 hover:bg-slate-800/60'
              }`}
            >
              {item.label}
            </button>
          ))}
          {firebaseUser && (
            <>
              <button
                onClick={() => handleNav('live')}
                className="w-full text-right px-3 py-2.5 rounded-lg text-sm font-medium text-sky-300 hover:bg-slate-800/60 cursor-pointer"
              >
                ساحة اللعب المباشر
              </button>
              <button
                onClick={() => handleNav('dashboard')}
                className="w-full text-right px-3 py-2.5 rounded-lg text-sm font-medium text-slate-300 hover:bg-slate-800/60 cursor-pointer"
              >
                لوحة تحكم اللاعب
              </button>
              <button
                onClick={() => handleNav('history')}
                className="w-full text-right px-3 py-2.5 rounded-lg text-sm font-medium text-slate-300 hover:bg-slate-800/60 cursor-pointer"
              >
                سجل النتائج
              </button>
              {isAdmin && (
                <button
                  onClick={() => handleNav('admin')}
                  className="w-full text-right px-3 py-2.5 rounded-lg text-sm font-medium text-amber-300 hover:bg-slate-800/60 cursor-pointer"
                >
                  لوحة تحكم الإدارة
                </button>
              )}
            </>
          )}
        </div>
      )}
    </header>
  );
}
