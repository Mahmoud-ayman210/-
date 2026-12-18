import React, { useState, useEffect } from 'react';
import { Save, User as UserIcon, Check } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { PLAYER_AVATARS, formatArabicDateTime } from '../data/catalog';

export function ProfilePage() {
  const { profile, privateInfo, isGuest, updateProfileInfo, showToast } = useAuth();
  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (profile) {
      setDisplayName(profile.displayName);
      setUsername(profile.username);
      setAvatarUrl(profile.avatarUrl);
    }
  }, [profile]);

  if (!profile) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateProfileInfo({ displayName, username, avatarUrl });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذر حفظ التعديلات', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      <div className="border-b border-slate-800 pb-5">
        <h1 className="text-2xl sm:text-3xl font-extrabold font-display text-white">الملف الشخصي</h1>
        <p className="text-sm text-slate-400 mt-1">تحديث بيانات هويتك في ساحة التحدي ومراجعة إحصائيات مشاركاتك.</p>
      </div>

      <div className="grid md:grid-cols-12 gap-6">
        {/* بطاقة البيانات الحالية */}
        <div className="md:col-span-5 bg-[#0F1629] border border-slate-800 rounded-xl p-6 space-y-5">
          <div className="flex flex-col items-center text-center space-y-3">
            <img
              src={avatarUrl || profile.avatarUrl}
              alt={profile.displayName}
              referrerPolicy="no-referrer"
              className="w-24 h-24 rounded-2xl object-cover border border-slate-700"
            />
            <div>
              <div className="text-xl font-bold font-display text-white">{profile.displayName}</div>
              <div className="text-xs text-slate-400 mt-0.5">@{profile.username}</div>
            </div>
          </div>

          <div className="border-t border-slate-800 pt-4 space-y-2.5 text-xs">
            <div className="flex justify-between text-slate-300">
              <span className="text-slate-500">نوع الحساب</span>
              <span>{profile.role === 'admin' ? 'مشرف المنصة' : isGuest ? 'ضيف محدود' : 'لاعب معتمد'}</span>
            </div>
            {privateInfo?.email && (
              <div className="flex justify-between text-slate-300">
                <span className="text-slate-500">البريد الإلكتروني</span>
                <span dir="ltr">{privateInfo.email}</span>
              </div>
            )}
            {privateInfo?.phone && (
              <div className="flex justify-between text-slate-300">
                <span className="text-slate-500">رقم الهاتف</span>
                <span dir="ltr">{privateInfo.phone}</span>
              </div>
            )}
            <div className="flex justify-between text-slate-300">
              <span className="text-slate-500">تاريخ الانضمام</span>
              <span>{formatArabicDateTime(profile.createdAt)}</span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-3 border-t border-slate-800">
            <div className="bg-[#070B18] border border-slate-800 rounded-lg p-3 text-center">
              <div className="text-lg font-extrabold text-white tabular-nums">{profile.totalPoints}</div>
              <div className="text-[11px] text-slate-400">النقاط</div>
            </div>
            <div className="bg-[#070B18] border border-slate-800 rounded-lg p-3 text-center">
              <div className="text-lg font-extrabold text-amber-400 tabular-nums">{profile.wins}</div>
              <div className="text-[11px] text-slate-400">الانتصارات</div>
            </div>
            <div className="bg-[#070B18] border border-slate-800 rounded-lg p-3 text-center">
              <div className="text-lg font-extrabold text-sky-400 tabular-nums">{profile.gamesPlayed}</div>
              <div className="text-[11px] text-slate-400">المباريات</div>
            </div>
            <div className="bg-[#070B18] border border-slate-800 rounded-lg p-3 text-center">
              <div className="text-lg font-extrabold text-violet-400 tabular-nums">{profile.correctAnswers}</div>
              <div className="text-[11px] text-slate-400">إجابات صحيحة</div>
            </div>
          </div>
        </div>

        {/* نموذج التعديل */}
        <form onSubmit={handleSave} className="md:col-span-7 bg-[#0F1629] border border-slate-800 rounded-xl p-6 space-y-5">
          <h2 className="text-lg font-bold font-display text-white flex items-center gap-2">
            <UserIcon className="w-5 h-5 text-violet-400" />
            <span>تعديل البيانات الشخصية</span>
          </h2>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">الاسم الظاهر</label>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              maxLength={60}
              required
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#070B18] border border-slate-800 focus:border-violet-500 outline-none text-sm text-white"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">اسم المستخدم</label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              maxLength={40}
              required
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#070B18] border border-slate-800 focus:border-violet-500 outline-none text-sm text-white"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-2">اختر صورة رمزية جاهزة أو أدخل رابطاً</label>
            <div className="grid grid-cols-3 gap-3 mb-3">
              {PLAYER_AVATARS.map((av) => {
                const selected = avatarUrl === av.url;
                return (
                  <button
                    key={av.id}
                    type="button"
                    onClick={() => setAvatarUrl(av.url)}
                    className={`relative rounded-xl overflow-hidden border p-1.5 bg-[#070B18] transition-colors cursor-pointer ${
                      selected ? 'border-violet-500' : 'border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    <img
                      src={av.url}
                      alt={av.label}
                      referrerPolicy="no-referrer"
                      className="w-full aspect-square object-cover rounded-lg"
                    />
                    <div className="text-xs font-medium text-slate-200 mt-1.5 text-center">{av.label}</div>
                    {selected && (
                      <div className="absolute top-2.5 left-2.5 w-5 h-5 rounded-full bg-violet-600 text-white flex items-center justify-center">
                        <Check className="w-3 h-3" />
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
            <input
              type="url"
              dir="ltr"
              value={avatarUrl}
              onChange={(e) => setAvatarUrl(e.target.value)}
              placeholder="https://..."
              className="w-full px-3.5 py-2 rounded-lg bg-[#070B18] border border-slate-800 focus:border-violet-500 outline-none text-xs text-slate-300 text-left"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="px-6 py-2.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-sm font-bold flex items-center gap-2 transition-colors disabled:opacity-60 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'جاري الحفظ...' : 'حفظ التغييرات'}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
