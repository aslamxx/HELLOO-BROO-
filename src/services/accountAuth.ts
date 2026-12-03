import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  reload,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { auth, authPersistenceReady } from './firebase';
import type {
  AuthRedirectTarget,
  EonAccountUser,
  EonVoiceName,
} from '../types/eon';

const ALLOWED_REDIRECTS = new Set<AuthRedirectTarget>([
  'assistant',
  'chat',
  'gmail',
  'sheets',
  'room',
  'explore',
  'brain',
  'sound',
]);

export function parseSafeRedirectTarget(raw: string | null | undefined): AuthRedirectTarget {
  if (!raw) return 'assistant';
  const cleaned = raw.trim().toLowerCase().replace(/^\/+/, '');
  if (ALLOWED_REDIRECTS.has(cleaned as AuthRedirectTarget)) {
    return cleaned as AuthRedirectTarget;
  }
  return 'assistant';
}

export function getRedirectLabel(target: AuthRedirectTarget): string {
  switch (target) {
    case 'gmail':
      return 'Gmail';
    case 'sheets':
      return 'Planner';
    case 'chat':
      return 'Chat';
    case 'room':
      return 'Room';
    case 'explore':
      return 'Explore';
    case 'brain':
      return 'Brain';
    case 'sound':
      return 'Sound';
    default:
      return 'Stage';
  }
}

export function parseAuthRouteFromLocation(): {
  authMode: 'login' | 'signup' | null;
  redirectTarget: AuthRedirectTarget;
} {
  if (typeof window === 'undefined') {
    return { authMode: null, redirectTarget: 'assistant' };
  }
  const path = window.location.pathname.toLowerCase().replace(/\/+$/, '');
  const params = new URLSearchParams(window.location.search);
  const redirectTarget = parseSafeRedirectTarget(params.get('redirect'));

  if (path === '/login' || params.get('auth') === 'login') {
    return { authMode: 'login', redirectTarget };
  }
  if (path === '/signup' || path === '/register' || params.get('auth') === 'signup') {
    return { authMode: 'signup', redirectTarget };
  }
  return { authMode: null, redirectTarget };
}

export function pushAuthRoute(
  mode: 'login' | 'signup',
  redirectTarget: AuthRedirectTarget
): void {
  if (typeof window === 'undefined') return;
  try {
    const params = new URLSearchParams(window.location.search);
    params.delete('auth');
    if (redirectTarget !== 'assistant') {
      params.set('redirect', redirectTarget);
    } else {
      params.delete('redirect');
    }
    const qs = params.toString();
    const nextUrl = `/${mode}${qs ? `?${qs}` : ''}`;
    if (window.location.pathname + window.location.search !== nextUrl) {
      window.history.pushState({ authMode: mode, redirectTarget }, '', nextUrl);
    }
  } catch {
    // Ignore history API restrictions in sandboxed environments
  }
}

export function pushAppRoute(target: AuthRedirectTarget): void {
  if (typeof window === 'undefined') return;
  try {
    const params = new URLSearchParams(window.location.search);
    params.delete('auth');
    params.delete('redirect');
    const qs = params.toString();
    const nextUrl = `/${qs ? `?${qs}` : ''}`;
    if (window.location.pathname + window.location.search !== nextUrl) {
      window.history.pushState({ view: target }, '', nextUrl);
    }
  } catch {
    // Ignore history API restrictions
  }
}

export function mapFirebaseUserToAccount(
  user: User,
  preferredVoice?: EonVoiceName
): EonAccountUser {
  const isGoogle = user.providerData?.some((p) => p.providerId === 'google.com');
  return {
    id: user.uid,
    email: user.email || '',
    displayName: user.displayName || user.email?.split('@')[0] || 'Explorer',
    photoURL: user.photoURL || undefined,
    provider: isGoogle ? 'google' : 'email',
    emailVerified: user.emailVerified,
    preferredVoice,
    createdAt: user.metadata?.creationTime || new Date().toISOString(),
  };
}

