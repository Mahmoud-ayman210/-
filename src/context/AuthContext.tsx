import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import {
  User,
  onAuthStateChanged,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInAnonymously,
  signInWithPhoneNumber,
  RecaptchaVerifier,
  ConfirmationResult,
  signOut,
  updateProfile,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  collection,
  query,
  where,
  limit,
  onSnapshot,
  getDocs,
  serverTimestamp,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType, translateAuthError, translateAppError } from '../firebase';
import { ASSETS } from '../data/catalog';
import { AppNotification, Team, TeamMember, UserPrivate, UserPublic } from '../types/arena';

const BOOTSTRAP_ADMIN_EMAIL = 'mahmoud.ayman53134@gmail.com';

interface ToastState {
  id: number;
  message: string;
  variant: 'success' | 'error' | 'info';
}

interface AuthContextValue {
  authReady: boolean;
  firebaseUser: User | null;
  profile: UserPublic | null;
  privateInfo: UserPrivate | null;
  isAdmin: boolean;
  isGuest: boolean;
  team: Team | null;
  teamMembers: TeamMember[];
  notifications: AppNotification[];
  unreadCount: number;
  bannedMessage: string | null;
  toast: ToastState | null;
  showToast: (message: string, variant?: 'success' | 'error' | 'info') => void;
  clearToast: () => void;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  signUpWithEmail: (email: string, password: string, displayName: string, username: string) => Promise<void>;
  sendPhoneOtp: (phoneNumber: string, containerId: string) => Promise<ConfirmationResult>;
  confirmPhoneOtp: (confirmation: ConfirmationResult, code: string, displayName?: string) => Promise<void>;
  signInAsGuest: () => Promise<void>;
  logout: () => Promise<void>;
  updateProfileInfo: (data: { displayName: string; username: string; avatarUrl: string }) => Promise<void>;
  markNotificationRead: (notif: AppNotification) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function sanitizeUsername(raw: string): string {
  const cleaned = raw.trim().replace(/\s+/g, '_').slice(0, 30);
  return cleaned.length >= 2 ? cleaned : `متسابق_${Math.floor(1000 + Math.random() * 9000)}`;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserPublic | null>(null);
  const [privateInfo, setPrivateInfo] = useState<UserPrivate | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [team, setTeam] = useState<Team | null>(null);
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);
  const [rawNotifications, setRawNotifications] = useState<AppNotification[]>([]);
  const [readGlobalIds, setReadGlobalIds] = useState<Set<string>>(new Set());
  const [bannedMessage, setBannedMessage] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  const showToast = useCallback((message: string, variant: 'success' | 'error' | 'info' = 'info') => {
    const id = Date.now();
    setToast({ id, message, variant });
    setTimeout(() => {
      setToast((prev) => (prev && prev.id === id ? null : prev));
    }, 4500);
  }, []);

  const clearToast = useCallback(() => setToast(null), []);

