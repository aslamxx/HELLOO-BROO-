import React, { useEffect, useMemo, useState } from 'react';
import {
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
  X,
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
    <div className="absolute inset-y-4 left-4 z-30 w-[calc(100%-2rem)] max-w-[560px] rounded-xl bg-[#0C0E18] border border-[#10B981]/35 shadow-2xl flex flex-col overflow-hidden">
      {/* Header */}
      <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-semibold text-[#F2F5FA] flex items-center gap-2">
            <Table2 className="w-5 h-5 text-[#10B981]" />
            Daily Tasks &amp; Google Sheets
          </h2>
          <p className="text-xs text-[#9AA6BD] mt-0.5">
            {googleConnected
              ? `Connected to Google Sheets, Tasks & Calendar · ${user?.email || 'Signed in'}`
              : 'Sign in with Google to save your daily tasks directly to Google Sheets'}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Daily Tasks Panel"
          title="Close"
          className="p-1.5 rounded-md text-[#8E9BB2] hover:text-[#F2F5FA] hover:bg-[#141827]"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Google Workspace Auth Strip */}
      <div className="px-5 py-3 bg-[#101424] border-b border-white/10 flex flex-wrap items-center justify-between gap-3">
        {!googleConnected ? (
          <>
            <div className="text-xs text-[#B6C2D6] max-w-[270px] leading-snug">
              Connect Google once to log tasks to Google Sheets, check off Google Tasks, and view your Calendar.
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
            <div className="text-xs text-[#F2F5FA] font-medium">
              Google Connected · {sheetRows.length} sheet rows · {tasks.length} tasks · {events.length} events
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onRefresh}
                disabled={syncing}
                title="Refresh Google Sheets, Tasks, and Calendar"
                className="px-3 py-1.5 rounded-md bg-[#141827] hover:bg-[#1E243B] border border-white/15 text-xs text-[#F2F5FA] flex items-center gap-1.5"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
                Refresh
              </button>
              <button
                type="button"
                onClick={onSignOut}
                title="Sign out of Google"
                className="px-3 py-1.5 rounded-md bg-[#141827] hover:bg-[#1E243B] border border-white/15 text-xs text-[#8E9BB2] hover:text-[#F2F5FA] flex items-center gap-1.5"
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
        <div className="flex items-center gap-1 bg-[#141827] p-1 rounded-lg border border-white/10 w-full">
          <button
            type="button"
            onClick={() => setTab('sheets')}
            className={`flex-1 py-1.5 text-xs font-semibold rounded-md flex items-center justify-center gap-1.5 transition-colors ${
              tab === 'sheets'
                ? 'bg-[#10B981]/20 text-[#34D399]'
                : 'text-[#8E9BB2] hover:text-[#F2F5FA]'
            }`}
          >
            <Table2 className="w-3.5 h-3.5" />
            Google Sheets ({sheetRows.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('tasks')}
            className={`flex-1 py-1.5 text-xs font-semibold rounded-md flex items-center justify-center gap-1.5 transition-colors ${
              tab === 'tasks'
                ? 'bg-[#F59E0B]/20 text-[#FBBF24]'
                : 'text-[#8E9BB2] hover:text-[#F2F5FA]'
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
                ? 'bg-[#8B5CF6]/25 text-[#C4B5FD]'
                : 'text-[#8E9BB2] hover:text-[#F2F5FA]'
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
                <div className="p-3.5 rounded-lg bg-[#10B981]/10 border border-[#10B981]/35 flex flex-wrap items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[11px] font-medium uppercase tracking-wider text-[#34D399]">
                      Active Google Sheet
                    </div>
                    <div className="text-sm font-semibold text-[#F2F5FA] truncate">
                      {spreadsheetTitle || 'HELLO EON — Daily Tasks'}
                    </div>
                  </div>
                  {spreadsheetUrl && (
                    <a
                      href={spreadsheetUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1.5 rounded-md bg-[#10B981] hover:bg-[#34D399] text-[#05060B] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                    >
                      Open in Google Sheets
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              ) : (
                <div className="p-3.5 rounded-lg bg-[#141827] border border-[#10B981]/35 space-y-3">
                  <div>
                    <div className="text-xs font-semibold text-[#F2F5FA]">
                      Choose a Google Sheet for Your Daily Tasks
                    </div>
                    <p className="text-[11px] text-[#9AA6BD] mt-0.5">
                      Create a ready-made task sheet in one click, or paste the link to a sheet you already own.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleCreateNewSheet}
                    className="w-full py-2 px-3 rounded-md bg-[#10B981] hover:bg-[#34D399] text-[#05060B] text-xs font-semibold flex items-center justify-center gap-1.5"
                  >
                    <FilePlus2 className="w-4 h-4" />
                    Create New &ldquo;Daily Tasks&rdquo; Google Sheet
                  </button>
                  <form onSubmit={handleConnectSheetSubmit} className="flex items-center gap-2">
                    <input
                      type="text"
                      value={connectSheetInput}
                      onChange={(e) => setConnectSheetInput(e.target.value)}
                      placeholder="Or paste an existing Google Sheet URL or ID..."
                      className="flex-1 min-w-0 h-8 px-2.5 rounded-md bg-[#0C0E18] border border-white/15 text-xs text-[#F2F5FA] focus:outline-none focus:border-[#10B981]"
                    />
                    <button
                      type="submit"
                      disabled={!connectSheetInput.trim() || connectingSheet}
                      className="h-8 px-3 rounded-md bg-[#1E253A] hover:bg-[#2A3350] disabled:opacity-50 border border-white/15 text-xs font-medium text-[#F2F5FA] flex items-center gap-1 whitespace-nowrap shrink-0"
                    >
                      <Link2 className="w-3.5 h-3.5" />
                      {connectingSheet ? 'Linking...' : 'Connect'}
                    </button>
                  </form>
                </div>
              )
            ) : (
              <div className="p-3 rounded-lg bg-[#141827] border border-[#10B981]/25 text-xs text-[#B6C2D6]">
                <span className="font-semibold text-[#34D399]">Preview Mode:</span> You can test adding daily tasks below right away. Click <strong className="text-white">Sign in with Google</strong> above to save every row directly to your real Google Sheets file.
              </div>
            )}

            {/* Quick Note Down Daily Task Form */}
            <form
              onSubmit={handleLogSheetTaskSubmit}
              className="p-3.5 rounded-lg bg-[#141827] border border-white/10 space-y-2.5"
            >
              <div className="text-xs font-semibold text-[#F2F5FA]">
                Note Down a Daily Task
              </div>
              <input
                type="text"
                value={sheetTaskText}
                onChange={(e) => setSheetTaskText(e.target.value)}
                placeholder="e.g., Pay electricity bill, finish project report, buy groceries..."
                className="w-full h-9 px-3 rounded-md bg-[#0C0E18] border border-white/12 text-xs text-[#F2F5FA] focus:outline-none focus:border-[#10B981]"
              />
              <div className="grid grid-cols-2 gap-2">
                <label className="space-y-1">
                  <span className="text-[10px] uppercase tracking-wider text-[#8E9BB2]">
                    Category
                  </span>
                  <select
                    value={sheetCategory}
                    onChange={(e) => setSheetCategory(e.target.value)}
                    className="w-full h-8 px-2 rounded-md bg-[#0C0E18] border border-white/12 text-xs text-[#F2F5FA]"
                  >
                    {SHEET_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="text-[10px] uppercase tracking-wider text-[#8E9BB2]">
                    Priority
                  </span>
                  <select
                    value={sheetPriority}
                    onChange={(e) =>
                      setSheetPriority(e.target.value as SheetTaskRow['priority'])
                    }
                    className="w-full h-8 px-2 rounded-md bg-[#0C0E18] border border-white/12 text-xs text-[#F2F5FA]"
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
                  placeholder="Optional note or next step..."
                  className="flex-1 min-w-0 h-8 px-2.5 rounded-md bg-[#0C0E18] border border-white/12 text-xs text-[#F2F5FA] focus:outline-none focus:border-[#10B981]"
                />
                <button
                  type="submit"
                  disabled={!sheetTaskText.trim()}
                  className="h-8 px-3.5 rounded-md bg-[#10B981] hover:bg-[#34D399] disabled:opacity-50 text-[#05060B] text-xs font-semibold flex items-center gap-1 whitespace-nowrap shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Save Row
                </button>
              </div>
              {googleConnected && (
                <label className="flex items-center gap-2 text-[11px] text-[#9AA6BD] cursor-pointer pt-0.5">
                  <input
                    type="checkbox"
                    checked={alsoAddGoogleTask}
                    onChange={(e) => setAlsoAddGoogleTask(e.target.checked)}
                    className="accent-[#10B981]"
                  />
                  <span>Also add to my Google Tasks checklist</span>
                </label>
              )}
            </form>

            {/* Category Filter & Logged Rows List */}
            {sheetRows.length === 0 ? (
              <div className="text-center py-8 text-xs text-[#8E9BB2]">
                No daily tasks logged yet. Add one above or ask EON in chat: &ldquo;Note down buy milk to my Google Sheet.&rdquo;
              </div>
            ) : (
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-[11px] font-medium text-[#8E9BB2]">
                    {categoryFilter === 'All'
                      ? `Logged Daily Tasks (${sheetRows.length})`
                      : `Showing ${filteredSheetRows.length} of ${sheetRows.length} · ${categoryFilter}`}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <label
                      htmlFor="sheet-category-filter"
                      className="inline-flex items-center gap-1 text-[11px] text-[#9AA6BD]"
                    >
                      <Filter className="w-3 h-3 text-[#10B981]" />
                      <span className="sr-only sm:not-sr-only">Filter:</span>
                    </label>
                    <select
                      id="sheet-category-filter"
                      aria-label="Filter daily tasks by category"
                      value={categoryFilter}
                      onChange={(e) => setCategoryFilter(e.target.value)}
                      className="h-7 px-2 rounded-md bg-[#141827] border border-white/15 text-xs text-[#F2F5FA] focus:outline-none focus:border-[#10B981]"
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
                        className="h-7 px-2 rounded-md bg-white/5 hover:bg-white/10 text-[11px] text-[#9AA6BD] hover:text-[#F2F5FA] transition-colors"
                      >
                        Reset
                      </button>
                    )}
                  </div>
                </div>

                {filteredSheetRows.length === 0 ? (
                  <div className="p-4 rounded-lg bg-[#141827]/70 border border-white/10 text-center space-y-2">
                    <p className="text-xs text-[#9AA6BD]">
                      No tasks found in <span className="text-[#F2F5FA] font-medium">{categoryFilter}</span>.
                    </p>
                    <button
                      type="button"
                      onClick={() => setCategoryFilter('All')}
                      className="px-3 py-1 rounded-md bg-[#10B981]/15 hover:bg-[#10B981]/25 border border-[#10B981]/35 text-xs font-medium text-[#34D399]"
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
                          ? 'text-[#FDE68A] border-[#F59E0B]/40 bg-[#F59E0B]/10'
                          : 'text-[#6EE7B7] border-[#10B981]/40 bg-[#10B981]/10';
                    return (
                      <div
                        key={`${row.source}-${row.rowNumber}-${row.task}`}
                        className="p-3 rounded-lg bg-[#141827] border border-white/10 flex items-start justify-between gap-3"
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
                              ? 'bg-[#10B981] border-[#10B981] text-[#05060B]'
                              : 'border-[#10B981]/60'
                          }`}
                        >
                          {isDone && <Check className="w-3 h-3" />}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div
                            className={`text-sm font-medium ${
                              isDone ? 'line-through text-[#8E9BB2]' : 'text-[#F2F5FA]'
                            }`}
                          >
                            {row.task}
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px]">
                            <span className="px-1.5 py-0.5 rounded bg-white/5 border border-white/10 text-[#CBD5E7]">
                              {row.category}
                            </span>
                            <span className={`px-1.5 py-0.5 rounded border ${priorityColor}`}>
                              {row.priority}
                            </span>
                            <span className="text-[#8E9BB2] font-mono-tabular">{row.date}</span>
                          </div>
                          {row.notes && (
                            <p className="text-xs text-[#9AA6BD] mt-1">{row.notes}</p>
                          )}
                        </div>
                      </button>
                      <span
                        className={`text-[10px] font-semibold px-2 py-0.5 rounded shrink-0 ${
                          isDone
                            ? 'bg-[#10B981]/15 text-[#34D399]'
                            : 'bg-white/5 text-[#9AA6BD]'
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
              className="p-3.5 rounded-lg bg-[#141827] border border-white/10 space-y-2.5"
            >
              <div className="text-xs font-semibold text-[#F2F5FA]">Add to Checklist</div>
              <input
                type="text"
                value={taskTitle}
                onChange={(e) => setTaskTitle(e.target.value)}
                placeholder="What needs to be accomplished?"
                className="w-full h-9 px-3 rounded-md bg-[#0C0E18] border border-white/12 text-xs text-[#F2F5FA] focus:outline-none focus:border-[#F59E0B]"
              />
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={taskNotes}
                  onChange={(e) => setTaskNotes(e.target.value)}
                  placeholder="Optional notes"
                  className="flex-1 min-w-0 h-8 px-2.5 rounded-md bg-[#0C0E18] border border-white/12 text-xs text-[#F2F5FA] focus:outline-none focus:border-[#F59E0B]"
                />
                <input
                  type="date"
                  value={taskDue}
                  onChange={(e) => setTaskDue(e.target.value)}
                  className="h-8 px-2 rounded-md bg-[#0C0E18] border border-white/12 text-xs text-[#F2F5FA] font-mono-tabular"
                />
                <button
                  type="submit"
                  disabled={!taskTitle.trim()}
                  className="h-8 px-3 rounded-md bg-[#F59E0B] hover:bg-[#FBBF24] disabled:opacity-50 text-[#05060B] text-xs font-semibold flex items-center gap-1 whitespace-nowrap shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add
                </button>
              </div>
            </form>

            {tasks.length === 0 ? (
              <div className="text-center py-8 text-xs text-[#8E9BB2]">
                No tasks yet. Add one above or ask EON by chat or voice.
              </div>
            ) : (
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-[11px] font-medium text-[#8E9BB2]">
                    {categoryFilter === 'All'
                      ? `Checklist (${tasks.length})`
                      : `Showing ${filteredTasks.length} of ${tasks.length} · ${categoryFilter}`}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <label
                      htmlFor="tasks-category-filter"
                      className="inline-flex items-center gap-1 text-[11px] text-[#9AA6BD]"
                    >
                      <Filter className="w-3 h-3 text-[#F59E0B]" />
                      <span className="sr-only sm:not-sr-only">Filter:</span>
                    </label>
                    <select
                      id="tasks-category-filter"
                      aria-label="Filter checklist tasks by category"
                      value={categoryFilter}
                      onChange={(e) => setCategoryFilter(e.target.value)}
                      className="h-7 px-2 rounded-md bg-[#141827] border border-white/15 text-xs text-[#F2F5FA] focus:outline-none focus:border-[#F59E0B]"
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
                        className="h-7 px-2 rounded-md bg-white/5 hover:bg-white/10 text-[11px] text-[#9AA6BD] hover:text-[#F2F5FA] transition-colors"
                      >
                        Reset
                      </button>
                    )}
                  </div>
                </div>

                {filteredTasks.length === 0 ? (
                  <div className="p-4 rounded-lg bg-[#141827]/70 border border-white/10 text-center space-y-2">
                    <p className="text-xs text-[#9AA6BD]">
                      No checklist tasks match <span className="text-[#F2F5FA] font-medium">{categoryFilter}</span>.
                    </p>
                    <button
                      type="button"
                      onClick={() => setCategoryFilter('All')}
                      className="px-3 py-1 rounded-md bg-[#F59E0B]/15 hover:bg-[#F59E0B]/25 border border-[#F59E0B]/35 text-xs font-medium text-[#FBBF24]"
                    >
                      Show All Categories
                    </button>
                  </div>
                ) : (
                  filteredTasks.map((task) => (
                    <div
                      key={task.id}
                      className="p-3 rounded-lg bg-[#141827] border border-white/10 flex items-start justify-between gap-3"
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
                            ? 'bg-[#F59E0B] border-[#F59E0B] text-[#05060B]'
                            : 'border-[#F59E0B]/60'
                        }`}
                      >
                        {task.completed && <Check className="w-3 h-3" />}
                      </span>
                      <div className="min-w-0">
                        <div
                          className={`text-sm font-medium ${
                            task.completed ? 'line-through text-[#8E9BB2]' : 'text-[#F2F5FA]'
                          }`}
                        >
                          {task.title}
                        </div>
                        {(task.notes || task.due) && (
                          <div className="text-xs text-[#8E9BB2] mt-0.5">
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
                      className="p-1.5 text-[#8E9BB2] hover:text-[#F43F5E] shrink-0"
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
              className="p-3.5 rounded-lg bg-[#141827] border border-white/10 space-y-2.5"
            >
              <div className="text-xs font-semibold text-[#F2F5FA]">Schedule Event</div>
              <input
                type="text"
                value={eventSummary}
                onChange={(e) => setEventSummary(e.target.value)}
                placeholder="Event title (e.g., Team standup, Doctor appointment)"
                className="w-full h-9 px-3 rounded-md bg-[#0C0E18] border border-white/12 text-xs text-[#F2F5FA] focus:outline-none focus:border-[#8B5CF6]"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="datetime-local"
                  value={eventDateTime}
                  onChange={(e) => setEventDateTime(e.target.value)}
                  className="h-8 px-2 rounded-md bg-[#0C0E18] border border-white/12 text-xs text-[#F2F5FA] font-mono-tabular"
                />
                <select
                  value={eventDuration}
                  onChange={(e) => setEventDuration(Number(e.target.value))}
                  className="h-8 px-2 rounded-md bg-[#0C0E18] border border-white/12 text-xs text-[#F2F5FA]"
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
                  placeholder="Optional location or meeting link"
                  className="flex-1 min-w-0 h-8 px-2.5 rounded-md bg-[#0C0E18] border border-white/12 text-xs text-[#F2F5FA] focus:outline-none focus:border-[#8B5CF6]"
                />
                <button
                  type="submit"
                  disabled={!eventSummary.trim()}
                  className="h-8 px-3 rounded-md bg-[#8B5CF6] hover:bg-[#A78BFA] disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-1 whitespace-nowrap shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Schedule
                </button>
              </div>
            </form>

            {events.length === 0 ? (
              <div className="text-center py-8 text-xs text-[#8E9BB2]">
                No upcoming events found. Schedule one above or ask EON.
              </div>
            ) : (
              <div className="space-y-2">
                {events.map((ev) =>
                  editingEventId === ev.id ? (
                    <form
                      key={ev.id}
                      onSubmit={(e) => handleSaveEditedEvent(e, ev)}
                      className="p-3 rounded-lg bg-[#141827] border border-[#8B5CF6]/50 space-y-2"
                    >
                      <div className="flex items-center justify-between text-[11px] font-medium uppercase tracking-wider text-[#C4B5FD]">
                        <span>Edit Event</span>
                        <button
                          type="button"
                          onClick={() => setEditingEventId(null)}
                          className="text-[#8E9BB2] hover:text-[#F2F5FA]"
                        >
                          Cancel
                        </button>
                      </div>
                      <input
                        type="text"
                        value={editSummary}
                        onChange={(e) => setEditSummary(e.target.value)}
                        className="w-full h-8 px-2.5 rounded-md bg-[#0C0E18] border border-white/12 text-xs text-[#F2F5FA] focus:outline-none focus:border-[#8B5CF6]"
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="datetime-local"
                          value={editDateTime}
                          onChange={(e) => setEditDateTime(e.target.value)}
                          className="h-8 px-2 rounded-md bg-[#0C0E18] border border-white/12 text-xs text-[#F2F5FA] font-mono-tabular"
                        />
                        <select
                          value={editDuration}
                          onChange={(e) => setEditDuration(Number(e.target.value))}
                          className="h-8 px-2 rounded-md bg-[#0C0E18] border border-white/12 text-xs text-[#F2F5FA]"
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
                          className="flex-1 min-w-0 h-8 px-2.5 rounded-md bg-[#0C0E18] border border-white/12 text-xs text-[#F2F5FA] focus:outline-none focus:border-[#8B5CF6]"
                        />
                        <button
                          type="submit"
                          disabled={!editSummary.trim() || !editDateTime}
                          className="h-8 px-3 rounded-md bg-[#8B5CF6] hover:bg-[#A78BFA] disabled:opacity-50 text-white text-xs font-semibold whitespace-nowrap shrink-0"
                        >
                          Save Changes
                        </button>
                      </div>
                    </form>
                  ) : (
                    <div
                      key={ev.id}
                      className="p-3 rounded-lg bg-[#141827] border border-white/10 flex items-start justify-between gap-3"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="text-sm font-semibold text-[#F2F5FA]">{ev.summary}</div>
                        <div className="text-xs text-[#C4B5FD] font-mono-tabular">
                          {formatEventRange(ev.start, ev.end)}
                        </div>
                        {ev.location && (
                          <div className="text-xs text-[#8E9BB2] truncate">{ev.location}</div>
                        )}
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          aria-label={`Edit event ${ev.summary}`}
                          title="Edit event"
                          onClick={() => beginEditEvent(ev)}
                          className="p-1.5 text-[#8E9BB2] hover:text-[#C4B5FD]"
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
                            className="p-1.5 text-[#8E9BB2] hover:text-[#F2F5FA]"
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
                          className="p-1.5 text-[#8E9BB2] hover:text-[#F43F5E]"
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
  );
};