function formatFirebaseAuthError(error: unknown, fallback: string): Error {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code || '')
      : '';

  switch (code) {
    case 'auth/email-already-in-use':
      return new Error('An account with this email already exists. Try logging in instead.');
    case 'auth/invalid-email':
      return new Error('Please enter a valid email address.');
    case 'auth/weak-password':
      return new Error('Please choose a stronger password (at least 6 characters).');
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return new Error('Invalid email or password. Please check your details and try again.');
    case 'auth/user-disabled':
      return new Error('This account has been disabled.');
    case 'auth/too-many-requests':
      return new Error('Too many attempts. Please wait a moment and try again.');
    case 'auth/network-request-failed':
      return new Error('Network error while contacting Firebase. Check your connection.');
    case 'auth/operation-not-allowed':
      return new Error(
        'Email/Password sign-in is not yet enabled in your Firebase Authentication console. Enable Email/Password in Firebase Auth or sign in with Google above.'
      );
    case 'auth/popup-closed-by-user':
      return new Error('Sign-in popup was closed before finishing. Please try again.');
    case 'auth/popup-blocked':
      return new Error('Your browser blocked the sign-in popup. Please allow popups and try again.');
    default:
      return error instanceof Error ? new Error(error.message || fallback) : new Error(fallback);
  }
}

export function subscribeToAuthSession(
  callback: (firebaseUser: User | null, account: EonAccountUser | null) => void
): () => void {
  return onAuthStateChanged(auth, (fbUser) => {
    if (fbUser) {
      callback(fbUser, mapFirebaseUserToAccount(fbUser));
    } else {
      callback(null, null);
    }
  });
}

export async function signUpWithEmail(input: {
  displayName: string;
  email: string;
  password: string;
  preferredVoice: EonVoiceName;
}): Promise<EonAccountUser> {
  try {
    await authPersistenceReady;
    const credential = await createUserWithEmailAndPassword(
      auth,
      input.email.trim(),
      input.password
    );
    const cleanName = input.displayName.trim().slice(0, 80);
    if (cleanName) {
      await updateProfile(credential.user, { displayName: cleanName });
    }
    // Send verification email in background so Firestore cloud sync unlocks upon verification
    void sendEmailVerification(credential.user).catch(() => {
      // Non-fatal if email verification rate-limited or unavailable
    });
    return mapFirebaseUserToAccount(credential.user, input.preferredVoice);
  } catch (err) {
    throw formatFirebaseAuthError(err, 'Unable to create your Firebase account. Please try again.');
  }
}

export async function loginWithEmail(input: {
  email: string;
  password: string;
}): Promise<EonAccountUser> {
  try {
    await authPersistenceReady;
    const credential = await signInWithEmailAndPassword(
      auth,
      input.email.trim(),
      input.password
    );
    return mapFirebaseUserToAccount(credential.user);
  } catch (err) {
    throw formatFirebaseAuthError(err, 'Invalid email or password.');
  }
}

export async function resendVerificationEmail(): Promise<void> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Please sign in first.');
  }
  if (user.emailVerified) return;
  try {
    await sendEmailVerification(user);
  } catch (err) {
    throw formatFirebaseAuthError(err, 'Could not send verification email right now.');
  }
}

export async function refreshAuthVerificationStatus(): Promise<{
  user: User | null;
  account: EonAccountUser | null;
}> {
  const user = auth.currentUser;
  if (!user) return { user: null, account: null };
  await reload(user);
  const refreshed = auth.currentUser;
  return {
    user: refreshed,
    account: refreshed ? mapFirebaseUserToAccount(refreshed) : null,
  };
}

export async function updateEmailAccountProfile(patch: {
  displayName?: string;
  preferredVoice?: EonVoiceName;
}): Promise<EonAccountUser | null> {
  const user = auth.currentUser;
  if (!user) return null;
  if (patch.displayName && patch.displayName.trim()) {
    await updateProfile(user, { displayName: patch.displayName.trim().slice(0, 80) });
  }
  return mapFirebaseUserToAccount(user, patch.preferredVoice);
}

export async function logoutEmailAccount(): Promise<void> {
  try {
    await signOut(auth);
  } catch {
    // ignore sign-out error
  }
}

export function getCurrentFirebaseUser(): User | null {
  return auth.currentUser;
}
