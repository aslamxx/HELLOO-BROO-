import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  User,
} from 'firebase/auth';
import { auth, authPersistenceReady } from './firebase';
import type {
  CalendarEventItem,
  GmailMessageItem,
  SheetTaskRow,
  TaskItem,
} from '../types/eon';

export const SCOPES = [
  'https://www.googleapis.com/auth/calendar.events',
  'https://www.googleapis.com/auth/tasks',
  'https://www.googleapis.com/auth/spreadsheets',
  'https://www.googleapis.com/auth/gmail.modify',
];

const provider = new GoogleAuthProvider();
for (const scope of SCOPES) {
  provider.addScope(scope);
}
provider.setCustomParameters({ prompt: 'select_account' });

// Strictly in-memory OAuth token caching (never localStorage or sessionStorage)
let isSigningIn = false;
let cachedAccessToken: string | null = null;

const WORKSPACE_CACHE_PREFIX = 'aeon_workspace_snapshot_v1_';

export interface WorkspaceSnapshotCache {
  events: CalendarEventItem[];
  tasks: TaskItem[];
  taskListId: string;
  gmailMessages: GmailMessageItem[];
  sheetRows: SheetTaskRow[];
  spreadsheetId: string | null;
  spreadsheetUrl: string | null;
  spreadsheetTitle: string | null;
  syncedAt: string;
}

export function saveWorkspaceSnapshotCache(
  uid: string,
  snapshot: WorkspaceSnapshotCache
): void {
  if (typeof window === 'undefined' || !uid) return;
  try {
    window.localStorage.setItem(
      `${WORKSPACE_CACHE_PREFIX}${uid}`,
      JSON.stringify(snapshot)
    );
  } catch {
    // ignore storage quota errors
  }
}

export function loadWorkspaceSnapshotCache(uid: string): WorkspaceSnapshotCache | null {
  if (typeof window === 'undefined' || !uid) return null;
  try {
    const raw = window.localStorage.getItem(`${WORKSPACE_CACHE_PREFIX}${uid}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<WorkspaceSnapshotCache>;
    if (!parsed || typeof parsed !== 'object') return null;
    return {
      events: Array.isArray(parsed.events) ? parsed.events : [],
      tasks: Array.isArray(parsed.tasks) ? parsed.tasks : [],
      taskListId: typeof parsed.taskListId === 'string' ? parsed.taskListId : '@default',
      gmailMessages: Array.isArray(parsed.gmailMessages) ? parsed.gmailMessages : [],
      sheetRows: Array.isArray(parsed.sheetRows) ? parsed.sheetRows : [],
      spreadsheetId: typeof parsed.spreadsheetId === 'string' ? parsed.spreadsheetId : null,
      spreadsheetUrl: typeof parsed.spreadsheetUrl === 'string' ? parsed.spreadsheetUrl : null,
      spreadsheetTitle: typeof parsed.spreadsheetTitle === 'string' ? parsed.spreadsheetTitle : null,
      syncedAt: typeof parsed.syncedAt === 'string' ? parsed.syncedAt : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export function clearWorkspaceSnapshotCache(uid?: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (uid) {
      window.localStorage.removeItem(`${WORKSPACE_CACHE_PREFIX}${uid}`);
    }
  } catch {
    // ignore storage errors
  }
}

export const initGoogleAuth = (
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: () => void,
  onFirebaseUserChange?: (user: User | null) => void
) => {
  let active = true;
  let hydrated = false;

  void authPersistenceReady.then(() => {
    hydrated = true;
  });

  const unsub = onAuthStateChanged(auth, (user: User | null) => {
    if (!active) return;
    if (!user && !hydrated) return;
    onFirebaseUserChange?.(user);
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

  return () => {
    active = false;
    unsub();
  };
};

export const signInWithGoogleWorkspace = async (): Promise<{
  user: User;
  accessToken: string;
}> => {
  try {
    isSigningIn = true;
    await authPersistenceReady;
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
  const uid = auth.currentUser?.uid;
  clearWorkspaceSnapshotCache(uid);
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

// --- Google Sheets v4 (Daily Task & Problem-Solving Log) ---

/** Extract a clean spreadsheet ID from either a full Google Sheets URL or raw ID */
export function extractSpreadsheetId(input: string): string {
  const trimmed = input.trim();
  const match = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  return match ? match[1] : trimmed;
}

function escapeSheetTitle(title: string): string {
  return `'${title.replace(/'/g, "''")}'`;
}

