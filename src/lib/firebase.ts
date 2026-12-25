import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { doc, getDocFromServer, getFirestore } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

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
  const message = error instanceof Error ? error.message : String(error);
  const errInfo: FirestoreErrorInfo = {
    error: message,
    authInfo: {
      userId: auth.currentUser?.uid ?? null,
      email: auth.currentUser?.email ?? null,
      emailVerified: auth.currentUser?.emailVerified ?? null,
      isAnonymous: auth.currentUser?.isAnonymous ?? null,
      tenantId: auth.currentUser?.tenantId ?? null,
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

export function parseFriendlyError(error: unknown, lang: 'en' | 'ur' = 'en'): string {
  const raw = error instanceof Error ? error.message : String(error);
  let extracted = raw;
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.error === 'string') {
      extracted = parsed.error;
    }
  } catch {
    // Plain error string
  }

  if (extracted.includes('Quota exceeded')) {
    return lang === 'ur'
      ? 'آج کی ڈیٹا بیس حد پوری ہو گئی ہے۔ یہ کل دوبارہ ری سیٹ ہوگی۔'
      : 'Daily database quota exceeded. Quota resets tomorrow (midnight Pacific).';
  }
  if (extracted.includes('Missing or insufficient permissions') || extracted.includes('permission-denied')) {
    return lang === 'ur'
      ? 'اس عمل کی اجازت نہیں ہے یا آپ کا ای میل تصدیق شدہ نہیں ہے۔'
      : 'Permission denied. Please confirm your email is verified and you own this shop.';
  }
  if (extracted.includes('auth/operation-not-allowed')) {
    return lang === 'ur'
      ? 'ای میل لاگ ان ابھی فعال نہیں ہے۔ براہ کرم گوگل کے ساتھ سائن ان کریں یا Firebase Console میں Email/Password فعال کریں۔'
      : 'Email/Password sign-in is not enabled yet. Please use Google Sign-In or enable Email/Password in your Firebase Console.';
  }
  if (extracted.includes('auth/email-already-in-use')) {
    return lang === 'ur'
      ? 'یہ ای میل پہلے سے رجسٹرڈ ہے۔ براہ کرم لاگ ان کریں۔'
      : 'This email is already registered. Please sign in instead.';
  }
  if (extracted.includes('auth/invalid-credential') || extracted.includes('auth/wrong-password') || extracted.includes('auth/user-not-found')) {
    return lang === 'ur'
      ? 'ای میل یا پاس ورڈ درست نہیں ہے۔'
      : 'Invalid email or password.';
  }
  if (extracted.includes('auth/popup-closed-by-user')) {
    return lang === 'ur' ? 'سائن ان ونڈو بند کر دی گئی۔' : 'Sign-in popup was closed before completing.';
  }
  if (extracted.includes('auth/weak-password')) {
    return lang === 'ur' ? 'پاس ورڈ کم از کم 6 حروف کا ہونا چاہیے۔' : 'Password must be at least 6 characters.';
  }
  return extracted;
}

export async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();
