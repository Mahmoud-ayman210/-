import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

interface FirebaseAppletConfig {
  projectId: string;
  firestoreDatabaseId?: string;
}

const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
const firebaseConfig: FirebaseAppletConfig = JSON.parse(fs.readFileSync(configPath, 'utf-8'));

export const FIREBASE_PROJECT_ID = firebaseConfig.projectId;
export const BOOTSTRAP_ADMIN_EMAIL = 'mahmoud.ayman53134@gmail.com';

export interface VerifiedUser {
  uid: string;
  email: string;
  emailVerified: boolean;
  isAnonymous: boolean;
  isAdmin: boolean;
  name: string;
}

let cachedCerts: Record<string, string> = {};
let certsExpiresAt = 0;

const grantsPath = path.resolve(process.cwd(), 'server', 'admin-grants.json');
const extraAdminUids = new Set<string>();
const extraAdminEmails = new Set<string>();

function loadGrants() {
  try {
    if (fs.existsSync(grantsPath)) {
      const parsed = JSON.parse(fs.readFileSync(grantsPath, 'utf-8')) as {
        uids?: string[];
        emails?: string[];
      };
      parsed.uids?.forEach((u) => extraAdminUids.add(u));
      parsed.emails?.forEach((e) => extraAdminEmails.add(e.toLowerCase()));
    }
  } catch {
    // تجاهل
  }
}

function saveGrants() {
  try {
    fs.writeFileSync(
      grantsPath,
      JSON.stringify(
        {
          uids: Array.from(extraAdminUids),
          emails: Array.from(extraAdminEmails),
        },
        null,
        2
      ),
      'utf-8'
    );
  } catch {
    // تجاهل
  }
}

loadGrants();

export function registerAdminUid(uid: string) {
  if (uid && /^[a-zA-Z0-9_-]{1,128}$/.test(uid)) {
    extraAdminUids.add(uid);
    saveGrants();
  }
}

export function unregisterAdminUid(uid: string) {
  if (uid && extraAdminUids.delete(uid)) {
    saveGrants();
  }
}

export function registerAdminEmail(email: string) {
  const clean = email.trim().toLowerCase();
  if (clean && clean.includes('@')) {
    extraAdminEmails.add(clean);
    saveGrants();
  }
}

export function unregisterAdminEmail(email: string) {
  const clean = email.trim().toLowerCase();
  if (clean && extraAdminEmails.delete(clean)) {
    saveGrants();
  }
}

async function getGoogleCerts(): Promise<Record<string, string>> {
  const now = Date.now();
  if (Object.keys(cachedCerts).length > 0 && now < certsExpiresAt) {
    return cachedCerts;
  }

  const res = await fetch(
    'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com'
  );
  if (!res.ok) {
    throw new Error('تعذر جلب شهادات التحقق من المصادقة');
  }

  const cacheControl = res.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/);
  const maxAgeSec = maxAgeMatch ? Number(maxAgeMatch[1]) : 3600;

  cachedCerts = (await res.json()) as Record<string, string>;
  certsExpiresAt = now + maxAgeSec * 1000;
  return cachedCerts;
}

function base64UrlDecode(str: string): Buffer {
  const normalized = str.replace(/-/g, '+').replace(/_/g, '/');
  const padLength = (4 - (normalized.length % 4)) % 4;
  return Buffer.from(normalized + '='.repeat(padLength), 'base64');
}

export async function verifyFirebaseToken(token: string): Promise<VerifiedUser | null> {
  try {
    if (!token || typeof token !== 'string') return null;
    const parts = token.split('.');
    if (parts.length !== 3) return null;

    const [headerB64, payloadB64, signatureB64] = parts;
    const header = JSON.parse(base64UrlDecode(headerB64).toString('utf8')) as {
      alg?: string;
      kid?: string;
    };
    const payload = JSON.parse(base64UrlDecode(payloadB64).toString('utf8')) as {
      aud?: string;
      iss?: string;
      sub?: string;
      exp?: number;
      iat?: number;
      email?: string;
      email_verified?: boolean;
      name?: string;
      firebase?: { sign_in_provider?: string };
    };

    if (header.alg !== 'RS256' || !header.kid) return null;
    if (payload.aud !== FIREBASE_PROJECT_ID) return null;
    if (payload.iss !== `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`) return null;
    if (!payload.sub || typeof payload.sub !== 'string') return null;

    const nowSec = Math.floor(Date.now() / 1000);
    if (!payload.exp || payload.exp <= nowSec - 60) return null;

    const certs = await getGoogleCerts();
    const cert = certs[header.kid];
    if (!cert) return null;

    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(`${headerB64}.${payloadB64}`);
    verifier.end();

    const signatureBuf = base64UrlDecode(signatureB64);
    const isValid = verifier.verify(cert, signatureBuf);
    if (!isValid) return null;

    const email = typeof payload.email === 'string' ? payload.email : '';
    const emailVerified = payload.email_verified === true;
    const isAnonymous = payload.firebase?.sign_in_provider === 'anonymous';
    const isAdmin =
      (email.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase() && emailVerified) ||
      (emailVerified && extraAdminEmails.has(email.toLowerCase())) ||
      extraAdminUids.has(payload.sub);

    return {
      uid: payload.sub,
      email,
      emailVerified,
      isAnonymous,
      isAdmin,
      name: typeof payload.name === 'string' && payload.name.trim() ? payload.name.trim() : 'متسابق',
    };
  } catch {
    return null;
  }
}
