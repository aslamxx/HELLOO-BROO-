import type {
  AuthRedirectTarget,
  EonAccountUser,
  EonVoiceName,
} from '../types/eon';

// Strictly in-memory session token for HELLO EON email accounts (never localStorage or sessionStorage)
let inMemorySessionToken: string | null = null;

const ALLOWED_REDIRECTS = new Set<AuthRedirectTarget>([
  'assistant',
  'gmail',
  'sheets',
  'chat',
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
      return 'Sheets & Tasks';
    case 'chat':
      return 'AI Chat';
    case 'sound':
      return 'Soundscapes';
    default:
      return '3D Assistant Stage';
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

export async function signUpWithEmail(input: {
  displayName: string;
  email: string;
  password: string;
  preferredVoice: EonVoiceName;
}): Promise<EonAccountUser> {
  const res = await fetch('/api/auth/signup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  const data = (await res.json()) as {
    user?: EonAccountUser;
    token?: string;
    error?: string;
  };
  if (!res.ok || !data.user || !data.token) {
    throw new Error(data.error || 'Unable to create your account. Please try again.');
  }
  inMemorySessionToken = data.token;
  return data.user;
}

export async function loginWithEmail(input: {
  email: string;
  password: string;
}): Promise<EonAccountUser> {
  const res = await fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  const data = (await res.json()) as {
    user?: EonAccountUser;
    token?: string;
    error?: string;
  };
  if (!res.ok || !data.user || !data.token) {
    throw new Error(data.error || 'Invalid email or password.');
  }
  inMemorySessionToken = data.token;
  return data.user;
}

export async function updateEmailAccountProfile(patch: {
  displayName?: string;
  preferredVoice?: EonVoiceName;
}): Promise<EonAccountUser | null> {
  if (!inMemorySessionToken) return null;
  const res = await fetch('/api/auth/profile', {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${inMemorySessionToken}`,
    },
    body: JSON.stringify(patch),
  });
  if (!res.ok) return null;
  const data = (await res.json()) as { user?: EonAccountUser };
  return data.user ?? null;
}

export async function logoutEmailAccount(): Promise<void> {
  const token = inMemorySessionToken;
  inMemorySessionToken = null;
  if (!token) return;
  try {
    await fetch('/api/auth/logout', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
  } catch {
    // ignore network failure on sign-out
  }
}

export function hasEmailSessionToken(): boolean {
  return Boolean(inMemorySessionToken);
}