async function getSpreadsheetMeta(spreadsheetId: string): Promise<{
  spreadsheetId: string;
  spreadsheetUrl: string;
  title: string;
  firstSheetTitle: string;
}> {
  const meta = await googleFetch<{
    spreadsheetId: string;
    spreadsheetUrl?: string;
    properties?: { title?: string };
    sheets?: Array<{ properties?: { title?: string } }>;
  }>(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      spreadsheetId
    )}?fields=spreadsheetId,spreadsheetUrl,properties.title,sheets.properties.title`
  );
  const firstSheetTitle = meta.sheets?.[0]?.properties?.title || 'Daily Tasks';
  return {
    spreadsheetId: meta.spreadsheetId,
    spreadsheetUrl:
      meta.spreadsheetUrl ||
      `https://docs.google.com/spreadsheets/d/${encodeURIComponent(meta.spreadsheetId)}/edit`,
    title: meta.properties?.title || 'EON Daily Tasks',
    firstSheetTitle,
  };
}

export async function createDailyTaskSpreadsheet(
  title = 'EON — Daily Tasks Log'
): Promise<{
  spreadsheetId: string;
  spreadsheetUrl: string;
  sheetTitle: string;
  spreadsheetTitle: string;
}> {
  const sheetTitle = 'Daily Tasks';
  const created = await googleFetch<{
    spreadsheetId: string;
    spreadsheetUrl?: string;
    properties?: { title?: string };
    sheets?: Array<{ properties?: { title?: string } }>;
  }>('https://sheets.googleapis.com/v4/spreadsheets', {
    method: 'POST',
    body: JSON.stringify({
      properties: { title },
      sheets: [
        {
          properties: {
            title: sheetTitle,
            gridProperties: { frozenRowCount: 1 },
          },
        },
      ],
    }),
  });

  const resolvedTab = created.sheets?.[0]?.properties?.title || sheetTitle;
  const headerRange = encodeURIComponent(`${escapeSheetTitle(resolvedTab)}!A1:F1`);

  await googleFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      created.spreadsheetId
    )}/values/${headerRange}?valueInputOption=USER_ENTERED`,
    {
      method: 'PUT',
      body: JSON.stringify({
        values: [['Date', 'Task', 'Category', 'Priority', 'Status', 'Notes']],
      }),
    }
  );

  return {
    spreadsheetId: created.spreadsheetId,
    spreadsheetUrl:
      created.spreadsheetUrl ||
      `https://docs.google.com/spreadsheets/d/${encodeURIComponent(created.spreadsheetId)}/edit`,
    sheetTitle: resolvedTab,
    spreadsheetTitle: created.properties?.title || title,
  };
}

