import { initializeApp, getApps } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';
import type { CalendarEventItem, TaskItem } from '../types/eon';

export const SCOPES = [
  'https://www.googleapis.com/auth/calendar.events',
  'https://www.googleapis.com/auth/tasks',
];

const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
const auth = getAuth(app);

const provider = new GoogleAuthProvider();
for (const scope of SCOPES) {
  provider.addScope(scope);
}
provider.setCustomParameters({ prompt: 'select_account' });

// Strictly in-memory OAuth token caching (never localStorage or sessionStorage)
let isSigningIn = false;
let cachedAccessToken: string | null = null;

export const initGoogleAuth = (
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: () => void
) => {
  return onAuthStateChanged(auth, (user: User | null) => {
    if (user) {
      if (cachedAccessToken) {
        onAuthSuccess?.(user, cachedAccessToken);
      } else if (!isSigningIn) {
        cachedAccessToken = null;
        onAuthFailure?.();
      }
    } else {
      cachedAccessToken = null;
      onAuthFailure?.();
    }
  });
};

export const signInWithGoogleWorkspace = async (): Promise<{
  user: User;
  accessToken: string;
}> => {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Could not obtain Google Workspace access token. Please try again.');
    }
    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedAccessToken };
  } finally {
    isSigningIn = false;
  }
};

export const getWorkspaceAccessToken = (): string | null => cachedAccessToken;

export const signOutGoogleWorkspace = async (): Promise<void> => {
  await auth.signOut();
  cachedAccessToken = null;
};

async function googleFetch<T>(url: string, options: RequestInit = {}): Promise<T> {
  const token = cachedAccessToken;
  if (!token) {
    throw new Error('Not signed in to Google Workspace.');
  }
  const res = await fetch(url, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });
  if (res.status === 401) {
    cachedAccessToken = null;
    throw new Error('Google session expired. Please sign in again.');
  }
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Google API error (${res.status}): ${errText.slice(0, 180)}`);
  }
  if (res.status === 204) {
    return {} as T;
  }
  return (await res.json()) as T;
}

// --- Google Calendar v3 ---
export async function fetchGoogleCalendarEvents(): Promise<CalendarEventItem[]> {
  const now = new Date();
  const timeMin = new Date(now.getTime() - 3600_000 * 6).toISOString();
  const timeMax = new Date(now.getTime() + 86400_000 * 14).toISOString();
  const params = new URLSearchParams({
    timeMin,
    timeMax,
    singleEvents: 'true',
    orderBy: 'startTime',
    maxResults: '20',
  });

  const data = await googleFetch<{
    items?: Array<{
      id: string;
      summary?: string;
      description?: string;
      location?: string;
      htmlLink?: string;
      start?: { dateTime?: string; date?: string };
      end?: { dateTime?: string; date?: string };
    }>;
  }>(`https://www.googleapis.com/calendar/v3/calendars/primary/events?${params.toString()}`);

  return (data.items || []).map((item) => ({
    id: item.id,
    summary: item.summary || 'Untitled Event',
    description: item.description,
    location: item.location,
    htmlLink: item.htmlLink,
    start: item.start?.dateTime || item.start?.date || now.toISOString(),
    end: item.end?.dateTime || item.end?.date || now.toISOString(),
    source: 'google' as const,
  }));
}

export async function createGoogleCalendarEvent(input: {
  summary: string;
  description?: string;
  location?: string;
  startIso: string;
  endIso: string;
}): Promise<CalendarEventItem> {
  const created = await googleFetch<{
    id: string;
    summary?: string;
    description?: string;
    location?: string;
    htmlLink?: string;
    start?: { dateTime?: string };
    end?: { dateTime?: string };
  }>('https://www.googleapis.com/calendar/v3/calendars/primary/events', {
    method: 'POST',
    body: JSON.stringify({
      summary: input.summary,
      description: input.description,
      location: input.location,
      start: { dateTime: new Date(input.startIso).toISOString() },
      end: { dateTime: new Date(input.endIso).toISOString() },
    }),
  });

  return {
    id: created.id,
    summary: created.summary || input.summary,
    description: created.description,
    location: created.location,
    htmlLink: created.htmlLink,
    start: created.start?.dateTime || input.startIso,
    end: created.end?.dateTime || input.endIso,
    source: 'google',
  };
}