  const ensureUserProvisioned = useCallback(async (user: User, customName?: string, customUsername?: string) => {
    const userRef = doc(db, 'users', user.uid);
    const privRef = doc(db, 'users', user.uid, 'private', 'info');

    let isBootstrapAdmin = false;
    if (user.email && user.email.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase() && user.emailVerified) {
      isBootstrapAdmin = true;
    } else {
      try {
        const adminSnap = await getDoc(doc(db, 'admins', user.uid));
        if (adminSnap.exists()) {
          isBootstrapAdmin = true;
        } else if (user.email && user.emailVerified) {
          const emailKey = user.email.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '_');
          const inviteSnap = await getDoc(doc(db, 'adminInvites', emailKey));
          if (inviteSnap.exists()) {
            isBootstrapAdmin = true;
            await setDoc(doc(db, 'admins', user.uid), {
              uid: user.uid,
              email: user.email.trim().toLowerCase(),
              grantedAt: serverTimestamp(),
            }).catch(() => {});
          }
        }
      } catch {
        // تجاهل خطأ القراءة غير المسموح للمستخدمين العاديين
      }
    }
    setIsAdmin(isBootstrapAdmin);

    try {
      const snap = await getDoc(userRef);
      const providerId = user.isAnonymous
        ? 'guest'
        : user.providerData[0]?.providerId === 'google.com'
        ? 'google'
        : user.providerData[0]?.providerId === 'phone'
        ? 'phone'
        : 'email';

      if (!snap.exists()) {
        const baseName = customName?.trim() || user.displayName?.trim() || (user.isAnonymous ? 'ضيف الساحة' : 'لاعب جديد');
        const baseUsername = sanitizeUsername(customUsername || (user.isAnonymous ? `ضيف_${user.uid.slice(0, 5)}` : baseName));

        await setDoc(userRef, {
          uid: user.uid,
          username: baseUsername.slice(0, 40),
          displayName: baseName.slice(0, 60),
          avatarUrl: user.photoURL || ASSETS.falconAvatar,
          teamId: '',
          role: isBootstrapAdmin ? 'admin' : 'player',
          status: 'active',
          isGuest: user.isAnonymous,
          gamesPlayed: 0,
          wins: 0,
          totalPoints: 0,
          correctAnswers: 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        await setDoc(privRef, {
          email: (user.email || '').slice(0, 120),
          phone: (user.phoneNumber || '').slice(0, 30),
          authProvider: providerId,
          updatedAt: serverTimestamp(),
        });
      } else {
        const existingData = snap.data() as UserPublic;
        if (isBootstrapAdmin && existingData.role !== 'admin') {
          await updateDoc(userRef, {
            role: 'admin',
            updatedAt: serverTimestamp(),
          }).catch(() => {});
          setIsAdmin(true);
        } else if (existingData.role === 'admin') {
          setIsAdmin(true);
        }
        try {
          const privSnap = await getDoc(privRef);
          if (privSnap.exists()) {
            setPrivateInfo(privSnap.data() as UserPrivate);
          }
        } catch {
          // تجاهل
        }
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}`);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        await ensureUserProvisioned(user);
      } else {
        setProfile(null);
        setPrivateInfo(null);
        setIsAdmin(false);
        setTeam(null);
        setTeamMembers([]);
        setRawNotifications([]);
        setBannedMessage(null);
      }
      setAuthReady(true);
    });
    return unsubscribe;
  }, [ensureUserProvisioned]);

  // الاشتراك المباشر بملف المستخدم وإشعاراته
  const uid = firebaseUser?.uid;
  useEffect(() => {
    if (!authReady || !uid) return;

    const userRef = doc(db, 'users', uid);
    const unsubProfile = onSnapshot(
      userRef,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as UserPublic;
          setProfile(data);
          const isPrimaryEmail =
            firebaseUser?.email?.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase() &&
            firebaseUser?.emailVerified;
          setIsAdmin(data.role === 'admin' || Boolean(isPrimaryEmail));
          if (data.status === 'banned') {
            setBannedMessage('تم إيقاف هذا الحساب من قبل إدارة منصة ساحة التحدي.');
          } else {
            setBannedMessage(null);
          }
        }
      },
      (error) => handleFirestoreError(error, OperationType.GET, `users/${uid}`)
    );

    const notifQuery = query(
      collection(db, 'notifications'),
      where('userId', 'in', [uid, 'all']),
      limit(30)
    );
    const unsubNotifs = onSnapshot(
      notifQuery,
      (snap) => {
        const list: AppNotification[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<AppNotification, 'id'>),
        }));
        list.sort((a, b) => {
          const ta = typeof (a.createdAt as { toMillis?: () => number })?.toMillis === 'function'
            ? (a.createdAt as { toMillis: () => number }).toMillis()
            : 0;
          const tb = typeof (b.createdAt as { toMillis?: () => number })?.toMillis === 'function'
            ? (b.createdAt as { toMillis: () => number }).toMillis()
            : 0;
          return tb - ta;
        });
        setRawNotifications(list);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'notifications')
    );

    getDocs(query(collection(db, 'users', uid, 'notificationReads'), limit(100)))
      .then((snap) => {
        setReadGlobalIds(new Set(snap.docs.map((d) => d.id)));
      })
      .catch(() => {});

    return () => {
      unsubProfile();
      unsubNotifs();
    };
  }, [authReady, uid]);

  // الاشتراك المباشر ببيانات الفريق وحالة اتصال الأعضاء
  const teamId = profile?.teamId || '';
  useEffect(() => {
    if (!authReady || !uid || !teamId) {
      setTeam(null);
      setTeamMembers([]);
      return;
    }

    const teamRef = doc(db, 'teams', teamId);
    const unsubTeam = onSnapshot(
      teamRef,
      (snap) => {
        if (snap.exists()) {
          setTeam({ id: snap.id, ...(snap.data() as Omit<Team, 'id'>) });
        } else {
          setTeam(null);
        }
      },
      (error) => handleFirestoreError(error, OperationType.GET, `teams/${teamId}`)
    );

    const membersQuery = query(
      collection(db, 'teams', teamId, 'members'),
      where('role', 'in', ['captain', 'member']),
      limit(10)
    );
    const unsubMembers = onSnapshot(
      membersQuery,
      (snap) => {
        setTeamMembers(snap.docs.map((d) => d.data() as TeamMember));
      },
      (error) => handleFirestoreError(error, OperationType.LIST, `teams/${teamId}/members`)
    );

    // تحديث حالة اتصال العضو في الفريق
    const myMemberRef = doc(db, 'teams', teamId, 'members', uid);
    if (!firebaseUser?.isAnonymous) {
      getDoc(myMemberRef)
        .then((mSnap) => {
          if (mSnap.exists()) {
            updateDoc(myMemberRef, {
              isOnline: true,
              lastSeenAt: serverTimestamp(),
            }).catch(() => {});
          }
        })
        .catch(() => {});
    }

    return () => {
      unsubTeam();
      unsubMembers();
      if (!firebaseUser?.isAnonymous) {
        updateDoc(myMemberRef, {
          isOnline: false,
          lastSeenAt: serverTimestamp(),
        }).catch(() => {});
      }
    };
  }, [authReady, uid, teamId, firebaseUser?.isAnonymous]);

  const notifications = rawNotifications.map((n) => ({
    ...n,
    isRead: n.userId === 'all' ? readGlobalIds.has(n.id) : n.isRead,
  }));

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const signInWithGoogle = async () => {
    try {
      const provider = new GoogleAuthProvider();
      const cred = await signInWithPopup(auth, provider);
      await ensureUserProvisioned(cred.user);
      showToast('تم تسجيل الدخول بحساب Google بنجاح', 'success');
    } catch (error) {
      throw new Error(translateAuthError(error));
    }
  };

  const signInWithEmail = async (email: string, password: string) => {
    try {
      const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
      await ensureUserProvisioned(cred.user);
      showToast('أهلاً بعودتك إلى ساحة التحدي!', 'success');
    } catch (error) {
      throw new Error(translateAuthError(error));
    }
  };

  const signUpWithEmail = async (email: string, password: string, displayName: string, username: string) => {
    try {
      const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
      await updateProfile(cred.user, { displayName: displayName.trim() });
      await ensureUserProvisioned(cred.user, displayName, username);
      showToast('تم إنشاء حسابك بنجاح! مرحباً بك في ساحة التحدي.', 'success');
    } catch (error) {
      throw new Error(translateAuthError(error));
    }
  };

  const sendPhoneOtp = async (phoneNumber: string, containerId: string): Promise<ConfirmationResult> => {
    try {
      const verifier = new RecaptchaVerifier(auth, containerId, { size: 'invisible' });
      const confirmation = await signInWithPhoneNumber(auth, phoneNumber.trim(), verifier);
      showToast('تم إرسال رمز التحقق إلى هاتفك بنجاح', 'info');
      return confirmation;
    } catch (error) {
      throw new Error(translateAuthError(error));
    }
  };

  const confirmPhoneOtp = async (confirmation: ConfirmationResult, code: string, displayName?: string) => {
    try {
      const cred = await confirmation.confirm(code.trim());
      await ensureUserProvisioned(cred.user, displayName);
      showToast('تم التحقق من رقم الهاتف وتسجيل الدخول بنجاح', 'success');
    } catch (error) {
      throw new Error(translateAuthError(error));
    }
  };

  const signInAsGuest = async () => {
    try {
      const cred = await signInAnonymously(auth);
      await ensureUserProvisioned(cred.user, 'ضيف الساحة');
      showToast('تم الدخول كضيف بصلاحيات محدودة', 'info');
    } catch (error) {
      throw new Error(translateAuthError(error));
    }
  };

  const logout = async () => {
    try {
      if (uid && teamId && !firebaseUser?.isAnonymous) {
        await updateDoc(doc(db, 'teams', teamId, 'members', uid), {
          isOnline: false,
          lastSeenAt: serverTimestamp(),
        }).catch(() => {});
      }
      await signOut(auth);
      showToast('تم تسجيل الخروج بنجاح', 'info');
    } catch (error) {
      showToast(translateAppError(error), 'error');
    }
  };

  const updateProfileInfo = async (data: { displayName: string; username: string; avatarUrl: string }) => {
    if (!uid || !profile) return;
    const cleanName = data.displayName.trim().slice(0, 60);
    const cleanUser = data.username.trim().slice(0, 40);
    if (cleanName.length < 2 || cleanUser.length < 2) {
      throw new Error('يجب أن لا يقل الاسم واسم المستخدم عن حرفين');
    }
    try {
      await updateDoc(doc(db, 'users', uid), {
        displayName: cleanName,
        username: cleanUser,
        avatarUrl: data.avatarUrl.slice(0, 300),
        updatedAt: serverTimestamp(),
      });
      if (teamId && !firebaseUser?.isAnonymous) {
        await updateDoc(doc(db, 'teams', teamId, 'members', uid), {
          displayName: cleanName,
          avatarUrl: data.avatarUrl.slice(0, 300),
          lastSeenAt: serverTimestamp(),
        }).catch(() => {});
      }
      showToast('تم حفظ بيانات الملف الشخصي بنجاح', 'success');
    } catch (error) {
      throw new Error(translateAppError(error, 'تعذر تحديث الملف الشخصي'));
    }
  };

  const markNotificationRead = async (notif: AppNotification) => {
    if (!uid || notif.isRead) return;
    try {
      if (notif.userId === 'all') {
        await setDoc(doc(db, 'users', uid, 'notificationReads', notif.id), {
          readAt: serverTimestamp(),
        });
        setReadGlobalIds((prev) => new Set(prev).add(notif.id));
      } else if (notif.userId === uid) {
        await updateDoc(doc(db, 'notifications', notif.id), {
          isRead: true,
        });
      }
    } catch {
      // تجاهل أخطاء التحديث البسيطة للإشعار
    }
  };

  return (
    <AuthContext.Provider
      value={{
        authReady,
        firebaseUser,
        profile,
        privateInfo,
        isAdmin,
        isGuest: Boolean(firebaseUser?.isAnonymous),
        team,
        teamMembers,
        notifications,
        unreadCount,
        bannedMessage,
        toast,
        showToast,
        clearToast,
        signInWithGoogle,
        signInWithEmail,
        signUpWithEmail,
        sendPhoneOtp,
        confirmPhoneOtp,
        signInAsGuest,
        logout,
        updateProfileInfo,
        markNotificationRead,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('يجب استخدام useAuth داخل AuthProvider');
  return ctx;
}