export async function fetchSheetTasks(spreadsheetId: string): Promise<{
  spreadsheetId: string;
  spreadsheetUrl: string;
  spreadsheetTitle: string;
  sheetTitle: string;
  rows: SheetTaskRow[];
}> {
  const meta = await getSpreadsheetMeta(spreadsheetId);
  const range = encodeURIComponent(`${escapeSheetTitle(meta.firstSheetTitle)}!A2:F200`);
  const data = await googleFetch<{ values?: string[][] }>(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      spreadsheetId
    )}/values/${range}`
  );

  const rows: SheetTaskRow[] = (data.values || [])
    .map((cols, idx) => {
      const date = (cols[0] || '').trim();
      const task = (cols[1] || '').trim();
      const category = (cols[2] || 'General').trim() || 'General';
      const rawPrio = (cols[3] || 'Medium').trim().toLowerCase();
      const priority: 'Low' | 'Medium' | 'High' =
        rawPrio === 'high' ? 'High' : rawPrio === 'low' ? 'Low' : 'Medium';
      const rawStatus = (cols[4] || 'Pending').trim().toLowerCase();
      const status: 'Pending' | 'Done' =
        rawStatus === 'done' || rawStatus === 'completed' ? 'Done' : 'Pending';
      const notes = (cols[5] || '').trim() || undefined;
      return {
        rowNumber: idx + 2,
        date: date || new Date().toISOString().slice(0, 10),
        task,
        category,
        priority,
        status,
        notes,
        source: 'google_sheets' as const,
      };
    })
    .filter((r) => Boolean(r.task));

  return {
    spreadsheetId: meta.spreadsheetId,
    spreadsheetUrl: meta.spreadsheetUrl,
    spreadsheetTitle: meta.title,
    sheetTitle: meta.firstSheetTitle,
    rows,
  };
}

export async function appendSheetTaskRow(
  spreadsheetId: string,
  input: {
    date?: string;
    task: string;
    category?: string;
    priority?: 'Low' | 'Medium' | 'High';
    status?: 'Pending' | 'Done';
    notes?: string;
  }
): Promise<SheetTaskRow> {
  const meta = await getSpreadsheetMeta(spreadsheetId);
  const range = encodeURIComponent(`${escapeSheetTitle(meta.firstSheetTitle)}!A:F`);
  const dateStr = input.date || new Date().toISOString().slice(0, 10);
  const category = input.category?.trim() || 'Daily';
  const priority = input.priority || 'Medium';
  const status = input.status || 'Pending';
  const notes = input.notes?.trim() || '';

  const resp = await googleFetch<{ updates?: { updatedRange?: string } }>(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      spreadsheetId
    )}/values/${range}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
    {
      method: 'POST',
      body: JSON.stringify({
        values: [[dateStr, input.task.trim(), category, priority, status, notes]],
      }),
    }
  );

  const rangeMatch = resp.updates?.updatedRange?.match(/!A(\d+)/);
  const rowNumber = rangeMatch ? Number(rangeMatch[1]) : 2;

  return {
    rowNumber,
    date: dateStr,
    task: input.task.trim(),
    category,
    priority,
    status,
    notes: notes || undefined,
    source: 'google_sheets',
  };
}

export async function updateSheetTaskStatus(
  spreadsheetId: string,
  rowNumber: number,
  status: 'Pending' | 'Done'
): Promise<void> {
  const meta = await getSpreadsheetMeta(spreadsheetId);
  const range = encodeURIComponent(`${escapeSheetTitle(meta.firstSheetTitle)}!E${rowNumber}`);
  await googleFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      spreadsheetId
    )}/values/${range}?valueInputOption=USER_ENTERED`,
    {
      method: 'PUT',
      body: JSON.stringify({
        values: [[status]],
      }),
    }
  );
}

// --- Gmail API v1 (Read, Search, Send, Modify Labels & Trash) ---

interface GmailPayloadPart {
  mimeType?: string;
  body?: { data?: string };
  parts?: GmailPayloadPart[];
  headers?: Array<{ name: string; value: string }>;
}

function decodeBase64Url(input?: string): string {
  if (!input) return '';
  try {
    const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
    const padLen = (4 - (normalized.length % 4)) % 4;
    const padded = normalized + '='.repeat(padLen);
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder('utf-8').decode(bytes);
  } catch {
    return '';
  }
}

function encodeBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function stripHtmlToPlainText(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|li|tr|h[1-6])>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function extractGmailBodyText(payload?: GmailPayloadPart): string {
  if (!payload) return '';
  if (payload.mimeType === 'text/plain' && payload.body?.data) {
    return decodeBase64Url(payload.body.data).trim();
  }
  if (payload.parts && payload.parts.length > 0) {
    for (const part of payload.parts) {
      if (part.mimeType === 'text/plain' && part.body?.data) {
        const text = decodeBase64Url(part.body.data).trim();
        if (text) return text;
      }
    }
    for (const part of payload.parts) {
      const nested = extractGmailBodyText(part);
      if (nested) return nested;
    }
  }
  if (payload.mimeType === 'text/html' && payload.body?.data) {
    return stripHtmlToPlainText(decodeBase64Url(payload.body.data));
  }
  if (payload.body?.data) {
    return decodeBase64Url(payload.body.data).trim();
  }
  return '';
}