export async function updateGoogleCalendarEvent(
  eventId: string,
  input: {
    summary: string;
    description?: string;
    location?: string;
    startIso: string;
    endIso: string;
  }
): Promise<CalendarEventItem> {
  const updated = await googleFetch<{
    id: string;
    summary?: string;
    description?: string;
    location?: string;
    htmlLink?: string;
    start?: { dateTime?: string };
    end?: { dateTime?: string };
  }>(
    `https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(eventId)}`,
    {
      method: 'PATCH',
      body: JSON.stringify({
        summary: input.summary,
        description: input.description ?? '',
        location: input.location ?? '',
        start: { dateTime: new Date(input.startIso).toISOString() },
        end: { dateTime: new Date(input.endIso).toISOString() },
      }),
    }
  );

  return {
    id: updated.id,
    summary: updated.summary || input.summary,
    description: updated.description,
    location: updated.location,
    htmlLink: updated.htmlLink,
    start: updated.start?.dateTime || input.startIso,
    end: updated.end?.dateTime || input.endIso,
    source: 'google',
  };
}

export async function deleteGoogleCalendarEvent(eventId: string): Promise<void> {
  await googleFetch(
    `https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(eventId)}`,
    { method: 'DELETE' }
  );
}

// --- Google Tasks v1 ---
export async function fetchGoogleTasks(): Promise<{ listId: string; tasks: TaskItem[] }> {
  const listsData = await googleFetch<{
    items?: Array<{ id: string; title: string }>;
  }>('https://tasks.googleapis.com/tasks/v1/users/@me/lists');

  const defaultListId = listsData.items?.[0]?.id || '@default';
  const tasksData = await googleFetch<{
    items?: Array<{
      id: string;
      title?: string;
      notes?: string;
      due?: string;
      status?: string;
    }>;
  }>(
    `https://tasks.googleapis.com/tasks/v1/lists/${encodeURIComponent(defaultListId)}/tasks?showCompleted=true&maxResults=30`
  );

  const tasks: TaskItem[] = (tasksData.items || [])
    .filter((t) => Boolean(t.title))
    .map((t) => ({
      id: t.id,
      listId: defaultListId,
      title: t.title || 'Untitled Task',
      notes: t.notes,
      due: t.due,
      completed: t.status === 'completed',
      source: 'google' as const,
    }));

  return { listId: defaultListId, tasks };
}

export async function createGoogleTask(
  listId: string,
  input: { title: string; notes?: string; due?: string }
): Promise<TaskItem> {
  const body: Record<string, string> = { title: input.title };
  if (input.notes) body.notes = input.notes;
  if (input.due) {
    const d = new Date(input.due);
    if (!Number.isNaN(d.getTime())) {
      body.due = d.toISOString();
    }
  }
  const created = await googleFetch<{
    id: string;
    title?: string;
    notes?: string;
    due?: string;
    status?: string;
  }>(`https://tasks.googleapis.com/tasks/v1/lists/${encodeURIComponent(listId)}/tasks`, {
    method: 'POST',
    body: JSON.stringify(body),
  });

  return {
    id: created.id,
    listId,
    title: created.title || input.title,
    notes: created.notes,
    due: created.due,
    completed: created.status === 'completed',
    source: 'google',
  };
}

export async function toggleGoogleTask(
  listId: string,
  taskId: string,
  completed: boolean
): Promise<void> {
  await googleFetch(
    `https://tasks.googleapis.com/tasks/v1/lists/${encodeURIComponent(listId)}/tasks/${encodeURIComponent(taskId)}`,
    {
      method: 'PATCH',
      body: JSON.stringify({
        status: completed ? 'completed' : 'needsAction',
        completed: completed ? new Date().toISOString() : null,
      }),
    }
  );
}

export async function deleteGoogleTask(listId: string, taskId: string): Promise<void> {
  await googleFetch(
    `https://tasks.googleapis.com/tasks/v1/lists/${encodeURIComponent(listId)}/tasks/${encodeURIComponent(taskId)}`,
    { method: 'DELETE' }
  );
}
