import React, { useEffect, useState } from 'react';
import {
  Calendar,
  Check,
  CheckSquare,
  ExternalLink,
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

export const PlannerPanel: React.FC<PlannerPanelProps> = ({
  googleConnected,
  authLoading,
  syncing,
  error,
  initialTab = 'tasks',
  spreadsheetId,
  spreadsheetUrl,
  spreadsheetTitle,
  sheetRows,
  events,
  tasks,
  onSignIn,
  onSignOut,
  onRefresh,
  onStageMutation,
}) => {
  const [tab, setTab] = useState<PlannerTabId>(initialTab);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  // Sheets quick-add state
  const [sheetTaskText, setSheetTaskText] = useState('');
  const [sheetCategory, setSheetCategory] = useState<string>('Work');
  const [sheetPriority, setSheetPriority] = useState<SheetTaskRow['priority']>('Medium');

  // Tasks quick-add state
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDue, setTaskDue] = useState('');

  // Calendar quick-add & edit state
  const [eventSummary, setEventSummary] = useState('');
  const [eventDateTime, setEventDateTime] = useState(() => {
    const next = new Date(Date.now() + 3600_000);
    next.setMinutes(0, 0, 0);
    return new Date(next.getTime() - next.getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 16);
  });
  const [eventDuration, setEventDuration] = useState(45);
  const [editingEventId, setEditingEventId] = useState<string | null>(null);
  const [editSummary, setEditSummary] = useState('');
  const [editDateTime, setEditDateTime] = useState('');
  const [editDuration, setEditDuration] = useState(45);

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
      title: googleConnected ? 'Save to Google Sheets?' : 'Add Sheet Row?',
      targetName: cleaned,
      description: `${cleaned} (${sheetCategory} · ${sheetPriority})${
        spreadsheetTitle ? ` → ${spreadsheetTitle}` : ''
      }`,
      requiresGoogleAuth: googleConnected,
      payload: {
        task: cleaned,
        category: sheetCategory,
        priority: sheetPriority,
        notes: '',
        alsoAddGoogleTask: false,
      },
    });
    setSheetTaskText('');
  };

  const handleAddTaskSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskTitle.trim()) return;
    onStageMutation({
      type: 'create_task',
      title: googleConnected ? 'Add Google Task?' : 'Add Task?',
      targetName: taskTitle.trim(),
      description: taskDue ? `Due ${taskDue}` : taskTitle.trim(),
      requiresGoogleAuth: googleConnected,
      payload: {
        title: taskTitle.trim(),
        due: taskDue || undefined,
      },
    });
    setTaskTitle('');
    setTaskDue('');
  };

  const handleAddEventSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!eventSummary.trim() || !eventDateTime) return;
    const start = new Date(eventDateTime);
    const end = new Date(start.getTime() + eventDuration * 60_000);
    onStageMutation({
      type: 'create_event',
      title: googleConnected ? 'Add Calendar Event?' : 'Schedule Event?',
      targetName: eventSummary.trim(),
      description: formatEventRange(start.toISOString(), end.toISOString()),
      requiresGoogleAuth: googleConnected,
      payload: {
        summary: eventSummary.trim(),
        startIso: start.toISOString(),
        endIso: end.toISOString(),
      },
    });
    setEventSummary('');
  };

  const beginEditEvent = (ev: CalendarEventItem) => {
    setEditingEventId(ev.id);
    setEditSummary(ev.summary);
    setEditDateTime(toLocalDateTimeInput(ev.start));
    const diffMins = Math.round(
      (new Date(ev.end).getTime() - new Date(ev.start).getTime()) / 60_000
    );
    setEditDuration(diffMins > 0 && diffMins <= 240 ? diffMins : 45);
  };

  const handleSaveEditedEvent = (e: React.FormEvent, ev: CalendarEventItem) => {
    e.preventDefault();
    if (!editSummary.trim() || !editDateTime) return;
    const start = new Date(editDateTime);
    const end = new Date(start.getTime() + editDuration * 60_000);
    onStageMutation({
      type: 'update_event',
      title: 'Update Event?',
      targetName: editSummary.trim(),
      description: formatEventRange(start.toISOString(), end.toISOString()),
      requiresGoogleAuth: ev.source === 'google',
      payload: {
        eventId: ev.id,
        source: ev.source,
        summary: editSummary.trim(),
        startIso: start.toISOString(),
        endIso: end.toISOString(),
        location: ev.location,
        description: ev.description,
      },
    });
    setEditingEventId(null);
  };

  return (
    <section className="relative w-full h-full bg-[#08080A] overflow-hidden flex flex-col">
      <div className="relative z-10 flex-1 min-h-0 max-w-4xl w-full mx-auto px-4 sm:px-6 pt-[78px] pb-5 flex flex-col gap-5">
        {/* Element 1: Unified Switcher & Sync Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-1 p-1 rounded-xl bg-[#0B0C0E] border border-white/[0.08]">
            {(
              [
                { id: 'tasks', label: 'Tasks', count: tasks.length, icon: CheckSquare },
                { id: 'calendar', label: 'Schedule', count: events.length, icon: Calendar },
                { id: 'sheets', label: 'Sheets', count: sheetRows.length, icon: Table2 },
              ] as const
            ).map(({ id, label, count, icon: Icon }) => {
              const active = tab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTab(id)}
                  className={`h-8 px-3 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[#A855F7]/22 text-[#F4F4F6] border border-[#A855F7]/45'
                      : 'text-[#71717A] hover:text-[#F4F4F6] border border-transparent'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{label}</span>
                  <span className="font-mono text-[10px] opacity-70">{count}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            {tab === 'sheets' && googleConnected && spreadsheetId && spreadsheetUrl && (
              <a
                href={spreadsheetUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="h-9 px-3 rounded-xl border border-white/[0.08] bg-[#0B0C0E] hover:border-[#A855F7]/50 text-xs font-medium text-[#F4F4F6] inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                Open Sheet
                <ExternalLink className="w-3 h-3 text-[#A855F7]" />
              </a>
            )}
            {!googleConnected ? (
              <button
                type="button"
                onClick={onSignIn}
                disabled={authLoading}
                className="h-9 px-3.5 rounded-xl border border-white/[0.08] bg-[#0B0C0E] hover:border-[#A855F7]/50 text-xs font-medium text-[#F4F4F6] transition-colors whitespace-nowrap"
              >
                {authLoading ? 'Connecting...' : 'Sync Google'}
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={onRefresh}
                  disabled={syncing}
                  aria-label="Refresh workspace"
                  className="h-9 w-9 rounded-xl border border-white/[0.08] bg-[#0B0C0E] hover:border-[#A855F7]/50 text-[#A1A1AA] hover:text-[#F4F4F6] flex items-center justify-center transition-colors"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
                </button>
                <button
                  type="button"
                  onClick={onSignOut}
                  aria-label="Sign out of Google"
                  className="h-9 w-9 rounded-xl border border-white/[0.08] bg-[#0B0C0E] hover:border-[#F43F5E]/40 text-[#71717A] hover:text-[#FDA4AF] flex items-center justify-center transition-colors"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              </>
            )}
          </div>
        </div>

        {error && (
          <div className="rounded-xl bg-[#F43F5E]/12 border border-[#F43F5E]/35 px-4 py-2 text-xs text-[#FDA4AF] shrink-0">
            {error}
          </div>
        )}

        {/* Element 2: Clean Quick-Add Bar */}
        {tab === 'tasks' ? (
          <form
            onSubmit={handleAddTaskSubmit}
            className="rounded-2xl eon-smoked-surface p-2.5 flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0"
          >
            <input
              type="text"
              value={taskTitle}
              onChange={(e) => setTaskTitle(e.target.value)}
              placeholder="New task..."
              className="flex-1 min-w-[160px] h-10 px-3 bg-transparent text-sm text-[#F4F4F6] placeholder-[#71717A] focus:outline-none"
            />
            <input
              type="date"
              value={taskDue}
              onChange={(e) => setTaskDue(e.target.value)}
              className="h-9 px-2.5 rounded-xl bg-[#0B0C0E] border border-white/[0.08] text-xs text-[#A1A1AA] focus:outline-none focus:border-[#A855F7]/60"
            />
            <button
              type="submit"
              disabled={!taskTitle.trim()}
              className="h-10 px-4 rounded-xl bg-[#A855F7] hover:bg-[#9333EA] disabled:opacity-40 text-xs font-semibold text-[#F4F4F6] inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Add
            </button>
          </form>
        ) : tab === 'calendar' ? (
          <form
            onSubmit={handleAddEventSubmit}
            className="rounded-2xl eon-smoked-surface p-2.5 flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0"
          >
            <input
              type="text"
              value={eventSummary}
              onChange={(e) => setEventSummary(e.target.value)}
              placeholder="New event..."
              className="flex-1 min-w-[150px] h-10 px-3 bg-transparent text-sm text-[#F4F4F6] placeholder-[#71717A] focus:outline-none"
            />
            <input
              type="datetime-local"
              value={eventDateTime}
              onChange={(e) => setEventDateTime(e.target.value)}
              className="h-9 px-2.5 rounded-xl bg-[#0B0C0E] border border-white/[0.08] text-xs text-[#A1A1AA] focus:outline-none"
            />
            <select
              value={eventDuration}
              onChange={(e) => setEventDuration(Number(e.target.value))}
              className="h-9 px-2.5 rounded-xl bg-[#0B0C0E] border border-white/[0.08] text-xs text-[#A1A1AA] focus:outline-none"
            >
              <option value={30}>30m</option>
              <option value={45}>45m</option>
              <option value={60}>1h</option>
              <option value={90}>1.5h</option>
            </select>
            <button
              type="submit"
              disabled={!eventSummary.trim()}
              className="h-10 px-4 rounded-xl bg-[#A855F7] hover:bg-[#9333EA] disabled:opacity-40 text-xs font-semibold text-[#F4F4F6] inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Schedule
            </button>
          </form>
        ) : (
          <form
            onSubmit={handleLogSheetTaskSubmit}
            className="rounded-2xl eon-smoked-surface p-2.5 flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0"
          >
            <input
              type="text"
              value={sheetTaskText}
              onChange={(e) => setSheetTaskText(e.target.value)}
              placeholder="Log sheet entry..."
              className="flex-1 min-w-[150px] h-10 px-3 bg-transparent text-sm text-[#F4F4F6] placeholder-[#71717A] focus:outline-none"
            />
            <select
              value={sheetCategory}
              onChange={(e) => setSheetCategory(e.target.value)}
              className="h-9 px-2.5 rounded-xl bg-[#0B0C0E] border border-white/[0.08] text-xs text-[#A1A1AA] focus:outline-none"
            >
              {SHEET_CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <select
              value={sheetPriority}
              onChange={(e) => setSheetPriority(e.target.value as SheetTaskRow['priority'])}
              className="h-9 px-2.5 rounded-xl bg-[#0B0C0E] border border-white/[0.08] text-xs text-[#A1A1AA] focus:outline-none"
            >
              {SHEET_PRIORITIES.map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
            <button
              type="submit"
              disabled={!sheetTaskText.trim()}
              className="h-10 px-4 rounded-xl bg-[#A855F7] hover:bg-[#9333EA] disabled:opacity-40 text-xs font-semibold text-[#F4F4F6] inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Log
            </button>
          </form>
        )}

        {/* Element 3: Clean Scannable List */}
        <div className="flex-1 min-h-0 tab-scroll-container rounded-2xl eon-smoked-surface p-4 sm:p-5 space-y-2.5">
          {tab === 'tasks' ? (
            tasks.length === 0 ? (
              <div className="py-12 text-center text-xs text-[#71717A]">No tasks yet.</div>
            ) : (
              tasks.map((task) => (
                <div
                  key={task.id}
                  className="tab-scroll-item rounded-xl bg-[#0B0C0E] border border-white/[0.08] px-4 py-3 flex items-center justify-between gap-3"
                >
                  <button
                    type="button"
                    onClick={() =>
                      onStageMutation({
                        type: 'toggle_task',
                        title: task.completed ? 'Reopen Task?' : 'Complete Task?',
                        targetName: task.title,
                        description: task.title,
                        requiresGoogleAuth: task.source === 'google',
                        payload: {
                          taskId: task.id,
                          listId: task.listId,
                          completed: !task.completed,
                          source: task.source,
                        },
                      })
                    }
                    className="flex items-center gap-3 text-left flex-1 min-w-0"
                  >
                    <span
                      className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                        task.completed
                          ? 'bg-[#A855F7] border-[#A855F7] text-[#F4F4F6]'
                          : 'border-white/25'
                      }`}
                    >
                      {task.completed && <Check className="w-3 h-3" />}
                    </span>
                    <div className="min-w-0">
                      <div
                        className={`text-sm font-medium truncate ${
                          task.completed ? 'line-through text-[#71717A]' : 'text-[#F4F4F6]'
                        }`}
                      >
                        {task.title}
                      </div>
                      {task.due && (
                        <div className="text-xs text-[#71717A]">
                          Due {new Date(task.due).toLocaleDateString()}
                        </div>
                      )}
                    </div>
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete ${task.title}`}
                    onClick={() =>
                      onStageMutation({
                        type: 'delete_task',
                        title: 'Delete Task?',
                        targetName: task.title,
                        description: `Delete "${task.title}".`,
                        requiresGoogleAuth: task.source === 'google',
                        payload: { taskId: task.id, listId: task.listId, source: task.source },
                      })
                    }
                    className="p-1.5 text-[#71717A] hover:text-[#FDA4AF] shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            )
          ) : tab === 'calendar' ? (
            events.length === 0 ? (
              <div className="py-12 text-center text-xs text-[#71717A]">No upcoming events.</div>
            ) : (
              events.map((ev) =>
                editingEventId === ev.id ? (
                  <form
                    key={ev.id}
                    onSubmit={(e) => handleSaveEditedEvent(e, ev)}
                    className="rounded-xl bg-[#0B0C0E] border border-[#A855F7]/50 p-3.5 space-y-2.5"
                  >
                    <input
                      type="text"
                      value={editSummary}
                      onChange={(e) => setEditSummary(e.target.value)}
                      className="w-full h-9 px-3 rounded-lg bg-[#08080A] border border-white/[0.08] text-xs text-[#F4F4F6] focus:outline-none"
                    />
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="datetime-local"
                        value={editDateTime}
                        onChange={(e) => setEditDateTime(e.target.value)}
                        className="flex-1 h-8 px-2.5 rounded-lg bg-[#08080A] border border-white/[0.08] text-xs text-[#F4F4F6]"
                      />
                      <select
                        value={editDuration}
                        onChange={(e) => setEditDuration(Number(e.target.value))}
                        className="h-8 px-2 rounded-lg bg-[#08080A] border border-white/[0.08] text-xs text-[#F4F4F6]"
                      >
                        <option value={30}>30m</option>
                        <option value={45}>45m</option>
                        <option value={60}>1h</option>
                        <option value={90}>1.5h</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => setEditingEventId(null)}
                        className="h-8 px-2.5 text-xs text-[#71717A] hover:text-[#F4F4F6]"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        className="h-8 px-3 rounded-lg bg-[#A855F7] text-xs font-medium text-[#F4F4F6]"
                      >
                        Save
                      </button>
                    </div>
                  </form>
                ) : (
                  <div
                    key={ev.id}
                    className="tab-scroll-item rounded-xl bg-[#0B0C0E] border border-white/[0.08] px-4 py-3 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-[#F4F4F6] truncate">{ev.summary}</div>
                      <div className="text-xs text-[#A1A1AA] font-mono">
                        {formatEventRange(ev.start, ev.end)}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        aria-label={`Edit ${ev.summary}`}
                        onClick={() => beginEditEvent(ev)}
                        className="p-1.5 text-[#71717A] hover:text-[#F4F4F6]"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${ev.summary}`}
                        onClick={() =>
                          onStageMutation({
                            type: 'delete_event',
                            title: 'Delete Event?',
                            targetName: ev.summary,
                            description: formatEventRange(ev.start, ev.end),
                            requiresGoogleAuth: ev.source === 'google',
                            payload: { eventId: ev.id, source: ev.source },
                          })
                        }
                        className="p-1.5 text-[#71717A] hover:text-[#FDA4AF]"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )
              )
            )
          ) : sheetRows.length === 0 ? (
            <div className="py-12 text-center text-xs text-[#71717A]">No logged rows yet.</div>
          ) : (
            sheetRows.map((row) => {
              const isDone = row.status === 'Done';
              return (
                <button
                  key={`${row.source}-${row.rowNumber}-${row.task}`}
                  type="button"
                  onClick={() =>
                    onStageMutation({
                      type: 'update_sheet_task_status',
                      title: isDone ? 'Mark Pending?' : 'Mark Done?',
                      targetName: row.task,
                      description: `Row ${row.rowNumber} → ${isDone ? 'Pending' : 'Done'}`,
                      requiresGoogleAuth: row.source === 'google_sheets',
                      payload: {
                        rowNumber: row.rowNumber,
                        status: isDone ? 'Pending' : 'Done',
                        source: row.source,
                      },
                    })
                  }
                  className="tab-scroll-item w-full text-left rounded-xl bg-[#0B0C0E] border border-white/[0.08] px-4 py-3 flex items-center justify-between gap-3 hover:border-[#A855F7]/35 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                        isDone
                          ? 'bg-[#A855F7] border-[#A855F7] text-[#F4F4F6]'
                          : 'border-white/25'
                      }`}
                    >
                      {isDone && <Check className="w-3 h-3" />}
                    </span>
                    <div className="min-w-0">
                      <div
                        className={`text-sm font-medium truncate ${
                          isDone ? 'line-through text-[#71717A]' : 'text-[#F4F4F6]'
                        }`}
                      >
                        {row.task}
                      </div>
                      <div className="text-xs text-[#71717A]">
                        {row.category} · {row.priority}
                      </div>
                    </div>
                  </div>
                  <span className="font-mono text-[11px] text-[#A1A1AA] shrink-0">{row.date}</span>
                </button>
              );
            })
          )}
        </div>
      </div>
    </section>
  );
};