function getHeaderValue(
  headers: Array<{ name: string; value: string }> | undefined,
  name: string
): string {
  if (!headers) return '';
  const target = name.toLowerCase();
  return headers.find((h) => h.name.toLowerCase() === target)?.value || '';
}

export async function fetchGmailMessages(
  query = '',
  maxResults = 18
): Promise<GmailMessageItem[]> {
  const params = new URLSearchParams({
    maxResults: String(maxResults),
  });
  if (query.trim()) {
    params.set('q', query.trim());
  }

  const listData = await googleFetch<{
    messages?: Array<{ id: string; threadId: string }>;
  }>(`https://gmail.googleapis.com/gmail/v1/users/me/messages?${params.toString()}`);

  const refs = listData.messages || [];
  if (refs.length === 0) return [];

  const detailed = await Promise.all(
    refs.slice(0, maxResults).map(async (ref) => {
      const msg = await googleFetch<{
        id: string;
        threadId: string;
        snippet?: string;
        labelIds?: string[];
        internalDate?: string;
        payload?: GmailPayloadPart;
      }>(
        `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(
          ref.id
        )}?format=full`
      );

      const headers = msg.payload?.headers;
      const from = getHeaderValue(headers, 'From') || 'Unknown Sender';
      const to = getHeaderValue(headers, 'To') || '';
      const subject = getHeaderValue(headers, 'Subject') || '(No Subject)';
      const dateHeader = getHeaderValue(headers, 'Date');
      const isoDate =
        dateHeader && !Number.isNaN(new Date(dateHeader).getTime())
          ? new Date(dateHeader).toISOString()
          : msg.internalDate
            ? new Date(Number(msg.internalDate)).toISOString()
            : new Date().toISOString();
      const labelIds = msg.labelIds || [];
      const bodyText = extractGmailBodyText(msg.payload) || msg.snippet || '';

      return {
        id: msg.id,
        threadId: msg.threadId,
        from,
        to,
        subject,
        date: isoDate,
        snippet: msg.snippet || bodyText.slice(0, 140),
        bodyText,
        isUnread: labelIds.includes('UNREAD'),
        isStarred: labelIds.includes('STARRED'),
        labelIds,
        source: 'gmail' as const,
      };
    })
  );

  return detailed;
}

export async function sendGmailMessage(input: {
  to: string;
  subject: string;
  body: string;
  threadId?: string;
}): Promise<{ id: string; threadId?: string }> {
  const safeTo = input.to.replace(/[\r\n]+/g, ' ').trim();
  const safeSubject = input.subject.replace(/[\r\n]+/g, ' ').trim();
  const mimeLines = [
    `To: ${safeTo}`,
    `Subject: =?UTF-8?B?${btoa(unescape(encodeURIComponent(safeSubject)))}?=`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset="UTF-8"',
    'Content-Transfer-Encoding: 8bit',
    '',
    input.body.trim(),
  ];

  const raw = encodeBase64Url(mimeLines.join('\r\n'));
  const payload: Record<string, string> = { raw };
  if (input.threadId) {
    payload.threadId = input.threadId;
  }

  return await googleFetch<{ id: string; threadId?: string }>(
    'https://gmail.googleapis.com/gmail/v1/users/me/messages/send',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    }
  );
}

export async function modifyGmailMessageLabels(
  messageId: string,
  addLabelIds: string[],
  removeLabelIds: string[]
): Promise<void> {
  await googleFetch(
    `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(
      messageId
    )}/modify`,
    {
      method: 'POST',
      body: JSON.stringify({
        addLabelIds,
        removeLabelIds,
      }),
    }
  );
}

export async function trashGmailMessage(messageId: string): Promise<void> {
  await googleFetch(
    `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(
      messageId
    )}/trash`,
    {
      method: 'POST',
    }
  );
}
