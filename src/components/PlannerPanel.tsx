import React, { useState } from 'react';
import {
  Calendar,
  Check,
  CheckSquare,
  ExternalLink,
  LogOut,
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
} from '../types/hellobro';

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
    return new Date(next.getTime() - next.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  });
  const [eventDuration, setEventDuration] = useState(45);
  const [eventLocation, setEventLocation] = useState('');

  const handleAddTaskSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskTitle.trim()) return;
    onStageMutation({
      type: 'create_task',
      title: googleConnected ? 'Add Google Task?' : 'Add Local Task?',
      targetName: taskTitle.trim(),
      description: googleConnected
        ? `Create "${taskTitle.trim()}" in your primary Google Tasks list${taskDue ? ` (due ${taskDue})` : ''}.`
        : `Add "${taskTitle.trim()}" to your local HELLO BRO task board.`,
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
    <div className="absolute inset-y-4 left-4 z-30 w-[calc(100%-2rem)] max-w-[540px] rounded-xl bg-[#100E1B] border border-[#9D4EDD]/35 shadow-2xl flex flex-col overflow-hidden">
      {/* Header */}
      <div className="px-5 py-4 border-b border-[#9D4EDD]/20 flex items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-semibold text-[#F4F3FA]">
            Schedule & Task Hub
          </h2>
          <p className="text-xs text-[#9A94B8]">
            {googleConnected
              ? `Connected to Google Calendar & Tasks · ${user?.email || 'Signed in'}`
              : 'Local adaptive planner · Connect Google to sync live Calendar & Tasks'}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Planner"
          className="p-1.5 rounded-md text-[#9A94B8] hover:text-[#F4F3FA] hover:bg-[#181529]"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Google Workspace Auth Strip */}
      <div className="px-5 py-3 bg-[#151226] border-b border-[#9D4EDD]/20 flex flex-wrap items-center justify-between gap-3">
        {!googleConnected ? (
          <>
            <div className="text-xs text-[#9A94B8] max-w-[260px]">
              Sync your real Google Calendar events and Google Tasks lists directly with HELLO BRO.
            </div>
            <button
              type="button"
              onClick={onSignIn}
              disabled={authLoading}
              className="gsi-material-button shrink-0"
            >
              <div className="gsi-material-button-icon">
                <svg version="1.1" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" style={{ display: 'block' }}>
                  <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                  <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                  <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                  <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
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
            <div className="text-xs text-[#F4F3FA] font-medium">
              Google Workspace Live · {events.length} events · {tasks.length} tasks
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onRefresh}
                disabled={syncing}
                className="px-3 py-1.5 rounded-md bg-[#181529] hover:bg-[#231F3A] border border-[#9D4EDD]/25 text-xs text-[#F4F3FA] flex items-center gap-1.5"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
                Sync
              </button>
              <button
                type="button"
                onClick={onSignOut}
                className="px-3 py-1.5 rounded-md bg-[#181529] hover:bg-[#231F3A] border border-[#9D4EDD]/25 text-xs text-[#9A94B8] hover:text-[#F4F3FA] flex items-center gap-1.5"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign Out
              </button>
            </div>
          </>
        )}
      </div>

      {error && (
        <div className="px-5 py-2.5 bg-[#FF2A85]/15 border-b border-[#FF2A85]/30 text-xs text-[#FF2A85]">
          {error}
        </div>
      )}

      {/* Segmented Tabs */}
      <div className="px-5 pt-3.5 flex items-center gap-2">
        <div className="flex items-center gap-1 bg-[#181529] p-1 rounded-lg border border-[#9D4EDD]/20 w-full">
          <button
            type="button"
            onClick={() => setTab('tasks')}
            className={`flex-1 py-1.5 text-xs font-semibold rounded-md flex items-center justify-center gap-1.5 transition-colors ${
              tab === 'tasks' ? 'bg-[#9D4EDD] text-white' : 'text-[#9A94B8] hover:text-[#F4F3FA]'
            }`}
          >
            <CheckSquare className="w-3.5 h-3.5" />
            Tasks ({tasks.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('calendar')}
            className={`flex-1 py-1.5 text-xs font-semibold rounded-md flex items-center justify-center gap-1.5 transition-colors ${
              tab === 'calendar' ? 'bg-[#9D4EDD] text-white' : 'text-[#9A94B8] hover:text-[#F4F3FA]'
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
              className="p-3.5 rounded-lg bg-[#181529] border border-[#9D4EDD]/20 space-y-2.5"
            >
              <div className="text-xs font-medium text-[#F4F3FA]">Add Task</div>
              <input
                type="text"
                value={taskTitle}
                onChange={(e) => setTaskTitle(e.target.value)}
                placeholder="What needs to get done?"
                className="w-full h-9 px-3 rounded-md bg-[#100E1B] border border-[#9D4EDD]/25 text-xs text-[#F4F3FA] focus:outline-none focus:border-[#B8FF00]"
              />
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={taskNotes}
                  onChange={(e) => setTaskNotes(e.target.value)}
                  placeholder="Optional notes"
                  className="flex-1 min-w-0 h-8 px-2.5 rounded-md bg-[#100E1B] border border-[#9D4EDD]/20 text-xs text-[#F4F3FA] focus:outline-none focus:border-[#B8FF00]"
                />
                <input
                  type="date"
                  value={taskDue}
                  onChange={(e) => setTaskDue(e.target.value)}
                  className="h-8 px-2 rounded-md bg-[#100E1B] border border-[#9D4EDD]/20 text-xs text-[#F4F3FA] font-mono-tabular"
                />
                <button
                  type="submit"
                  disabled={!taskTitle.trim()}
                  className="h-8 px-3 rounded-md bg-[#B8FF00] hover:bg-[#ccff33] disabled:opacity-50 text-[#07060D] text-xs font-semibold flex items-center gap-1 whitespace-nowrap shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add
                </button>
              </div>
            </form>

            {tasks.length === 0 ? (
              <div className="text-center py-8 text-xs text-[#9A94B8]">
                No tasks yet. Add one above or ask HELLO BRO by voice.
              </div>
            ) : (
              <div className="space-y-2">
                {tasks.map((task) => (
                  <div
                    key={task.id}
                    className="p-3 rounded-lg bg-[#181529] border border-[#9D4EDD]/20 flex items-start justify-between gap-3"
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
                            ? 'bg-[#B8FF00] border-[#B8FF00] text-[#07060D]'
                            : 'border-[#9D4EDD]/50'
                        }`}
                      >
                        {task.completed && <Check className="w-3 h-3" />}
                      </span>
                      <div className="min-w-0">
                        <div
                          className={`text-sm font-medium ${
                            task.completed ? 'line-through text-[#9A94B8]' : 'text-[#F4F3FA]'
                          }`}
                        >
                          {task.title}
                        </div>
                        {(task.notes || task.due) && (
                          <div className="text-xs text-[#9A94B8] mt-0.5">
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
                      className="p-1.5 text-[#9A94B8] hover:text-[#FF2A85] shrink-0"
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
              className="p-3.5 rounded-lg bg-[#181529] border border-[#9D4EDD]/20 space-y-2.5"
            >
              <div className="text-xs font-medium text-[#F4F3FA]">Schedule Event</div>
              <input
                type="text"
                value={eventSummary}
                onChange={(e) => setEventSummary(e.target.value)}
                placeholder="Event title (e.g. Particle Art Jam, Design Sync)"
                className="w-full h-9 px-3 rounded-md bg-[#100E1B] border border-[#9D4EDD]/25 text-xs text-[#F4F3FA] focus:outline-none focus:border-[#B8FF00]"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="datetime-local"
                  value={eventDateTime}
                  onChange={(e) => setEventDateTime(e.target.value)}
                  className="h-8 px-2 rounded-md bg-[#100E1B] border border-[#9D4EDD]/20 text-xs text-[#F4F3FA] font-mono-tabular"
                />
                <select
                  value={eventDuration}
                  onChange={(e) => setEventDuration(Number(e.target.value))}
                  className="h-8 px-2 rounded-md bg-[#100E1B] border border-[#9D4EDD]/20 text-xs text-[#F4F3FA]"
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
                  placeholder="Optional location or room link"
                  className="flex-1 min-w-0 h-8 px-2.5 rounded-md bg-[#100E1B] border border-[#9D4EDD]/20 text-xs text-[#F4F3FA] focus:outline-none focus:border-[#B8FF00]"
                />
                <button
                  type="submit"
                  disabled={!eventSummary.trim()}
                  className="h-8 px-3 rounded-md bg-[#B8FF00] hover:bg-[#ccff33] disabled:opacity-50 text-[#07060D] text-xs font-semibold flex items-center gap-1 whitespace-nowrap shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Schedule
                </button>
              </div>
            </form>

            {events.length === 0 ? (
              <div className="text-center py-8 text-xs text-[#9A94B8]">
                No upcoming events found. Schedule one above or ask HELLO BRO.
              </div>
            ) : (
              <div className="space-y-2">
                {events.map((ev) => (
                  <div
                    key={ev.id}
                    className="p-3 rounded-lg bg-[#181529] border border-[#9D4EDD]/20 flex items-start justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="text-sm font-semibold text-[#F4F3FA]">{ev.summary}</div>
                      <div className="text-xs text-[#B8FF00] font-mono-tabular">
                        {formatEventRange(ev.start, ev.end)}
                      </div>
                      {ev.location && (
                        <div className="text-xs text-[#9A94B8] truncate">{ev.location}</div>
                      )}
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {ev.htmlLink && (
                        <a
                          href={ev.htmlLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label="Open in Google Calendar"
                          className="p-1.5 text-[#9A94B8] hover:text-[#F4F3FA]"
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
                        className="p-1.5 text-[#9A94B8] hover:text-[#FF2A85]"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
