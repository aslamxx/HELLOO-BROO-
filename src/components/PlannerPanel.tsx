import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  Check,
  CheckSquare,
  ExternalLink,
  FilePlus2,
  Filter,
  Link2,
  LogOut,
  Pencil,
  Plus,
  RefreshCw,
  Table2,
  Trash2,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type {
  CalendarEventItem,
  PendingWorkspaceMutation,
  SheetTaskRow,
  TaskItem,
} from '../types/eon';

export type PlannerTabId = 'sheets' | 'tasks' | 'calendar';

interface PlannerPanelProps {
  user: User | null;
  googleConnected: boolean;
  authLoading: boolean;
  syncing: boolean;
  error: string | null;
  initialTab?: PlannerTabId;
  spreadsheetId: string | null;
  spreadsheetUrl: string | null;
  spreadsheetTitle: string | null;
  sheetRows: SheetTaskRow[];
  events: CalendarEventItem[];
  tasks: TaskItem[];
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onRefresh: () => Promise<void>;
  onConnectExistingSheet: (idOrUrl: string) => Promise<void>;
  onStageMutation: (mutation: Omit<PendingWorkspaceMutation, 'id'>) => void;
  onClose: () => void;
}

function formatEventRange(startIso: string, endIso: string): string {
  try {
    const start = new Date(startIso);
    const end = new Date(endIso);
    const datePart = start.toLocaleDateString(undefined, {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    });
    const startTime = start.toLocaleTimeString(undefined, {
      hour: 'numeric',
      minute: '2-digit',
    });
    const endTime = end.toLocaleTimeString(undefined, {
      hour: 'numeric',
      minute: '2-digit',
    });
    return `${datePart} · ${startTime} – ${endTime}`;
  } catch {
    return startIso;
  }
}

const SHEET_CATEGORIES = ['Work', 'Personal', 'Urgent', 'Study', 'Errands', 'Health'] as const;
const SHEET_PRIORITIES: Array<SheetTaskRow['priority']> = ['Low', 'Medium', 'High'];

function matchesSheetCategory(row: SheetTaskRow, filter: string): boolean {
  if (filter === 'All') return true;
  const target = filter.trim().toLowerCase();
  const rowCat = (row.category || '').trim().toLowerCase();
  if (target === 'urgent') {
    return rowCat === 'urgent' || row.priority === 'High';
  }
  return rowCat === target;
}

function matchesTaskCategory(task: TaskItem, filter: string): boolean {
  if (filter === 'All') return true;
  const target = filter.trim().toLowerCase();
  const haystack = `${task.title} ${task.notes || ''}`.toLowerCase();
  if (target === 'urgent') {
    return haystack.includes('urgent') || haystack.includes('high');
  }
  return haystack.includes(target);
}

