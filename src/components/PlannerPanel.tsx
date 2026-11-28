import React, { useState } from 'react';
import {
  Calendar,
  Check,
  CheckSquare,
  ExternalLink,
  LogOut,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type {
  CalendarEventItem,
  PendingWorkspaceMutation,
  TaskItem,
} from '../types/eon';

interface PlannerPanelProps {
  user: User | null;
  googleConnected: boolean;
  authLoading: boolean;
  syncing: boolean;
  error: string | null;
  events: CalendarEventItem[];
  tasks: TaskItem[];
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onRefresh: () => Promise<void>;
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

export const PlannerPanel: React.FC<PlannerPanelProps> = ({
  user,
  googleConnected,
  authLoading,
  syncing,
  error,
  events,
  tasks,
  onSignIn,
  onSignOut,
  onRefresh,
  onStageMutation,
  onClose,
}) => {
  const [tab, setTab] = useState<'tasks' | 'calendar'>('tasks');
  const [taskTitle, setTaskTitle] = useState('');
  const [taskNotes, setTaskNotes] = useState('');
  const [taskDue, setTaskDue] = useState('');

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
      title: ev.source === 'google' ? 'Update Google Calendar Event?' : 'Update Schedule Block?',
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
      title: googleConnected ? 'Add Google Task?' : 'Add Local Task?',
      targetName: taskTitle.trim(),
      description: googleConnected
        ? `Create "${taskTitle.trim()}" in your primary Google Tasks list${taskDue ? ` (due ${taskDue})` : ''}.`
        : `Add "${taskTitle.trim()}" to your local HELLO EON task board.`,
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
      title: googleConnected ? 'Create Google Calendar Event?' : 'Add Local Schedule Block?',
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
    <div className="absolute inset-y-4 left-4 z-30 w-[calc(100%-2rem)] max-w-[540px] rounded-xl bg-[#0C0E18] border border-[#22D3EE]/30 shadow-2xl flex flex-col overflow-hidden">
      {/* Header */}
      <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-semibold text-[#F2F5FA]">
            Schedule & Task Hub
          </h2>
          <p className="text-xs text-[#8E9BB2]">
            {googleConnected
              ? `Connected to Google Calendar & Tasks · ${user?.email || 'Signed in'}`
              : 'Local adaptive planner · Connect Google to sync live Calendar & Tasks'}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Planner"
          className="p-1.5 rounded-md text-[#8E9BB2] hover:text-[#F2F5FA] hover:bg-[#141827]"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Google Workspace Auth Strip */}
      <div className="px-5 py-3 bg-[#101424] border-b border-white/10 flex flex-wrap items-center justify-between gap-3">
        {!googleConnected ? (
          <>
            <div className="text-xs text-[#8E9BB2] max-w-[260px]">
              Sync your real Google Calendar events and Google Tasks lists directly with HELLO EON.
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
                    d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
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
              Google Workspace Live · {events.length} events · {tasks.length} tasks
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onRefresh}
                disabled={syncing}
                className="px-3 py-1.5 rounded-md bg-[#141827] hover:bg-[#1E243B] border border-white/15 text-xs text-[#F2F5FA] flex items-center gap-1.5"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
                Sync
              </button>
              <button
                type="button"
                onClick={onSignOut}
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
        <div className="px-5 py-2.5 bg-[#E040A0]/15 border-b border-[#E040A0]/30 text-xs text-[#F9A8D4]">
          {error}
        </div>
      )}

      {/* Segmented Tabs */}
      <div className="px-5 pt-3.5 flex items-center gap-2">
        <div className="flex items-center gap-1 bg-[#141827] p-1 rounded-lg border border-white/10 w-full">
          <button
            type="button"
            onClick={() => setTab('tasks')}
            className={`flex-1 py-1.5 text-xs font-semibold rounded-md flex items-center justify-center gap-1.5 transition-colors ${
              tab === 'tasks'
                ? 'bg-[#22D3EE]/20 text-[#22D3EE]'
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
                ? 'bg-[#22D3EE]/20 text-[#22D3EE]'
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
        {tab === 'tasks' ? (
          <>
            <form
              onSubmit={handleAddTaskSubmit}
              className="p-3.5 rounded-lg bg-[#141827] border border-white/10 space-y-2.5"
            >
              <div className="text-xs font-medium text-[#F2F5FA]">Add Task</div>
              <input
                type="text"
                value={taskTitle}
                onChange={(e) => setTaskTitle(e.target.value)}
                placeholder="What needs to be accomplished?"
                className="w-full h-9 px-3 rounded-md bg-[#0C0E18] border border-white/12 text-xs text-[#F2F5FA] focus:outline-none focus:border-[#22D3EE]"
              />
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={taskNotes}
                  onChange={(e) => setTaskNotes(e.target.value)}
                  placeholder="Optional notes"
                  className="flex-1 min-w-0 h-8 px-2.5 rounded-md bg-[#0C0E18] border border-white/12 text-xs text-[#F2F5FA] focus:outline-none focus:border-[#22D3EE]"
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
                  className="h-8 px-3 rounded-md bg-[#22D3EE] hover:bg-[#67E8F9] disabled:opacity-50 text-[#05060B] text-xs font-semibold flex items-center gap-1 whitespace-nowrap shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add
                </button>
              </div>
            </form>

            {tasks.length === 0 ? (
              <div className="text-center py-8 text-xs text-[#8E9BB2]">
                No tasks yet. Add one above or ask EON by voice.
              </div>
            ) : (
              <div className="space-y-2">
                {tasks.map((task) => (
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
                            ? 'bg-[#22D3EE] border-[#22D3EE] text-[#05060B]'
                            : 'border-[#22D3EE]/50'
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
                      onClick={() =>
                        onStageMutation({
                          type: 'delete_task',
                          title: 'Delete Task?',
                          targetName: task.title,
                          description: `Permanently delete "${task.title}" from ${
                            task.source === 'google' ? 'Google Tasks' : 'your local board'
                          }.`,
                          requiresGoogleAuth: task.source === 'google',
                          payload: {
                            taskId: task.id,
                            listId: task.listId,
                            source: task.source,
                          },
                        })
                      }
                      className="p-1.5 text-[#8E9BB2] hover:text-[#E040A0] shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </>
        ) : (
          <>
            <form
              onSubmit={handleAddEventSubmit}
              className="p-3.5 rounded-lg bg-[#141827] border border-white/10 space-y-2.5"
            >
              <div className="text-xs font-medium text-[#F2F5FA]">Schedule Event</div>
              <input
                type="text"
                value={eventSummary}
                onChange={(e) => setEventSummary(e.target.value)}
                placeholder="Event title (e.g. Neural Architecture Review, Deep Focus)"
                className="w-full h-9 px-3 rounded-md bg-[#0C0E18] border border-white/12 text-xs text-[#F2F5FA] focus:outline-none focus:border-[#22D3EE]"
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
                  placeholder="Optional location or space link"
                  className="flex-1 min-w-0 h-8 px-2.5 rounded-md bg-[#0C0E18] border border-white/12 text-xs text-[#F2F5FA] focus:outline-none focus:border-[#22D3EE]"
                />
                <button
                  type="submit"
                  disabled={!eventSummary.trim()}
                  className="h-8 px-3 rounded-md bg-[#22D3EE] hover:bg-[#67E8F9] disabled:opacity-50 text-[#05060B] text-xs font-semibold flex items-center gap-1 whitespace-nowrap shrink-0"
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
                      className="p-3 rounded-lg bg-[#141827] border border-[#22D3EE]/50 space-y-2"
                    >
                      <div className="flex items-center justify-between text-[11px] font-mono uppercase tracking-wider text-[#22D3EE]">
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
                        className="w-full h-8 px-2.5 rounded-md bg-[#0C0E18] border border-white/12 text-xs text-[#F2F5FA] focus:outline-none focus:border-[#22D3EE]"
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
                          className="flex-1 min-w-0 h-8 px-2.5 rounded-md bg-[#0C0E18] border border-white/12 text-xs text-[#F2F5FA] focus:outline-none focus:border-[#22D3EE]"
                        />
                        <button
                          type="submit"
                          disabled={!editSummary.trim() || !editDateTime}
                          className="h-8 px-3 rounded-md bg-[#22D3EE] hover:bg-[#67E8F9] disabled:opacity-50 text-[#05060B] text-xs font-semibold whitespace-nowrap shrink-0"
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
                        <div className="text-xs text-[#22D3EE] font-mono-tabular">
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
                          onClick={() => beginEditEvent(ev)}
                          className="p-1.5 text-[#8E9BB2] hover:text-[#22D3EE]"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        {ev.htmlLink && (
                          <a
                            href={ev.htmlLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label="Open in Google Calendar"
                            className="p-1.5 text-[#8E9BB2] hover:text-[#F2F5FA]"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}
                        <button
                          type="button"
                          aria-label={`Delete event ${ev.summary}`}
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
                          className="p-1.5 text-[#8E9BB2] hover:text-[#E040A0]"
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
