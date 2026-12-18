import React, { useEffect, useState } from 'react';
import {
  collection,
  doc,
  getDocs,
  limit,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  deleteDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { Copy, Crown, Link2, LogOut, ShieldAlert, UserMinus, UserPlus, Users, Check } from 'lucide-react';
import { db, translateAppError } from '../firebase';
import { useAuth } from '../context/AuthContext';
import { PageId, Team } from '../types/arena';
import { TEAM_EMBLEMS } from '../data/catalog';

interface TeamsPageProps {
  onNavigate: (page: PageId) => void;
  initialInviteCode?: string;
}

function generateInviteCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

export function TeamsPage({ onNavigate, initialInviteCode }: TeamsPageProps) {
  const { firebaseUser, profile, team, teamMembers, isGuest, showToast } = useAuth();
  const [teamName, setTeamName] = useState('');
  const [teamAvatar, setTeamAvatar] = useState<string>(TEAM_EMBLEMS[0].url);
  const [joinCode, setJoinCode] = useState(initialInviteCode || '');
  const [openTeams, setOpenTeams] = useState<Team[]>([]);
  const [loadingTeams, setLoadingTeams] = useState(true);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (initialInviteCode) {
      setJoinCode(initialInviteCode.toUpperCase());
    }
  }, [initialInviteCode]);

  const loadOpenTeams = async () => {
    setLoadingTeams(true);
    try {
      const snap = await getDocs(
        query(collection(db, 'teams'), where('memberCount', '>=', 1), limit(24))
      );
      setOpenTeams(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Team, 'id'>) })));
    } catch {
      // تجاهل
    } finally {
      setLoadingTeams(false);
    }
  };

  useEffect(() => {
    loadOpenTeams();
  }, [team?.id, team?.memberCount]);

  const handleCreateTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !profile) {
      onNavigate('auth');
      return;
    }
    if (isGuest) {
      showToast('يجب تسجيل حساب دائم لتكوين فريق.', 'error');
      return;
    }
    if (profile.teamId) {
      showToast('أنت منضم لفريق بالفعل. غادر فريقك الحالي أولاً.', 'error');
      return;
    }
    const cleanName = teamName.trim();
    if (cleanName.length < 2 || cleanName.length > 50) {
      showToast('اسم الفريق يجب أن يتراوح بين حرفين و٥٠ حرفاً.', 'error');
      return;
    }

    setBusy(true);
    try {
      const newTeamRef = doc(collection(db, 'teams'));
      const teamId = newTeamRef.id;
      const inviteCode = generateInviteCode();

      const batch = writeBatch(db);
      batch.set(newTeamRef, {
        id: teamId,
        name: cleanName,
        avatarUrl: teamAvatar,
        inviteCode,
        captainId: firebaseUser.uid,
        memberIds: [firebaseUser.uid],
        memberCount: 1,
        isComplete: false,
        wins: 0,
        totalPoints: 0,
        matchesPlayed: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      batch.set(doc(db, 'teams', teamId, 'members', firebaseUser.uid), {
        uid: firebaseUser.uid,
        displayName: profile.displayName,
        username: profile.username,
        avatarUrl: profile.avatarUrl,
        role: 'captain',
        isOnline: true,
        lastSeenAt: serverTimestamp(),
        joinedAt: serverTimestamp(),
      });

      batch.update(doc(db, 'users', firebaseUser.uid), {
        teamId,
        updatedAt: serverTimestamp(),
      });

      await batch.commit();
      setTeamName('');
      showToast('تم إنشاء الفريق بنجاح! شارك كود الدعوة لإكمال ٣ لاعبين.', 'success');
    } catch (err) {
      showToast(translateAppError(err, 'تعذر إنشاء الفريق.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const joinTeamById = async (targetTeam: Team) => {
    if (!firebaseUser || !profile) {
      onNavigate('auth');
      return;
    }
    if (isGuest) {
      showToast('حساب الضيف لا يمكنه الانضمام إلى الفرق الرسمية.', 'error');
      return;
    }
    if (profile.teamId) {
      showToast('أنت منضم بالفعل إلى فريق آخر.', 'error');
      return;
    }
    if (targetTeam.memberCount >= 3 || targetTeam.memberIds.length >= 3) {
      showToast('عذراً، هذا الفريق مكتمل بالفعل (الحد الأقصى ٣ لاعبين).', 'error');
      return;
    }

    setBusy(true);
    try {
      await runTransaction(db, async (tx) => {
        const tRef = doc(db, 'teams', targetTeam.id);
        const snap = await tx.get(tRef);
        if (!snap.exists()) throw new Error('الفريق غير موجود.');
        const data = snap.data() as Team;

        if (data.memberIds.includes(firebaseUser.uid)) {
          throw new Error('أنت عضو في هذا الفريق بالفعل.');
        }
        if (data.memberCount >= 3 || data.memberIds.length >= 3) {
          throw new Error('عذراً، اكتمل عدد أعضاء الفريق (٣ لاعبين) ولا يمكن إضافة لاعب رابع.');
        }

        const nextMembers = [...data.memberIds, firebaseUser.uid];
        const nextCount = nextMembers.length;

        tx.update(tRef, {
          memberIds: nextMembers,
          memberCount: nextCount,
          isComplete: nextCount === 3,
          updatedAt: serverTimestamp(),
        });

        tx.set(doc(db, 'teams', targetTeam.id, 'members', firebaseUser.uid), {
          uid: firebaseUser.uid,
          displayName: profile.displayName,
          username: profile.username,
          avatarUrl: profile.avatarUrl,
          role: 'member',
          isOnline: true,
          lastSeenAt: serverTimestamp(),
          joinedAt: serverTimestamp(),
        });

        tx.update(doc(db, 'users', firebaseUser.uid), {
          teamId: targetTeam.id,
          updatedAt: serverTimestamp(),
        });
      });

      // إشعار لقائد الفريق بقبول الدعوة والانضمام
      const notifRef = doc(collection(db, 'notifications'));
      await setDoc(notifRef, {
        userId: targetTeam.captainId,
        type: 'team_invite_accepted',
        title: 'انضمام لاعب جديد لفريقك',
        message: `انضم اللاعب ${profile.displayName} إلى فريق «${targetTeam.name}».`,
        linkTab: 'teams',
        isRead: false,
        createdAt: serverTimestamp(),
      }).catch(() => {});

      setJoinCode('');
      showToast(`تم انضمامك إلى فريق «${targetTeam.name}» بنجاح!`, 'success');
    } catch (err) {
      showToast(translateAppError(err, 'تعذر الانضمام للفريق.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleJoinByCode = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = joinCode.trim().toUpperCase();
    if (!clean) {
      showToast('يرجى إدخال كود الدعوة.', 'error');
      return;
    }
    setBusy(true);
    try {
      const snap = await getDocs(
        query(collection(db, 'teams'), where('inviteCode', '==', clean), limit(1))
      );
      if (snap.empty) {
        showToast('لم يتم العثور على فريق بهذا الكود.', 'error');
        setBusy(false);
        return;
      }
      const docSnap = snap.docs[0];
      await joinTeamById({ id: docSnap.id, ...(docSnap.data() as Omit<Team, 'id'>) });
    } catch (err) {
      showToast(translateAppError(err, 'تعذر التحقق من كود الدعوة.'), 'error');
      setBusy(false);
    }
  };

  const handleCopyInvite = async (mode: 'code' | 'link') => {
    if (!team) return;
    const text =
      mode === 'code'
        ? team.inviteCode
        : `${window.location.origin}/?teamCode=${team.inviteCode}`;
    try {
      await navigator.clipboard.writeText(text);
      showToast(mode === 'code' ? 'تم نسخ كود الدعوة بنجاح' : 'تم نسخ رابط الدعوة المباشر', 'success');
    } catch {
      showToast('تعذر النسخ التلقائي، يرجى النسخ يدوياً.', 'info');
    }
  };

  const handleTransferCaptain = async (newCaptainUid: string) => {
    if (!team || !firebaseUser || team.captainId !== firebaseUser.uid) return;
    setBusy(true);
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'teams', team.id), {
        captainId: newCaptainUid,
        updatedAt: serverTimestamp(),
      });
      batch.update(doc(db, 'teams', team.id, 'members', firebaseUser.uid), {
        role: 'member',
        lastSeenAt: serverTimestamp(),
      });
      batch.update(doc(db, 'teams', team.id, 'members', newCaptainUid), {
        role: 'captain',
        lastSeenAt: serverTimestamp(),
      });
      await batch.commit();
      showToast('تم نقل قيادة الفريق بنجاح.', 'success');
    } catch (err) {
      showToast(translateAppError(err, 'تعذر نقل القيادة.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleKickMember = async (memberUid: string) => {
    if (!team || !firebaseUser || team.captainId !== firebaseUser.uid || memberUid === firebaseUser.uid) return;
    setBusy(true);
    try {
      const remaining = team.memberIds.filter((id) => id !== memberUid);
      await updateDoc(doc(db, 'teams', team.id), {
        memberIds: remaining,
        memberCount: remaining.length,
        isComplete: remaining.length === 3,
        updatedAt: serverTimestamp(),
      });
      await deleteDoc(doc(db, 'teams', team.id, 'members', memberUid));
      showToast('تم استبعاد اللاعب من الفريق.', 'info');
    } catch (err) {
      showToast(translateAppError(err, 'تعذر استبعاد العضو.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleLeaveTeam = async () => {
    if (!team || !firebaseUser) return;
    setBusy(true);
    try {
      if (team.captainId === firebaseUser.uid && team.memberCount === 1) {
        await deleteDoc(doc(db, 'teams', team.id, 'members', firebaseUser.uid));
        await deleteDoc(doc(db, 'teams', team.id));
        await updateDoc(doc(db, 'users', firebaseUser.uid), {
          teamId: '',
          updatedAt: serverTimestamp(),
        });
        showToast('تم حل الفريق بنجاح.', 'info');
      } else if (team.captainId === firebaseUser.uid && team.memberCount > 1) {
        showToast('يرجى نقل قيادة الفريق لعضو آخر أولاً قبل المغادرة.', 'error');
      } else {
        const remaining = team.memberIds.filter((id) => id !== firebaseUser.uid);
        await updateDoc(doc(db, 'teams', team.id), {
          memberIds: remaining,
          memberCount: remaining.length,
          isComplete: remaining.length === 3,
          updatedAt: serverTimestamp(),
        });
        await deleteDoc(doc(db, 'teams', team.id, 'members', firebaseUser.uid));
        await updateDoc(doc(db, 'users', firebaseUser.uid), {
          teamId: '',
          updatedAt: serverTimestamp(),
        });
        showToast('تمت مغادرة الفريق بنجاح.', 'info');
      }
    } catch (err) {
      showToast(translateAppError(err, 'تعذر مغادرة الفريق.'), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      <div className="border-b border-slate-800 pb-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold font-display text-white">الفرق الثلاثية</h1>
          <p className="text-sm text-slate-400 mt-1">
            يتكون كل فريق من ٣ لاعبين فقط، ولا يمكن دخول المسابقات الرسمية قبل اكتمال الفريق.
          </p>
        </div>
      </div>

      {/* حالة الفريق الحالي للمستخدم */}
      {team ? (
        <div className="bg-[#0F1629] border border-slate-800 rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-5 border-b border-slate-800 pb-6">
            <div className="flex items-center gap-4">
              <img
                src={team.avatarUrl}
                alt={team.name}
                referrerPolicy="no-referrer"
                className="w-16 h-16 rounded-2xl object-cover border border-slate-700"
              />
              <div>
                <div className="flex items-center gap-2.5">
                  <h2 className="text-2xl font-extrabold font-display text-white">{team.name}</h2>
                </div>
                <div className="text-xs text-slate-400 mt-1 tabular-nums">
                  {team.memberCount} / 3 لاعبين · {team.totalPoints} نقطة · {team.wins} انتصار
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                onClick={() => handleCopyInvite('code')}
                className="px-3.5 py-2 rounded-lg bg-[#070B18] border border-slate-700 hover:border-sky-500 text-xs font-bold text-sky-300 flex items-center gap-2 tabular-nums cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>كود: {team.inviteCode}</span>
              </button>
              <button
                onClick={() => handleCopyInvite('link')}
                className="px-3.5 py-2 rounded-lg bg-[#070B18] border border-slate-700 hover:border-violet-500 text-xs font-bold text-violet-300 flex items-center gap-2 cursor-pointer"
              >
                <Link2 className="w-3.5 h-3.5" />
                <span>نسخ رابط الدعوة</span>
              </button>
              <button
                disabled={busy}
                onClick={handleLeaveTeam}
                className="px-3.5 py-2 rounded-lg bg-rose-950/40 border border-rose-500/30 hover:bg-rose-950/70 text-xs font-bold text-rose-300 flex items-center gap-2 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>{team.memberCount === 1 ? 'حل الفريق' : 'مغادرة'}</span>
              </button>
            </div>
          </div>

          {!team.isComplete && (
            <div className="p-4 rounded-xl bg-amber-950/30 border border-amber-500/40 flex items-center gap-3 text-sm text-amber-200">
              <ShieldAlert className="w-5 h-5 text-amber-400 shrink-0" />
              <span>
                لا يمكن تسجيل الفريق في المسابقات الرسمية قبل اكتمال ٣ لاعبين. يتبقى{' '}
                <strong className="tabular-nums">{3 - team.memberCount}</strong> مقعد شاغر.
              </span>
            </div>
          )}

          {/* قائمة الأعضاء الـ 3 */}
          <div className="grid md:grid-cols-3 gap-4">
            {[0, 1, 2].map((slotIndex) => {
              const member = teamMembers[slotIndex];
              if (!member) {
                return (
                  <div
                    key={slotIndex}
                    className="rounded-xl border border-dashed border-slate-700 bg-[#070B18]/60 p-5 flex flex-col items-center justify-center text-center min-h-[140px] space-y-2"
                  >
                    <Users className="w-6 h-6 text-slate-600" />
                    <div className="text-sm font-semibold text-slate-400">مقعد لاعب شاغر</div>
                    <div className="text-xs text-slate-500">شارك الكود {team.inviteCode} للانضمام</div>
                  </div>
                );
              }
              const isMe = member.uid === firebaseUser?.uid;
              const isCaptain = team.captainId === member.uid;
              const amICaptain = team.captainId === firebaseUser?.uid;

              return (
                <div
                  key={member.uid}
                  className="rounded-xl border border-slate-800 bg-[#070B18] p-5 flex flex-col justify-between gap-4"
                >
                  <div className="flex items-center gap-3">
                    <img
                      src={member.avatarUrl}
                      alt={member.displayName}
                      referrerPolicy="no-referrer"
                      className="w-12 h-12 rounded-xl object-cover border border-slate-700"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-bold text-white truncate flex items-center gap-1.5">
                        <span>{member.displayName}</span>
                        {isMe && <span className="text-[11px] text-sky-400">(أنت)</span>}
                      </div>
                      <div className="text-xs text-slate-400">@{member.username}</div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-3 border-t border-slate-800/80 text-xs">
                    <span className="flex items-center gap-1.5 font-semibold text-amber-300">
                      {isCaptain ? (
                        <>
                          <Crown className="w-3.5 h-3.5" />
                          <span>قائد الفريق</span>
                        </>
                      ) : (
                        <span className="text-slate-400">عضو فريق</span>
                      )}
                    </span>
                    <span className={member.isOnline ? 'text-emerald-400 font-semibold' : 'text-slate-500'}>
                      {member.isOnline ? 'متصل الآن' : 'غير متصل'}
                    </span>
                  </div>

                  {amICaptain && !isMe && (
                    <div className="flex items-center gap-2 pt-1">
                      <button
                        disabled={busy}
                        onClick={() => handleTransferCaptain(member.uid)}
                        className="flex-1 py-1.5 px-2.5 rounded-lg bg-[#0F1629] hover:bg-slate-800 border border-slate-700 text-[11px] font-semibold text-amber-300 cursor-pointer"
                      >
                        تعيين قائداً
                      </button>
                      <button
                        disabled={busy}
                        onClick={() => handleKickMember(member.uid)}
                        className="py-1.5 px-2.5 rounded-lg bg-rose-950/40 hover:bg-rose-950/70 border border-rose-500/30 text-[11px] font-semibold text-rose-300 flex items-center gap-1 cursor-pointer"
                      >
                        <UserMinus className="w-3.5 h-3.5" />
                        <span>إزالة</span>
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        /* إنشاء فريق أو الانضمام بكود */
        <div className="grid lg:grid-cols-12 gap-6">
          <form onSubmit={handleCreateTeam} className="lg:col-span-7 bg-[#0F1629] border border-slate-800 rounded-2xl p-6 space-y-5">
            <h2 className="text-lg font-bold font-display text-white">إنشاء فريق جديد (٣ لاعبين)</h2>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">اسم الفريق</label>
              <input
                type="text"
                value={teamName}
                onChange={(e) => setTeamName(e.target.value)}
                placeholder="مثال: صقور المعرفة"
                maxLength={50}
                required
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#070B18] border border-slate-800 focus:border-violet-500 outline-none text-sm text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-2">شعار الفريق</label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {TEAM_EMBLEMS.map((em) => {
                  const active = teamAvatar === em.url;
                  return (
                    <button
                      key={em.id}
                      type="button"
                      onClick={() => setTeamAvatar(em.url)}
                      className={`relative p-2 rounded-xl border bg-[#070B18] transition-colors cursor-pointer ${
                        active ? 'border-violet-500' : 'border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      <img
                        src={em.url}
                        alt={em.label}
                        referrerPolicy="no-referrer"
                        className="w-full aspect-square object-cover rounded-lg"
                      />
                      <div className="text-[11px] text-slate-300 mt-1.5 text-center truncate">{em.label}</div>
                      {active && (
                        <span className="absolute top-3 left-3 w-5 h-5 rounded-full bg-violet-600 text-white flex items-center justify-center">
                          <Check className="w-3 h-3" />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="submit"
              disabled={busy}
              className="px-6 py-3 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-sm font-bold transition-colors disabled:opacity-60 cursor-pointer"
            >
              {busy ? 'جاري الإنشاء...' : 'تأسيس الفريق وتوليد كود الدعوة'}
            </button>
          </form>

          <form onSubmit={handleJoinByCode} className="lg:col-span-5 bg-[#0F1629] border border-slate-800 rounded-2xl p-6 space-y-5 flex flex-col justify-between">
            <div className="space-y-4">
              <h2 className="text-lg font-bold font-display text-white">الانضمام عبر كود الدعوة</h2>
              <p className="text-xs text-slate-400 leading-relaxed">
                أدخل كود الفريق المكون من ٦ رموز الذي وصلك من قائد الفريق للانضمام فوراً (متاح فقط للفرق التي تضم أقل من ٣ لاعبين).
              </p>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">كود الدعوة</label>
                <input
                  type="text"
                  dir="ltr"
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  placeholder="مثال: AB12CD"
                  maxLength={12}
                  className="w-full px-4 py-3 rounded-lg bg-[#070B18] border border-slate-800 focus:border-sky-500 outline-none text-base text-center font-bold tracking-widest text-white uppercase"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full py-3 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-sm font-bold flex items-center justify-center gap-2 transition-colors disabled:opacity-60 cursor-pointer"
            >
              <UserPlus className="w-4 h-4" />
              <span>{busy ? 'جاري الانضمام...' : 'الانضمام للفريق'}</span>
            </button>
          </form>
        </div>
      )}

      {/* استعراض الفرق المسجلة في المنصة */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold font-display text-white">الفرق المسجلة في الساحة</h2>
          <button
            onClick={loadOpenTeams}
            className="text-xs font-semibold text-violet-400 hover:text-violet-300 cursor-pointer"
          >
            تحديث القائمة
          </button>
        </div>

        {loadingTeams ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-32 rounded-xl bg-[#0F1629] border border-slate-800 animate-pulse" />
            ))}
          </div>
        ) : openTeams.length === 0 ? (
          <div className="bg-[#0F1629] border border-slate-800 rounded-xl p-8 text-center text-sm text-slate-400">
            لا توجد فرق مسجلة بعد. كن أول من يؤسس فريقاً في الساحة!
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {openTeams.map((t) => {
              const isFull = t.memberCount >= 3;
              const isMyTeam = team?.id === t.id;
              return (
                <div
                  key={t.id}
                  className="bg-[#0F1629] border border-slate-800 rounded-xl p-5 flex items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <img
                      src={t.avatarUrl}
                      alt={t.name}
                      referrerPolicy="no-referrer"
                      className="w-12 h-12 rounded-xl object-cover border border-slate-700 shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-white truncate">{t.name}</div>
                      <div className="text-xs text-slate-400 tabular-nums mt-0.5">
                        {t.memberCount} / 3 لاعبين · {t.totalPoints} نقطة
                      </div>
                    </div>
                  </div>

                  {isMyTeam ? (
                    <span className="text-xs font-bold text-violet-400 whitespace-nowrap shrink-0">فريقك</span>
                  ) : isFull ? (
                    <span className="text-xs font-semibold text-slate-500 whitespace-nowrap shrink-0">مكتمل (٣/٣)</span>
                  ) : !team ? (
                    <button
                      disabled={busy}
                      onClick={() => joinTeamById(t)}
                      className="px-3.5 py-2 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      انضمام
                    </button>
                  ) : (
                    <span className="text-xs text-slate-500 whitespace-nowrap shrink-0">متاح</span>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
