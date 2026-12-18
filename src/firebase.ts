import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore, doc, getDocFromServer } from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('تعذر الاتصال بخدمة قاعدة البيانات.');
    }
  }
}

testConnection();

export function translateAuthError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code: unknown }).code)
      : '';
  const message = error instanceof Error ? error.message : String(error);

  if (code.includes('invalid-credential') || code.includes('wrong-password') || code.includes('user-not-found')) {
    return 'البريد الإلكتروني أو كلمة المرور غير صحيحة.';
  }
  if (code.includes('email-already-in-use')) {
    return 'هذا البريد الإلكتروني مسجل مسبقاً. يمكنك تسجيل الدخول مباشرة.';
  }
  if (code.includes('weak-password')) {
    return 'كلمة المرور ضعيفة جداً؛ يرجى اختيار كلمة مرور من 6 أحرف على الأقل.';
  }
  if (code.includes('invalid-email')) {
    return 'صيغة البريد الإلكتروني غير صحيحة.';
  }
  if (code.includes('popup-closed-by-user') || code.includes('cancelled-popup-request')) {
    return 'تم إغلاق نافذة تسجيل الدخول قبل إتمام العملية.';
  }
  if (code.includes('popup-blocked')) {
    return 'قام المتصفح بحظر نافذة تسجيل الدخول المنبثقة. يرجى السماح بالنوافذ المنبثقة والمحاولة مجدداً.';
  }
  if (code.includes('operation-not-allowed')) {
    return 'طريقة الدخول هذه غير مفعلة حالياً في إعدادات المشروع. يرجى تفعيلها من لوحة تحكم Firebase أو استخدام الدخول عبر Google.';
  }
  if (code.includes('invalid-phone-number')) {
    return 'رقم الهاتف غير صالح. يرجى كتابته بالصيغة الدولية مثل: 9665XXXXXXXX+';
  }
  if (code.includes('invalid-verification-code')) {
    return 'رمز التحقق المدخل غير صحيح. يرجى التأكد من الرمز والمحاولة مجدداً.';
  }
  if (code.includes('code-expired')) {
    return 'انتهت صلاحية رمز التحقق. يرجى طلب رمز جديد.';
  }
  if (code.includes('too-many-requests')) {
    return 'تم تجاوز عدد المحاولات المسموح به مؤقتاً. يرجى الانتظار قليلاً ثم المحاولة.';
  }
  if (code.includes('network-request-failed')) {
    return 'تعذر الاتصال بالشبكة. يرجى التحقق من اتصال الإنترنت والمحاولة مرة أخرى.';
  }
  if (message.includes('Quota exceeded')) {
    return 'تم بلوغ الحد اليومي المجاني لقاعدة البيانات. سيتم تجديد الحصة تلقائياً غداً.';
  }
  return 'تعذر إتمام عملية تسجيل الدخول حالياً. يرجى المحاولة مرة أخرى.';
}

export function translateAppError(error: unknown, fallback = 'حدث خطأ غير متوقع، يرجى المحاولة لاحقاً.'): string {
  if (!error) return fallback;
  const raw = error instanceof Error ? error.message : String(error);

  if (raw.includes('Missing or insufficient permissions') || raw.includes('permission-denied')) {
    return 'ليس لديك الصلاحية الكافية لتنفيذ هذا الإجراء، أو لم تكتمل شروط الفريق المطلوبة.';
  }
  if (raw.includes('Quota exceeded')) {
    return 'تم بلوغ الحد اليومي لعمليات قاعدة البيانات مؤقتاً.';
  }
  if (raw.includes('unavailable') || raw.includes('offline')) {
    return 'تعذر الاتصال بالخادم حالياً. تحقق من اتصالك بالإنترنت.';
  }
  // إذا كانت الرسالة عربية بالفعل نعيدها كما هي
  if (/[\u0600-\u06FF]/.test(raw) && !raw.startsWith('{')) {
    return raw;
  }
  return fallback;
}
