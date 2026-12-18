import React, { useState } from 'react';
import { ConfirmationResult } from 'firebase/auth';
import { Mail, Phone, UserCheck, ShieldAlert, ArrowLeft } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { PageId } from '../types/arena';
import { ASSETS } from '../data/catalog';

interface AuthPageProps {
  onNavigate: (page: PageId) => void;
}

type AuthTab = 'login' | 'register' | 'phone';

export function AuthPage({ onNavigate }: AuthPageProps) {
  const { signInWithGoogle, signInWithEmail, signUpWithEmail, sendPhoneOtp, confirmPhoneOtp, signInAsGuest } = useAuth();
  const [tab, setTab] = useState<AuthTab>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [phone, setPhone] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [confirmation, setConfirmation] = useState<ConfirmationResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleGoogle = async () => {
    setErrorMsg('');
    setBusy(true);
    try {
      await signInWithGoogle();
      onNavigate('dashboard');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'تعذر تسجيل الدخول عبر Google');
    } finally {
      setBusy(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!email.trim() || !password) {
      setErrorMsg('يرجى إدخال البريد الإلكتروني وكلمة المرور.');
      return;
    }
    setBusy(true);
    try {
      if (tab === 'login') {
        await signInWithEmail(email, password);
      } else {
        if (displayName.trim().length < 2 || username.trim().length < 2) {
          setErrorMsg('يرجى إدخال الاسم الكامل واسم المستخدم (حرفين على الأقل).');
          setBusy(false);
          return;
        }
        await signUpWithEmail(email, password, displayName, username);
      }
      onNavigate('dashboard');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'تعذر إتمام العملية');
    } finally {
      setBusy(false);
    }
  };

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!phone.trim().startsWith('+')) {
      setErrorMsg('يرجى كتابة رقم الهاتف متبوعاً برمز الدولة، مثل: +966501234567');
      return;
    }
    setBusy(true);
    try {
      const conf = await sendPhoneOtp(phone, 'recaptcha-container');
      setConfirmation(conf);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'تعذر إرسال رمز التحقق');
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!confirmation || !otpCode.trim()) {
      setErrorMsg('يرجى إدخال رمز التحقق المرسل لهاتفك.');
      return;
    }
    setBusy(true);
    setErrorMsg('');
    try {
      await confirmPhoneOtp(confirmation, otpCode, displayName || 'متسابق جديد');
      onNavigate('dashboard');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'رمز التحقق غير صحيح');
    } finally {
      setBusy(false);
    }
  };

  const handleGuest = async () => {
    setErrorMsg('');
    setBusy(true);
    try {
      await signInAsGuest();
      onNavigate('dashboard');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'تعذر الدخول كضيف');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 sm:py-14">
      <div className="grid lg:grid-cols-12 gap-8 items-stretch bg-[#0F1629] border border-slate-800 rounded-2xl overflow-hidden">
        {/* القسم البصري التعريفي */}
        <div className="lg:col-span-5 relative min-h-[260px] lg:min-h-[540px] flex flex-col justify-end p-8 overflow-hidden bg-[#0B1120]">
          <img
            src={ASSETS.heroArena}
            alt="منصة ساحة التحدي"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover opacity-55"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#070B18] via-[#070B18]/75 to-transparent" />
          <div className="relative z-10 space-y-3">
            <p className="text-xs font-semibold text-sky-400">بوابة اللاعبين والفرق</p>
            <h1 className="text-2xl sm:text-3xl font-extrabold font-display text-white leading-snug">
              ادخل ساحة التحدي وقُد فريقك نحو القمة
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed">
              أنشئ حسابك خلال ثوانٍ، كوّن فريقاً من ٣ لاعبين، ونافس في المسابقات المباشرة والبطولات الإقصائية.
            </p>
          </div>
        </div>

        {/* نموذج الدخول والتسجيل */}
        <div className="lg:col-span-7 p-6 sm:p-10 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
            <div className="flex items-center gap-1 p-1 bg-[#0B1120] border border-slate-800 rounded-lg">
              <button
                type="button"
                onClick={() => {
                  setTab('login');
                  setErrorMsg('');
                }}
                className={`px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  tab === 'login' ? 'bg-violet-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                تسجيل الدخول
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab('register');
                  setErrorMsg('');
                }}
                className={`px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  tab === 'register' ? 'bg-violet-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                حساب جديد
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab('phone');
                  setErrorMsg('');
                }}
                className={`px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  tab === 'phone' ? 'bg-violet-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                برقم الهاتف
              </button>
            </div>
          </div>

          {errorMsg && (
            <div className="p-3.5 rounded-lg bg-rose-950/50 border border-rose-500/40 text-rose-200 text-sm flex items-start gap-2.5">
              <ShieldAlert className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* الدخول عبر Google */}
          <button
            type="button"
            disabled={busy}
            onClick={handleGoogle}
            className="w-full py-3 px-4 rounded-xl bg-white hover:bg-slate-100 text-slate-900 font-bold text-sm flex items-center justify-center gap-3 transition-colors disabled:opacity-60 cursor-pointer"
          >
            <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
              />
              <path
                fill="#FBBC05"
                d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
              />
            </svg>
            <span>المتابعة باستخدام حساب Google</span>
          </button>

          <div className="relative flex items-center py-1">
            <div className="flex-grow border-t border-slate-800" />
            <span className="px-3 text-xs text-slate-400">أو استخدم الطريقة التالية</span>
            <div className="flex-grow border-t border-slate-800" />
          </div>

          {tab !== 'phone' ? (
            <form onSubmit={handleEmailSubmit} className="space-y-4">
              {tab === 'register' && (
                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">الاسم الظاهر</label>
                    <input
                      type="text"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="مثال: أحمد السالم"
                      className="w-full px-3.5 py-2.5 rounded-lg bg-[#070B18] border border-slate-800 focus:border-violet-500 outline-none text-sm text-white"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">اسم المستخدم</label>
                    <input
                      type="text"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="مثال: البطل_٩٩"
                      className="w-full px-3.5 py-2.5 rounded-lg bg-[#070B18] border border-slate-800 focus:border-violet-500 outline-none text-sm text-white"
                      required
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">البريد الإلكتروني</label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-500 absolute right-3.5 top-3.5" />
                  <input
                    type="email"
                    dir="ltr"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@example.com"
                    className="w-full pr-10 pl-3.5 py-2.5 rounded-lg bg-[#070B18] border border-slate-800 focus:border-violet-500 outline-none text-sm text-white text-left"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">كلمة المرور</label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#070B18] border border-slate-800 focus:border-violet-500 outline-none text-sm text-white"
                  required
                  minLength={6}
                />
              </div>

              <button
                type="submit"
                disabled={busy}
                className="w-full py-3 px-4 rounded-xl bg-violet-600 hover:bg-violet-500 text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-60 cursor-pointer"
              >
                <span>{busy ? 'جاري المعالجة...' : tab === 'login' ? 'دخول بالبريد الإلكتروني' : 'إنشاء حساب جديد'}</span>
                <ArrowLeft className="w-4 h-4" />
              </button>
            </form>
          ) : (
            <div className="space-y-4">
              {!confirmation ? (
                <form onSubmit={handleSendOtp} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">الاسم المقترح (اختياري)</label>
                    <input
                      type="text"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="اسمك في ساحة التحدي"
                      className="w-full px-3.5 py-2.5 rounded-lg bg-[#070B18] border border-slate-800 focus:border-violet-500 outline-none text-sm text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">رقم الهاتف بالصيغة الدولية</label>
                    <div className="relative">
                      <Phone className="w-4 h-4 text-slate-500 absolute right-3.5 top-3.5" />
                      <input
                        type="tel"
                        dir="ltr"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+966501234567"
                        className="w-full pr-10 pl-3.5 py-2.5 rounded-lg bg-[#070B18] border border-slate-800 focus:border-violet-500 outline-none text-sm text-white text-left tabular-nums"
                        required
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full py-3 px-4 rounded-xl bg-violet-600 hover:bg-violet-500 text-white font-bold text-sm transition-colors disabled:opacity-60 cursor-pointer"
                  >
                    {busy ? 'جاري الإرسال...' : 'إرسال رمز التحقق'}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleVerifyOtp} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">رمز التحقق (٦ أرقام)</label>
                    <input
                      type="text"
                      dir="ltr"
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value)}
                      placeholder="123456"
                      className="w-full px-3.5 py-2.5 rounded-lg bg-[#070B18] border border-slate-800 focus:border-violet-500 outline-none text-base text-center tracking-widest text-white tabular-nums"
                      required
                    />
                  </div>
                  <div className="flex gap-3">
                    <button
                      type="submit"
                      disabled={busy}
                      className="flex-1 py-3 px-4 rounded-xl bg-violet-600 hover:bg-violet-500 text-white font-bold text-sm transition-colors cursor-pointer"
                    >
                      {busy ? 'جاري التحقق...' : 'تأكيد الرمز والدخول'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmation(null)}
                      className="px-4 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-sm font-medium cursor-pointer"
                    >
                      تغيير الرقم
                    </button>
                  </div>
                </form>
              )}
              <div id="recaptcha-container" />
            </div>
          )}

          {/* الدخول كضيف */}
          <div className="pt-4 border-t border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="text-xs text-slate-400">
              تريد استكشاف المنصة سريعاً؟ الضيف يمتلك صلاحيات تصفح ومشاهدة محدودة.
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={handleGuest}
              className="px-4 py-2 rounded-lg bg-[#0B1120] border border-slate-700 hover:border-sky-500/60 text-sky-300 text-xs font-semibold flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <UserCheck className="w-4 h-4" />
              <span>الدخول كضيف</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