export const PlannerPanel: React.FC<PlannerPanelProps> = ({
  user,
  googleConnected,
  authLoading,
  syncing,
  error,
  initialTab = 'sheets',
  spreadsheetId,
  spreadsheetUrl,
  spreadsheetTitle,
  sheetRows,
  events,
  tasks,
  onSignIn,
  onSignOut,
  onRefresh,
  onConnectExistingSheet,
  onStageMutation,
  onClose,
}) => {
  const [tab, setTab] = useState<PlannerTabId>(initialTab);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  // Google Sheets Daily Task Logger state
  const [sheetTaskText, setSheetTaskText] = useState('');
  const [sheetCategory, setSheetCategory] = useState<string>('Work');
  const [sheetPriority, setSheetPriority] = useState<SheetTaskRow['priority']>('Medium');
  const [sheetNotes, setSheetNotes] = useState('');
  const [alsoAddGoogleTask, setAlsoAddGoogleTask] = useState(true);
  const [connectSheetInput, setConnectSheetInput] = useState('');
  const [connectingSheet, setConnectingSheet] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState<string>('All');

  const filterCategories = useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = [];
    const addUnique = (label: string) => {
      const cleaned = label.trim();
      if (!cleaned) return;
      const key = cleaned.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        list.push(cleaned);
      }
    };
    SHEET_CATEGORIES.forEach(addUnique);
    sheetRows.forEach((row) => addUnique(row.category));
    return list;
  }, [sheetRows]);

  const filteredSheetRows = useMemo(
    () => sheetRows.filter((row) => matchesSheetCategory(row, categoryFilter)),
    [sheetRows, categoryFilter]
  );

  const filteredTasks = useMemo(
    () => tasks.filter((task) => matchesTaskCategory(task, categoryFilter)),
    [tasks, categoryFilter]
  );

  // Tasks state
  const [taskTitle, setTaskTitle] = useState('');
  const [taskNotes, setTaskNotes] = useState('');
  const [taskDue, setTaskDue] = useState('');

  // Calendar state
  const [eventSummary, setEventSummary] = useState('');
  const [eventDateTime, setEventDateTime] = useState(() => {
    const next = new Date(Date.now() + 3600_000);
    next.setMinutes(0, 0, 0);
    return new Date(next.getTime() - next.getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 16);
  });
  const [eventDuration, setEventDuration] = useState(45);
  const [eventLocation, setEventLocation] = useState('');

  // Inline Calendar Event Edit state
  const [editingEventId, setEditingEventId] = useState<string | null>(null);
  const [editSummary, setEditSummary] = useState('');
  const [editDateTime, setEditDateTime] = useState('');
  const [editDuration, setEditDuration] = useState(45);
  const [editLocation, setEditLocation] = useState('');

  const toLocalDateTimeInput = (iso: string) => {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  };

  const handleLogSheetTaskSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = sheetTaskText.trim();
    if (!cleaned) return;

    onStageMutation({
      type: 'log_sheet_task',
      title: googleConnected ? 'Save Task to Google Sheets?' : 'Add Daily Task to Preview Log?',
      targetName: cleaned,
      description: googleConnected
        ? `Append "${cleaned}" (${sheetCategory} · ${sheetPriority} priority) to ${
            spreadsheetTitle || 'your new HELLO EON Daily Tasks Sheet'
          }${alsoAddGoogleTask ? ' and also add it to Google Tasks' : ''}.`
        : `Add "${cleaned}" (${sheetCategory} · ${sheetPriority} priority) to your local preview table. Sign in with Google above to save directly to Google Sheets.`,
      requiresGoogleAuth: googleConnected,
      payload: {
        task: cleaned,
        category: sheetCategory,
        priority: sheetPriority,
        notes: sheetNotes.trim(),
        alsoAddGoogleTask: googleConnected && alsoAddGoogleTask,
      },
    });
    setSheetTaskText('');
    setSheetNotes('');
  };

  const handleCreateNewSheet = () => {
    onStageMutation({
      type: 'create_sheet',
      title: 'Create New Google Sheet?',
      targetName: 'HELLO EON — Daily Tasks',
      description:
        'Create a new spreadsheet in your Google Drive with columns: Date, Task, Category, Priority, Status, and Notes.',
      requiresGoogleAuth: true,
      payload: {
        title: 'HELLO EON — Daily Tasks',
      },
    });
  };

  const handleConnectSheetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!connectSheetInput.trim() || connectingSheet) return;
    setConnectingSheet(true);
    try {
      await onConnectExistingSheet(connectSheetInput.trim());
      setConnectSheetInput('');
    } finally {
      setConnectingSheet(false);
    }
  };

  const beginEditEvent = (ev: CalendarEventItem) => {
    setEditingEventId(ev.id);
    setEditSummary(ev.summary);
    setEditDateTime(toLocalDateTimeInput(ev.start));
    const diffMins = Math.round(
      (new Date(ev.end).getTime() - new Date(ev.start).getTime()) / 60_000
    );
    setEditDuration(diffMins > 0 && diffMins <= 240 ? diffMins : 45);
    setEditLocation(ev.location || '');
  };

  const handleSaveEditedEvent = (e: React.FormEvent, ev: CalendarEventItem) => {
    e.preventDefault();
    if (!editSummary.trim() || !editDateTime) return;
    const start = new Date(editDateTime);
    const end = new Date(start.getTime() + editDuration * 60_000);
    onStageMutation({
      type: 'update_event',
      title: ev.source === 'google' ? 'Update Google Calendar Event?' : 'Update Schedule Item?',
      targetName: editSummary.trim(),
      description: `${formatEventRange(start.toISOString(), end.toISOString())}${
        editLocation.trim() ? ` · ${editLocation.trim()}` : ''
      }`,
      requiresGoogleAuth: ev.source === 'google',
      payload: {
        eventId: ev.id,
        source: ev.source,
        summary: editSummary.trim(),
        startIso: start.toISOString(),
        endIso: end.toISOString(),
        location: editLocation.trim() || undefined,
        description: ev.description,
      },
    });
    setEditingEventId(null);
  };

  const handleAddTaskSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskTitle.trim()) return;
    onStageMutation({
      type: 'create_task',
      title: googleConnected ? 'Add Google Task?' : 'Add Daily Task?',
      targetName: taskTitle.trim(),
      description: googleConnected
        ? `Create "${taskTitle.trim()}" in your Google Tasks list${taskDue ? ` (due ${taskDue})` : ''}.`
        : `Add "${taskTitle.trim()}" to your local task list.`,
      requiresGoogleAuth: googleConnected,
      payload: {
        title: taskTitle.trim(),
        notes: taskNotes.trim() || undefined,
        due: taskDue || undefined,
      },
    });
    setTaskTitle('');
    setTaskNotes('');
    setTaskDue('');
  };

  const handleAddEventSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!eventSummary.trim() || !eventDateTime) return;
    const start = new Date(eventDateTime);
    const end = new Date(start.getTime() + eventDuration * 60_000);
    onStageMutation({
      type: 'create_event',
      title: googleConnected ? 'Create Google Calendar Event?' : 'Add Calendar Event?',
      targetName: eventSummary.trim(),
      description: `${formatEventRange(start.toISOString(), end.toISOString())}${
        eventLocation.trim() ? ` · ${eventLocation.trim()}` : ''
      }`,
      requiresGoogleAuth: googleConnected,
      payload: {
        summary: eventSummary.trim(),
        startIso: start.toISOString(),
        endIso: end.toISOString(),
        location: eventLocation.trim() || undefined,
      },
    });
    setEventSummary('');
    setEventLocation('');
  };

  return (
    <section className="absolute inset-0 z-20 bg-[#060609] overflow-hidden flex flex-col uai-page-enter">
      {/* Animated Pink-Orchid Atmospheric Backdrop */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div
          className="absolute -top-28 -right-20 h-[440px] w-[440px] rounded-full uai-orb-float"
          style={{
            background:
              'radial-gradient(circle, rgba(236, 72, 153, 0.24) 0%, rgba(168, 85, 247, 0.08) 46%, transparent 72%)',
          }}
        />
        <div
          className="absolute -bottom-32 -left-20 h-[460px] w-[460px] rounded-full uai-orb-float-delayed"
          style={{
            background:
              'radial-gradient(circle, rgba(217, 70, 239, 0.22) 0%, rgba(76, 29, 149, 0.08) 50%, transparent 74%)',
          }}
        />
        <div className="absolute inset-0 uai-grid-overlay opacity-70" />
      </div>

      {/* Full-Page Workspace Container */}
      <div className="relative z-10 flex-1 min-h-0 flex flex-col max-w-6xl w-full mx-auto px-4 sm:px-8 py-5">
        <div className="flex-1 min-h-0 rounded-2xl uai-panel-strong flex flex-col overflow-hidden">
          {/* Animated Hero Header */}
          <div
            className="relative px-5 sm:px-7 py-4 border-b border-[rgba(244,114,182,0.22)] flex items-center justify-between gap-3 overflow-hidden"
            style={{
              background:
                'radial-gradient(60% 150% at 0% 0%, rgba(236, 72, 153, 0.26) 0%, rgba(76, 29, 149, 0.14) 45%, rgba(17, 17, 24, 0) 76%)',
            }}
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute right-6 top-1/2 -translate-y-1/2 opacity-25 hidden sm:block"
            >
              <svg width="112" height="112" viewBox="0 0 112 112" fill="none">
                <g className="uai-orbit-spin" style={{ transformOrigin: '56px 56px' }}>
                  <circle cx="56" cy="56" r="44" stroke="#F472B6" strokeWidth="1" strokeDasharray="8 8" />
                  <circle cx="100" cy="56" r="2.8" fill="#F472B6" />
                </g>
                <g className="uai-orbit-spin-reverse" style={{ transformOrigin: '56px 56px' }}>
                  <circle cx="56" cy="56" r="30" stroke="#E879F9" strokeWidth="1" strokeDasharray="14 10" />
                </g>
              </svg>
            </div>

            <div className="relative z-10 flex items-center gap-3.5 min-w-0">
              <button
                type="button"
                onClick={onClose}
                aria-label="Back to 3D Stage"
                title="Back to 3D Stage"
                className="h-10 w-10 rounded-xl bg-[#0B0912] border border-[rgba(244,114,182,0.3)] text-[#F8E7FA] hover:border-[#F472B6] hover:text-[#F472B6] flex items-center justify-center transition-colors shrink-0"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <div className="min-w-0">
                <div className="font-mono text-[10px] tracking-[0.18em] uppercase text-[#F472B6]">
                  Neural Planner · Workspace Hub
                </div>
                <h2 className="font-display text-xl font-semibold text-[#FFF5FC] flex items-center gap-2 mt-0.5 truncate">
                  <Table2 className="w-5 h-5 text-[#F472B6] shrink-0" />
                  Daily Tasks, Google Sheets &amp; Calendar
                </h2>
                <p className="text-xs text-[#C7C3D8] mt-0.5 truncate">
                  {googleConnected
                    ? `Synced with Google Workspace · ${user?.email || 'Signed in'}`
                    : 'Connect Google to save tasks directly to Sheets, Tasks, and Calendar'}
                </p>
              </div>
            </div>
          </div>

          {/* Google Workspace Auth Strip */}
          <div className="px-5 sm:px-7 py-3 bg-[#0B0B11] border-b border-[rgba(244,114,182,0.16)] flex flex-wrap items-center justify-between gap-3">
        {!googleConnected ? (
          <>
            <div className="text-xs text-[#C7C3D8] max-w-[270px] leading-snug">
              Connect Google once to sync Sheets, Tasks, and Calendar.
            </div>
            <button
              type="button"
              onClick={onSignIn}
              disabled={authLoading}
              className="gsi-material-button shrink-0"
            >
              <div className="gsi-material-button-icon">
                <svg
                  version="1.1"
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 48 48"
                  style={{ display: 'block' }}
                >
                  <path
                    fill="#EA4335"
                    d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                  />
                  <path
                    fill="#4285F4"
                    d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                  />
                  <path
                    fill="#34A853"
                    d="M24 48c6.48 0 11.93-2.13 15.89-5.81l7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                  />
                  <path fill="none" d="M0 0h48v48H0z" />
                </svg>
              </div>
              <span className="gsi-material-button-contents">
                {authLoading ? 'Connecting...' : 'Sign in with Google'}
              </span>
            </button>
          </>
        ) : (
          <>
            <div className="font-mono text-[11px] text-[#F5F3FF]">
              SYNCED · {sheetRows.length} rows · {tasks.length} tasks · {events.length} events
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onRefresh}
                disabled={syncing}
                title="Refresh Google Sheets, Tasks, and Calendar"
                className="px-3 py-1.5 rounded-md bg-[#060609] hover:border-[#E879F9] border border-[rgba(217,70,239,0.24)] text-xs text-[#F5F3FF] flex items-center gap-1.5 transition-colors"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
                Refresh
              </button>
              <button
                type="button"
                onClick={onSignOut}
                title="Sign out of Google"
                className="px-3 py-1.5 rounded-md bg-[#060609] hover:border-[#E879F9] border border-[rgba(217,70,239,0.24)] text-xs text-[#C7C3D8] hover:text-[#F5F3FF] flex items-center gap-1.5 transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign Out
              </button>
            </div>
          </>
        )}
      </div>

      {error && (
        <div className="px-5 py-2.5 bg-[#F43F5E]/15 border-b border-[#F43F5E]/30 text-xs text-[#FDA4AF]">
          {error}
        </div>
      )}

      {/* 3 Clear Segmented Tabs */}
      <div className="px-5 pt-3.5 flex items-center gap-2">
        <div className="flex items-center gap-1 bg-[#060609] p-1 rounded-lg border border-[rgba(217,70,239,0.18)] w-full">
          <button
            type="button"
            onClick={() => setTab('sheets')}
            className={`flex-1 py-1.5 text-xs font-semibold rounded-md flex items-center justify-center gap-1.5 transition-colors ${
              tab === 'sheets'
                ? 'bg-gradient-to-r from-[#A855F7]/32 to-[#D946EF]/32 text-[#F5F3FF] border border-[#E879F9]/50'
                : 'text-[#B8B0CE] hover:text-[#E879F9] border border-transparent'
            }`}
          >
            <Table2 className="w-3.5 h-3.5" />
            Sheets ({sheetRows.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('tasks')}
            className={`flex-1 py-1.5 text-xs font-semibold rounded-md flex items-center justify-center gap-1.5 transition-colors ${
              tab === 'tasks'
                ? 'bg-gradient-to-r from-[#A855F7]/32 to-[#D946EF]/32 text-[#F5F3FF] border border-[#E879F9]/50'
                : 'text-[#B8B0CE] hover:text-[#E879F9] border border-transparent'
            }`}
          >
            <CheckSquare className="w-3.5 h-3.5" />
            Tasks ({tasks.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('calendar')}
            className={`flex-1 py-1.5 text-xs font-semibold rounded-md flex items-center justify-center gap-1.5 transition-colors ${
              tab === 'calendar'
                ? 'bg-gradient-to-r from-[#A855F7]/32 to-[#D946EF]/32 text-[#F5F3FF] border border-[#E879F9]/50'
                : 'text-[#B8B0CE] hover:text-[#E879F9] border border-transparent'
            }`}
          >
            <Calendar className="w-3.5 h-3.5" />
            Calendar ({events.length})
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 overflow-y-auto custom-scroll p-5 space-y-4">
        {tab === 'sheets' ? (
          <>
            {/* Connected Sheet Banner or Setup Box */}
            {googleConnected ? (
              spreadsheetId ? (
                <div className="p-3.5 rounded-lg bg-[#1F1233] border border-[rgba(217,70,239,0.34)] flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-[#E879F9]">
                      [ ACTIVE SHEET ]
                    </div>
                    <div className="text-sm font-semibold text-[#F5F3FF] truncate mt-0.5">
                      {spreadsheetTitle || 'HELLO EON — Daily Tasks'}
                    </div>
                  </div>
                  {spreadsheetUrl && (
                    <a
                      href={spreadsheetUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1.5 rounded-md uai-btn-primary text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                    >
                      Open Sheet
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              ) : (
                <div className="p-3.5 rounded-lg bg-[#0B0B11] border border-[rgba(217,70,239,0.26)] space-y-3">
                  <div>
                    <div className="text-xs font-semibold text-[#F5F3FF]">
                      Link a Google Sheet
                    </div>
                    <p className="text-[11px] text-[#C7C3D8] mt-0.5">
                      Create a task sheet in one click or paste an existing sheet URL.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleCreateNewSheet}
                    className="w-full py-2 px-3 rounded-md uai-btn-primary text-xs font-semibold flex items-center justify-center gap-1.5"
                  >
                    <FilePlus2 className="w-4 h-4" />
                    Create &ldquo;Daily Tasks&rdquo; Google Sheet
                  </button>
                  <form onSubmit={handleConnectSheetSubmit} className="flex items-center gap-2">
                    <input
                      type="text"
                      value={connectSheetInput}
                      onChange={(e) => setConnectSheetInput(e.target.value)}
                      placeholder="Paste Google Sheet URL or ID..."
                      className="flex-1 min-w-0 h-8 px-2.5 rounded-md bg-[#060609] border border-[rgba(217,70,239,0.22)] text-xs text-[#F5F3FF] focus:outline-none focus:border-[#E879F9]"
                    />
                    <button
                      type="submit"
                      disabled={!connectSheetInput.trim() || connectingSheet}
                      className="h-8 px-3 rounded-md bg-[#161422] hover:border-[#E879F9] disabled:opacity-50 border border-[rgba(217,70,239,0.25)] text-xs font-medium text-[#F5F3FF] flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors"
                    >
                      <Link2 className="w-3.5 h-3.5" />
                      {connectingSheet ? 'Linking...' : 'Connect'}
                    </button>
                  </form>
                </div>
              )
            ) : (
              <div className="p-3 rounded-lg bg-[#0B0B11] border border-[rgba(217,70,239,0.24)] text-xs text-[#C7C3D8]">
                <span className="font-mono text-[11px] text-[#E879F9] mr-1">[ PREVIEW ]</span>
                Log tasks locally now, or sign in with Google above to sync live to Sheets.
              </div>
            )}

            {/* Quick Note Down Daily Task Form */}
            <form
              onSubmit={handleLogSheetTaskSubmit}
              className="p-3.5 rounded-lg bg-[#0B0B11] border border-[rgba(217,70,239,0.18)] space-y-2.5"
            >
              <div className="font-mono text-[10px] tracking-[0.18em] uppercase text-[#E879F9]">
                [ NEW ROW ]
              </div>
              <input
                type="text"
                value={sheetTaskText}
                onChange={(e) => setSheetTaskText(e.target.value)}
                placeholder="Task title (e.g., Finalize proposal, pay bill)..."
                className="w-full h-9 px-3 rounded-md bg-[#060609] border border-[rgba(217,70,239,0.22)] text-xs text-[#F5F3FF] placeholder:text-[#8E87A8] focus:outline-none focus:border-[#E879F9]"
              />
              <div className="grid grid-cols-2 gap-2">
                <label className="space-y-1">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-[#9B95B3]">
                    Category
                  </span>
                  <select
                    value={sheetCategory}
                    onChange={(e) => setSheetCategory(e.target.value)}
                    className="w-full h-8 px-2 rounded-md bg-[#060609] border border-[rgba(217,70,239,0.22)] text-xs text-[#F5F3FF] focus:outline-none focus:border-[#E879F9]"
                  >
                    {SHEET_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-[#9B95B3]">
                    Priority
                  </span>
                  <select
                    value={sheetPriority}
                    onChange={(e) =>
                      setSheetPriority(e.target.value as SheetTaskRow['priority'])
                    }
                    className="w-full h-8 px-2 rounded-md bg-[#060609] border border-[rgba(217,70,239,0.22)] text-xs text-[#F5F3FF] focus:outline-none focus:border-[#E879F9]"
                  >
                    {SHEET_PRIORITIES.map((pri) => (
                      <option key={pri} value={pri}>
                        {pri}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={sheetNotes}
                  onChange={(e) => setSheetNotes(e.target.value)}
                  placeholder="Optional note..."
                  className="flex-1 min-w-0 h-8 px-2.5 rounded-md bg-[#060609] border border-[rgba(217,70,239,0.22)] text-xs text-[#F5F3FF] placeholder:text-[#8E87A8] focus:outline-none focus:border-[#E879F9]"
                />
                <button
                  type="submit"
                  disabled={!sheetTaskText.trim()}
                  className="h-8 px-3.5 rounded-md uai-btn-primary disabled:opacity-45 text-xs font-semibold flex items-center gap-1 whitespace-nowrap shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Save Row
                </button>
              </div>
              {googleConnected && (
                <label className="flex items-center gap-2 text-[11px] text-[#C7C3D8] cursor-pointer pt-0.5">
                  <input
                    type="checkbox"
                    checked={alsoAddGoogleTask}
                    onChange={(e) => setAlsoAddGoogleTask(e.target.checked)}
                    className="accent-[#D946EF]"
                  />
                  <span>Also add to Google Tasks</span>
                </label>
              )}
            </form>

            {/* Category Filter & Logged Rows List */}
            {sheetRows.length === 0 ? (
              <div className="text-center py-8 text-xs text-[#C7C3D8]">
                No tasks logged yet. Add one above or ask EON in chat.
              </div>
            ) : (
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-mono text-[11px] text-[#C7C3D8]">
                    {categoryFilter === 'All'
                      ? `LOGGED ROWS (${sheetRows.length})`
                      : `SHOWING ${filteredSheetRows.length}/${sheetRows.length} · ${categoryFilter.toUpperCase()}`}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <label
                      htmlFor="sheet-category-filter"
                      className="inline-flex items-center gap-1 text-[11px] text-[#C7C3D8]"
                    >
                      <Filter className="w-3 h-3 text-[#E879F9]" />
                      <span className="sr-only sm:not-sr-only">Filter:</span>
                    </label>
                    <select
                      id="sheet-category-filter"
                      aria-label="Filter daily tasks by category"
                      value={categoryFilter}
                      onChange={(e) => setCategoryFilter(e.target.value)}
                      className="h-7 px-2 rounded-md bg-[#060609] border border-[rgba(217,70,239,0.26)] text-xs text-[#F5F3FF] focus:outline-none focus:border-[#E879F9]"
                    >
                      <option value="All">All Categories ({sheetRows.length})</option>
                      {filterCategories.map((cat) => {
                        const count = sheetRows.filter((r) => matchesSheetCategory(r, cat)).length;
                        return (
                          <option key={cat} value={cat}>
                            {cat} ({count})
                          </option>
                        );
                      })}
                    </select>
                    {categoryFilter !== 'All' && (
                      <button
                        type="button"
                        onClick={() => setCategoryFilter('All')}
                        className="h-7 px-2 rounded-md bg-[#1B1329] hover:bg-[#281A3D] text-[11px] text-[#E879F9] transition-colors"
                      >
                        Reset
                      </button>
                    )}
                  </div>
                </div>

                {filteredSheetRows.length === 0 ? (
                  <div className="p-4 rounded-lg bg-[#0B0B11] border border-[rgba(217,70,239,0.18)] text-center space-y-2">
                    <p className="text-xs text-[#C7C3D8]">
                      No tasks found in <span className="text-[#F5F3FF] font-medium">{categoryFilter}</span>.
                    </p>
                    <button
                      type="button"
                      onClick={() => setCategoryFilter('All')}
                      className="px-3 py-1 rounded-md bg-[#A855F7]/20 hover:bg-[#A855F7]/30 border border-[#E879F9]/40 text-xs font-medium text-[#E879F9]"
                    >
                      Show All Categories
                    </button>
                  </div>
                ) : (
                  filteredSheetRows.map((row) => {
                    const isDone = row.status === 'Done';
                    const priorityColor =
                      row.priority === 'High'
                        ? 'text-[#FDA4AF] border-[#F43F5E]/40 bg-[#F43F5E]/10'
                        : row.priority === 'Medium'
                          ? 'text-[#F0ABFC] border-[#D946EF]/40 bg-[#D946EF]/10'
                          : 'text-[#C4B5FD] border-[#A855F7]/40 bg-[#A855F7]/10';
                    return (
                      <div
                        key={`${row.source}-${row.rowNumber}-${row.task}`}
                        className="p-3 rounded-lg bg-[#0B0B11] border border-white/10 hover:border-[rgba(217,70,239,0.28)] flex items-start justify-between gap-3 transition-colors"
                      >
                      <button
                        type="button"
                        onClick={() =>
                          onStageMutation({
                            type: 'update_sheet_task_status',
                            title: isDone ? 'Mark Sheet Task Pending?' : 'Mark Sheet Task Done?',
                            targetName: row.task,
                            description: `Update status in row ${row.rowNumber} from "${row.status}" to "${
                              isDone ? 'Pending' : 'Done'
                            }".`,
                            requiresGoogleAuth: row.source === 'google_sheets',
                            payload: {
                              rowNumber: row.rowNumber,
                              status: isDone ? 'Pending' : 'Done',
                              source: row.source,
                            },
                          })
                        }
                        className="flex items-start gap-2.5 text-left flex-1 min-w-0"
                      >
                        <span
                          className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                            isDone
                              ? 'bg-[#D946EF] border-[#E879F9] text-white'
                              : 'border-[#E879F9]/60'
                          }`}
                        >
                          {isDone && <Check className="w-3 h-3" />}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div
                            className={`text-sm font-medium ${
                              isDone ? 'line-through text-[#9B95B3]' : 'text-[#F5F3FF]'
                            }`}
                          >
                            {row.task}
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px]">
                            <span className="px-1.5 py-0.5 rounded bg-white/5 border border-white/10 text-[#E4DFF2]">
                              {row.category}
                            </span>
                            <span className={`px-1.5 py-0.5 rounded border ${priorityColor}`}>
                              {row.priority}
                            </span>
                            <span className="text-[#9B95B3] font-mono-tabular">{row.date}</span>
                          </div>
                          {row.notes && (
                            <p className="text-xs text-[#C7C3D8] mt-1">{row.notes}</p>
                          )}
                        </div>
                      </button>
                      <span
                        className={`font-mono text-[10px] font-semibold px-2 py-0.5 rounded shrink-0 ${
                          isDone
                            ? 'bg-[#D946EF]/18 text-[#E879F9]'
                            : 'bg-white/5 text-[#C7C3D8]'
                        }`}
                      >
                        {row.status}
                      </span>
                      </div>
                    );
                  })
                )}
              </div>
            )}
          </>
        ) : tab === 'tasks' ? (
          <>
            <form
              onSubmit={handleAddTaskSubmit}
              className="p-3.5 rounded-lg bg-[#0B0B11] border border-[rgba(217,70,239,0.18)] space-y-2.5"
            >
              <div className="font-mono text-[10px] tracking-[0.18em] uppercase text-[#E879F9]">
                [ NEW TASK ]
              </div>
              <input
                type="text"
                value={taskTitle}
                onChange={(e) => setTaskTitle(e.target.value)}
                placeholder="What needs to be accomplished?"
                className="w-full h-9 px-3 rounded-md bg-[#060609] border border-[rgba(217,70,239,0.22)] text-xs text-[#F5F3FF] placeholder:text-[#8E87A8] focus:outline-none focus:border-[#E879F9]"
              />
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={taskNotes}
                  onChange={(e) => setTaskNotes(e.target.value)}
                  placeholder="Optional notes"
                  className="flex-1 min-w-0 h-8 px-2.5 rounded-md bg-[#060609] border border-[rgba(217,70,239,0.22)] text-xs text-[#F5F3FF] placeholder:text-[#8E87A8] focus:outline-none focus:border-[#E879F9]"
                />
                <input
                  type="date"
                  value={taskDue}
                  onChange={(e) => setTaskDue(e.target.value)}
                  className="h-8 px-2 rounded-md bg-[#060609] border border-[rgba(217,70,239,0.22)] text-xs text-[#F5F3FF] font-mono-tabular focus:outline-none focus:border-[#E879F9]"
                />
                <button
                  type="submit"
                  disabled={!taskTitle.trim()}
                  className="h-8 px-3 rounded-md uai-btn-primary disabled:opacity-45 text-xs font-semibold flex items-center gap-1 whitespace-nowrap shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add
                </button>
              </div>
            </form>

            {tasks.length === 0 ? (
              <div className="text-center py-8 text-xs text-[#C7C3D8]">
                No tasks yet. Add one above or ask EON by chat or voice.
              </div>
            ) : (
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-mono text-[11px] text-[#C7C3D8]">
                    {categoryFilter === 'All'
                      ? `CHECKLIST (${tasks.length})`
                      : `SHOWING ${filteredTasks.length}/${tasks.length} · ${categoryFilter.toUpperCase()}`}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <label
                      htmlFor="tasks-category-filter"
                      className="inline-flex items-center gap-1 text-[11px] text-[#C7C3D8]"
                    >
                      <Filter className="w-3 h-3 text-[#E879F9]" />
                      <span className="sr-only sm:not-sr-only">Filter:</span>
                    </label>
                    <select
                      id="tasks-category-filter"
                      aria-label="Filter checklist tasks by category"
                      value={categoryFilter}
                      onChange={(e) => setCategoryFilter(e.target.value)}
                      className="h-7 px-2 rounded-md bg-[#060609] border border-[rgba(217,70,239,0.26)] text-xs text-[#F5F3FF] focus:outline-none focus:border-[#E879F9]"
                    >
                      <option value="All">All Categories ({tasks.length})</option>
                      {filterCategories.map((cat) => {
                        const count = tasks.filter((t) => matchesTaskCategory(t, cat)).length;
                        return (
                          <option key={cat} value={cat}>
                            {cat} ({count})
                          </option>
                        );
                      })}
                    </select>
                    {categoryFilter !== 'All' && (
                      <button
                        type="button"
                        onClick={() => setCategoryFilter('All')}
                        className="h-7 px-2 rounded-md bg-[#1B1329] hover:bg-[#281A3D] text-[11px] text-[#E879F9] transition-colors"
                      >
                        Reset
                      </button>
                    )}
                  </div>
                </div>

                {filteredTasks.length === 0 ? (
                  <div className="p-4 rounded-lg bg-[#0B0B11] border border-[rgba(217,70,239,0.18)] text-center space-y-2">
                    <p className="text-xs text-[#C7C3D8]">
                      No checklist tasks match <span className="text-[#F5F3FF] font-medium">{categoryFilter}</span>.
                    </p>
                    <button
                      type="button"
                      onClick={() => setCategoryFilter('All')}
                      className="px-3 py-1 rounded-md bg-[#A855F7]/20 hover:bg-[#A855F7]/30 border border-[#E879F9]/40 text-xs font-medium text-[#E879F9]"
                    >
                      Show All Categories
                    </button>
                  </div>
                ) : (
                  filteredTasks.map((task) => (
                    <div
                      key={task.id}
                      className="p-3 rounded-lg bg-[#0B0B11] border border-white/10 hover:border-[rgba(217,70,239,0.28)] flex items-start justify-between gap-3 transition-colors"
                    >
                    <button
                      type="button"
                      onClick={() =>
                        onStageMutation({
                          type: 'toggle_task',
                          title: task.completed ? 'Reopen Task?' : 'Mark Task Completed?',
                          targetName: task.title,
                          description: `Update status of "${task.title}" to ${
                            task.completed ? 'Needs Action' : 'Completed'
                          }.`,
                          requiresGoogleAuth: task.source === 'google',
                          payload: {
                            taskId: task.id,
                            listId: task.listId,
                            completed: !task.completed,
                            source: task.source,
                          },
                        })
                      }
                      className="flex items-start gap-2.5 text-left flex-1 min-w-0"
                    >
                      <span
                        className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                          task.completed
                            ? 'bg-[#D946EF] border-[#E879F9] text-white'
                            : 'border-[#E879F9]/60'
                        }`}
                      >
                        {task.completed && <Check className="w-3 h-3" />}
                      </span>
                      <div className="min-w-0">
                        <div
                          className={`text-sm font-medium ${
                            task.completed ? 'line-through text-[#9B95B3]' : 'text-[#F5F3FF]'
                          }`}
                        >
                          {task.title}
                        </div>
                        {(task.notes || task.due) && (
                          <div className="text-xs text-[#C7C3D8] mt-0.5">
                            {[
                              task.notes,
                              task.due ? `Due ${new Date(task.due).toLocaleDateString()}` : null,
                            ]
                              .filter(Boolean)
                              .join(' · ')}
                          </div>
                        )}
                      </div>
                    </button>

                    <button
                      type="button"
                      aria-label={`Delete task ${task.title}`}
                      title="Delete task"
                      onClick={() =>
                        onStageMutation({
                          type: 'delete_task',
                          title: 'Delete Task?',
                          targetName: task.title,
                          description: `Permanently delete "${task.title}" from ${
                            task.source === 'google' ? 'Google Tasks' : 'your local list'
                          }.`,
                          requiresGoogleAuth: task.source === 'google',
                          payload: {
                            taskId: task.id,
                            listId: task.listId,
                            source: task.source,
                          },
                        })
                      }
                      className="p-1.5 text-[#9B95B3] hover:text-[#FDA4AF] shrink-0 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                    </div>
                  ))
                )}
              </div>
            )}
          </>
        ) : (
          <>
            <form
              onSubmit={handleAddEventSubmit}
              className="p-3.5 rounded-lg bg-[#0B0B11] border border-[rgba(217,70,239,0.18)] space-y-2.5"
            >
              <div className="font-mono text-[10px] tracking-[0.18em] uppercase text-[#E879F9]">
                [ SCHEDULE EVENT ]
              </div>
              <input
                type="text"
                value={eventSummary}
                onChange={(e) => setEventSummary(e.target.value)}
                placeholder="Event title (e.g., Team standup, Appointment)"
                className="w-full h-9 px-3 rounded-md bg-[#060609] border border-[rgba(217,70,239,0.22)] text-xs text-[#F5F3FF] placeholder:text-[#8E87A8] focus:outline-none focus:border-[#E879F9]"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="datetime-local"
                  value={eventDateTime}
                  onChange={(e) => setEventDateTime(e.target.value)}
                  className="h-8 px-2 rounded-md bg-[#060609] border border-[rgba(217,70,239,0.22)] text-xs text-[#F5F3FF] font-mono-tabular focus:outline-none focus:border-[#E879F9]"
                />
                <select
                  value={eventDuration}
                  onChange={(e) => setEventDuration(Number(e.target.value))}
                  className="h-8 px-2 rounded-md bg-[#060609] border border-[rgba(217,70,239,0.22)] text-xs text-[#F5F3FF] focus:outline-none focus:border-[#E879F9]"
                >
                  <option value={30}>30 minutes</option>
                  <option value={45}>45 minutes</option>
                  <option value={60}>1 hour</option>
                  <option value={90}>1.5 hours</option>
                </select>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={eventLocation}
                  onChange={(e) => setEventLocation(e.target.value)}
                  placeholder="Optional location or link"
                  className="flex-1 min-w-0 h-8 px-2.5 rounded-md bg-[#060609] border border-[rgba(217,70,239,0.22)] text-xs text-[#F5F3FF] placeholder:text-[#8E87A8] focus:outline-none focus:border-[#E879F9]"
                />
                <button
                  type="submit"
                  disabled={!eventSummary.trim()}
                  className="h-8 px-3 rounded-md uai-btn-primary disabled:opacity-45 text-xs font-semibold flex items-center gap-1 whitespace-nowrap shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Schedule
                </button>
              </div>
            </form>

            {events.length === 0 ? (
              <div className="text-center py-8 text-xs text-[#C7C3D8]">
                No upcoming events found. Schedule one above or ask EON.
              </div>
            ) : (
              <div className="space-y-2">
                {events.map((ev) =>
                  editingEventId === ev.id ? (
                    <form
                      key={ev.id}
                      onSubmit={(e) => handleSaveEditedEvent(e, ev)}
                      className="p-3 rounded-lg bg-[#0B0B11] border border-[#E879F9]/45 space-y-2"
                    >
                      <div className="flex items-center justify-between font-mono text-[10px] font-medium uppercase tracking-wider text-[#E879F9]">
                        <span>[ EDIT EVENT ]</span>
                        <button
                          type="button"
                          onClick={() => setEditingEventId(null)}
                          className="text-[#C7C3D8] hover:text-[#F5F3FF]"
                        >
                          Cancel
                        </button>
                      </div>
                      <input
                        type="text"
                        value={editSummary}
                        onChange={(e) => setEditSummary(e.target.value)}
                        className="w-full h-8 px-2.5 rounded-md bg-[#060609] border border-[rgba(217,70,239,0.22)] text-xs text-[#F5F3FF] focus:outline-none focus:border-[#E879F9]"
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="datetime-local"
                          value={editDateTime}
                          onChange={(e) => setEditDateTime(e.target.value)}
                          className="h-8 px-2 rounded-md bg-[#060609] border border-[rgba(217,70,239,0.22)] text-xs text-[#F5F3FF] font-mono-tabular"
                        />
                        <select
                          value={editDuration}
                          onChange={(e) => setEditDuration(Number(e.target.value))}
                          className="h-8 px-2 rounded-md bg-[#060609] border border-[rgba(217,70,239,0.22)] text-xs text-[#F5F3FF]"
                        >
                          <option value={30}>30 minutes</option>
                          <option value={45}>45 minutes</option>
                          <option value={60}>1 hour</option>
                          <option value={90}>1.5 hours</option>
                          <option value={120}>2 hours</option>
                        </select>
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={editLocation}
                          onChange={(e) => setEditLocation(e.target.value)}
                          placeholder="Location"
                          className="flex-1 min-w-0 h-8 px-2.5 rounded-md bg-[#060609] border border-[rgba(217,70,239,0.22)] text-xs text-[#F5F3FF] focus:outline-none focus:border-[#E879F9]"
                        />
                        <button
                          type="submit"
                          disabled={!editSummary.trim() || !editDateTime}
                          className="h-8 px-3 rounded-md uai-btn-primary disabled:opacity-45 text-xs font-semibold whitespace-nowrap shrink-0"
                        >
                          Save
                        </button>
                      </div>
                    </form>
                  ) : (
                    <div
                      key={ev.id}
                      className="p-3 rounded-lg bg-[#0B0B11] border border-white/10 hover:border-[rgba(217,70,239,0.28)] flex items-start justify-between gap-3 transition-colors"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="text-sm font-semibold text-[#F5F3FF]">{ev.summary}</div>
                        <div className="text-xs text-[#E879F9] font-mono-tabular">
                          {formatEventRange(ev.start, ev.end)}
                        </div>
                        {ev.location && (
                          <div className="text-xs text-[#C7C3D8] truncate">{ev.location}</div>
                        )}
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          aria-label={`Edit event ${ev.summary}`}
                          title="Edit event"
                          onClick={() => beginEditEvent(ev)}
                          className="p-1.5 text-[#B8B0CE] hover:text-[#E879F9] transition-colors"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        {ev.htmlLink && (
                          <a
                            href={ev.htmlLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label="Open in Google Calendar"
                            title="Open in Google Calendar"
                            className="p-1.5 text-[#B8B0CE] hover:text-[#F5F3FF] transition-colors"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}
                        <button
                          type="button"
                          aria-label={`Delete event ${ev.summary}`}
                          title="Delete event"
                          onClick={() =>
                            onStageMutation({
                              type: 'delete_event',
                              title: 'Delete Calendar Event?',
                              targetName: ev.summary,
                              description: `Permanently remove "${ev.summary}" (${formatEventRange(
                                ev.start,
                                ev.end
                              )}) from ${ev.source === 'google' ? 'Google Calendar' : 'local schedule'}.`,
                              requiresGoogleAuth: ev.source === 'google',
                              payload: {
                                eventId: ev.id,
                                source: ev.source,
                              },
                            })
                          }
                          className="p-1.5 text-[#B8B0CE] hover:text-[#FDA4AF] transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  )
                )}
              </div>
            )}
          </>
        )}
      </div>
        </div>
      </div>
    </section>
  );
};
