import React, { useState } from 'react';
import {
  Activity,
  ArrowLeft,
  Clock,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type {
  AdaptiveAnalysisResult,
  AdaptivePreference,
  CalendarEventItem,
  HabitEvent,
  LearnedRoutine,
  PrivacySettings,
  SmartRoomState,
  TaskItem,
} from '../types/eon';
import { buildPrivacyRequestHeaders } from '../services/privateVault';
import { BrainLatticeEmblem } from './StudioEmblems';

interface AdaptiveBrainPanelProps {
  preferences: AdaptivePreference[];
  habits: HabitEvent[];
  routines: LearnedRoutine[];
  smartRoom: SmartRoomState;
  events: CalendarEventItem[];
  tasks: TaskItem[];
  privacySettings?: PrivacySettings;
  onAddPreference: (key: string, value: string, category: AdaptivePreference['category']) => Promise<void>;
  onDeletePreference: (id: string) => Promise<void>;
  onSaveSuggestedRoutine: (
    routine: AdaptiveAnalysisResult['suggestedRoutines'][number]
  ) => Promise<void>;
  onRunRoutine: (routine: LearnedRoutine) => void;
  onDeleteRoutine: (id: string) => Promise<void>;
  onClose: () => void;
}

export const AdaptiveBrainPanel: React.FC<AdaptiveBrainPanelProps> = ({
  preferences,
  habits,
  routines,
  smartRoom,
  events,
  tasks,
  privacySettings,
  onAddPreference,
  onDeletePreference,
  onSaveSuggestedRoutine,
  onRunRoutine,
  onDeleteRoutine,
  onClose,
}) => {
  const [goal, setGoal] = useState(
    'Plan a focused day with smart lighting, climate, and calm transitions.'
  );
  const [analyzing, setAnalyzing] = useState(false);
  const [analysis, setAnalysis] = useState<AdaptiveAnalysisResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [prefKey, setPrefKey] = useState('');
  const [prefValue, setPrefValue] = useState('');
  const [prefCategory, setPrefCategory] = useState<AdaptivePreference['category']>('vibe');
  const [savingPref, setSavingPref] = useState(false);

  const handleAnalyze = async () => {
    setAnalyzing(true);
    setError(null);
    try {
      if (privacySettings?.posture === 'airgapped_local') {
        const openTasks = tasks.filter((t) => !t.completed);
        setAnalysis({
          summary: `Local Air-Gapped Plan: ${openTasks.length} open task${openTasks.length === 1 ? '' : 's'} and ${events.length} calendar item${events.length === 1 ? '' : 's'} organized strictly on-device with zero cloud calls.`,
          dayPlan: [
            {
              timeWindow: 'Next Focus Block',
              focus: openTasks[0]?.title || goal.trim() || 'Deep uninterrupted work',
              roomSuggestion: `AC ${smartRoom.ac.tempC}°C · Orchid Focus lights at ${smartRoom.bulbs.brightness}%`,
            },
            {
              timeWindow: 'Follow-Up Block',
              focus: openTasks[1]?.title || events[0]?.summary || 'Review encrypted vault notes & wrap up',
              roomSuggestion: 'Warm Amber dim lighting for calm review',
            },
          ],
          suggestedRoutines: [
            {
              name: 'Private Vault Focus',
              triggerPhrase: 'private focus mode',
              description: 'Local quiet room setup with crisp ambient lighting and zero distractions.',
              formation: 'torus',
              bulbColorHex: '#22D3EE',
              acTempC: 22,
              acOn: true,
              projectorOn: false,
              focusNote: 'Generated locally inside your encrypted browser vault.',
            },
          ],
          learnedInsights: [
            {
              key: 'privacy_posture',
              value: 'Air-Gapped Local Vault active (zero external sharing)',
              category: 'vibe',
            },
          ],
        });
        return;
      }

      const privacyHeaders = privacySettings ? buildPrivacyRequestHeaders(privacySettings) : {};
      const resp = await fetch('/api/think', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...privacyHeaders,
        },
        body: JSON.stringify({
          prompt: goal.trim(),
          goal: goal.trim(),
          events: events.slice(0, 10),
          tasks: tasks.slice(0, 12),
          smartRoom,
          preferences: preferences.slice(0, 32),
          habits: habits.slice(0, 40),
          routines: routines.slice(0, 24),
        }),
      });
      const data = (await resp.json()) as {
        analysis?: AdaptiveAnalysisResult;
        error?: string;
      };
      if (!resp.ok || !data.analysis) {
        throw new Error(data.error || 'Could not generate adaptive plan.');
      }
      setAnalysis(data.analysis);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Deep thinking failed.');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleAddPref = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prefKey.trim() || !prefValue.trim()) return;
    setSavingPref(true);
    try {
      await onAddPreference(prefKey.trim(), prefValue.trim(), prefCategory);
      setPrefKey('');
      setPrefValue('');
    } finally {
      setSavingPref(false);
    }
  };

  return (
    <section
      aria-label="Adaptive Brain Studio"
      className="absolute inset-0 z-30 obsidian-studio flex flex-col overflow-hidden"
    >
      {/* Top Studio Header */}
      <div className="shrink-0 px-4 sm:px-6 lg:px-8 py-4 border-b border-[rgba(217,70,239,0.2)] bg-[rgba(12,10,20,0.88)]">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] px-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-medium text-[#E5E0F5] flex items-center gap-1.5 whitespace-nowrap shrink-0 touch-manipulation transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5 text-[#F472B6]" />
              <span>Stage</span>
            </button>

            <div className="w-9 h-9 rounded-xl bg-[#D946EF]/15 border border-[#F472B6]/35 flex items-center justify-center text-[#F472B6] shrink-0">
              <BrainLatticeEmblem className="w-4 h-4" />
            </div>

            <div className="min-w-0">
              <h1 className="font-display text-base sm:text-lg font-semibold text-[#FFF5FC] truncate">
                Adaptive Brain
              </h1>
              <p className="text-xs text-[#B5AFC9] font-mono-tabular truncate">
                {preferences.length} traits · {routines.length} routines · {habits.length} signals
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 min-h-0 overflow-y-auto custom-scroll px-4 sm:px-6 lg:px-8 py-6 pb-24 md:pb-8">
        <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left 7 Cols: Deep Day Optimizer & Active Routines */}
          <div className="lg:col-span-7 space-y-5">
            <div className="rounded-2xl obsidian-card p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#F472B6]" />
                  <h2 className="font-display text-sm font-semibold text-[#FFF5FC]">
                    Deep Day Optimizer
                  </h2>
                </div>
                <span className="text-xs text-[#9B95B3] font-mono-tabular">
                  {events.length} events · {tasks.length} tasks
                </span>
              </div>

              <textarea
                rows={2}
                value={goal}
                onChange={(e) => setGoal(e.target.value)}
                placeholder="Describe your goal for today..."
                className="w-full rounded-xl bg-[#0A0912] border border-white/12 focus:border-[#F472B6]/60 px-3.5 py-2.5 text-sm text-[#FFF5FC] placeholder-[#7F7896] outline-none resize-none"
              />

              <div className="flex items-center justify-between gap-3">
                <p className="text-xs text-[#9B95B3]">
                  Synthesizes your habits, calendar, tasks, and room state
                </p>
                <button
                  type="button"
                  onClick={() => void handleAnalyze()}
                  disabled={analyzing || !goal.trim()}
                  className="min-h-[42px] px-4 rounded-xl uai-btn-primary text-xs font-semibold flex items-center gap-2 whitespace-nowrap shrink-0 disabled:opacity-45 touch-manipulation"
                >
                  {analyzing ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Sparkles className="w-4 h-4" />
                  )}
                  <span>{analyzing ? 'Thinking...' : 'Generate Plan'}</span>
                </button>
              </div>

              {error && <p className="text-xs text-[#FDA4AF]">{error}</p>}

              {analysis && (
                <div className="pt-3 border-t border-white/10 space-y-4">
                  <p className="text-sm text-[#EDE9FE] leading-relaxed">{analysis.summary}</p>

                  {analysis.dayPlan.length > 0 && (
                    <div className="space-y-2">
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-[#F9A8D4]">
                        Recommended Flow
                      </h3>
                      <div className="space-y-2">
                        {analysis.dayPlan.map((block, idx) => (
                          <div
                            key={`${block.timeWindow}-${idx}`}
                            className="rounded-xl bg-white/4 border border-white/8 px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5"
                          >
                            <div>
                              <p className="text-xs font-semibold text-[#FFF5FC]">{block.focus}</p>
                              <p className="text-[11px] text-[#B5AFC9]">{block.roomSuggestion}</p>
                            </div>
                            <span className="text-[11px] font-mono-tabular text-[#F9A8D4] shrink-0">
                              {block.timeWindow}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {analysis.suggestedRoutines.length > 0 && (
                    <div className="space-y-2">
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-[#F9A8D4]">
                        Suggested Routines
                      </h3>
                      <div className="space-y-2">
                        {analysis.suggestedRoutines.map((sr, idx) => (
                          <div
                            key={`${sr.name}-${idx}`}
                            className="rounded-xl bg-[#D946EF]/10 border border-[#F472B6]/30 p-3.5 flex items-center justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-[#FFF5FC] truncate">
                                {sr.name}
                              </p>
                              <p className="text-[11px] text-[#D6CBE6] truncate">
                                “{sr.triggerPhrase}” · {sr.description}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => void onSaveSuggestedRoutine(sr)}
                              className="min-h-[36px] px-3 rounded-lg uai-btn-primary text-xs font-semibold whitespace-nowrap shrink-0 touch-manipulation"
                            >
                              Save Routine
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Saved Routines List */}
            <div className="rounded-2xl obsidian-card p-5 space-y-3.5">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-sm font-semibold text-[#FFF5FC]">
                  Saved Routines
                </h2>
                <span className="text-xs text-[#9B95B3] font-mono-tabular">
                  {routines.length} total
                </span>
              </div>

              {routines.length === 0 ? (
                <p className="text-xs text-[#9B95B3]">
                  Run the optimizer above to create personalized routines.
                </p>
              ) : (
                <div className="space-y-2">
                  {routines.map((routine) => (
                    <div
                      key={routine.id}
                      className="rounded-xl bg-white/4 border border-white/8 px-3.5 py-3 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#FFF5FC] truncate">
                          {routine.name}
                        </p>
                        <p className="text-[11px] text-[#B5AFC9] truncate">
                          “{routine.triggerPhrase}” · {routine.runCount} runs
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => onRunRoutine(routine)}
                          className="min-h-[34px] px-3 rounded-lg bg-[#D946EF]/18 hover:bg-[#D946EF]/28 border border-[#F472B6]/40 text-xs font-medium text-[#FCE7F3] whitespace-nowrap touch-manipulation"
                        >
                          Run
                        </button>
                        <button
                          type="button"
                          onClick={() => void onDeleteRoutine(routine.id)}
                          aria-label={`Delete ${routine.name}`}
                          className="w-8 h-8 rounded-lg hover:bg-[#F43F5E]/15 text-[#9B95B3] hover:text-[#FDA4AF] flex items-center justify-center transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right 5 Cols: Learned Memory & Observed Signals */}
          <div className="lg:col-span-5 space-y-5">
            {/* Learned Memory Preferences */}
            <div className="rounded-2xl obsidian-card p-5 space-y-4">
              <h2 className="font-display text-sm font-semibold text-[#FFF5FC]">
                Learned Memory
              </h2>

              <form onSubmit={(e) => void handleAddPref(e)} className="space-y-2.5">
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={prefKey}
                    onChange={(e) => setPrefKey(e.target.value)}
                    placeholder="Trait (e.g. Evening AC)"
                    className="min-h-[38px] px-3 rounded-xl bg-[#0A0912] border border-white/12 focus:border-[#F472B6]/60 text-xs text-[#FFF5FC] placeholder-[#7F7896] outline-none"
                  />
                  <select
                    value={prefCategory}
                    onChange={(e) =>
                      setPrefCategory(e.target.value as AdaptivePreference['category'])
                    }
                    aria-label="Preference category"
                    className="min-h-[38px] px-2.5 rounded-xl bg-[#0A0912] border border-white/12 text-xs text-[#E5E0F5] outline-none"
                  >
                    <option value="vibe">Vibe</option>
                    <option value="room">Room</option>
                    <option value="schedule">Schedule</option>
                    <option value="voice">Voice</option>
                  </select>
                </div>

                <div className="flex gap-2">
                  <input
                    type="text"
                    value={prefValue}
                    onChange={(e) => setPrefValue(e.target.value)}
                    placeholder="Preference detail (e.g. 22°C eco after 9pm)"
                    className="flex-1 min-h-[38px] px-3 rounded-xl bg-[#0A0912] border border-white/12 focus:border-[#F472B6]/60 text-xs text-[#FFF5FC] placeholder-[#7F7896] outline-none"
                  />
                  <button
                    type="submit"
                    disabled={savingPref || !prefKey.trim() || !prefValue.trim()}
                    className="min-h-[38px] px-3 rounded-xl uai-btn-primary text-xs font-semibold flex items-center gap-1 whitespace-nowrap shrink-0 disabled:opacity-45 touch-manipulation"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Save</span>
                  </button>
                </div>
              </form>

              <div className="space-y-2 max-h-64 overflow-y-auto custom-scroll pr-1">
                {preferences.length === 0 ? (
                  <p className="text-xs text-[#9B95B3]">
                    No stored traits yet. Add a preference or tell EON in Chat.
                  </p>
                ) : (
                  preferences.map((pref) => (
                    <div
                      key={pref.id}
                      className="rounded-xl bg-white/4 border border-white/8 px-3 py-2.5 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#FFF5FC] truncate">
                          {pref.key}
                          <span className="text-[#9B95B3] font-normal"> · {pref.category}</span>
                        </p>
                        <p className="text-[11px] text-[#C7C3D8] truncate">{pref.value}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void onDeletePreference(pref.id)}
                        aria-label={`Remove ${pref.key}`}
                        className="w-7 h-7 rounded-lg hover:bg-[#F43F5E]/15 text-[#9B95B3] hover:text-[#FDA4AF] flex items-center justify-center shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Observed Activity Log */}
            <div className="rounded-2xl obsidian-card p-5 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Activity className="w-4 h-4 text-[#E879F9]" />
                  <h2 className="font-display text-sm font-semibold text-[#FFF5FC]">
                    Recent Activity
                  </h2>
                </div>
                <span className="text-xs text-[#9B95B3] font-mono-tabular">
                  {habits.length} logged
                </span>
              </div>

              <div className="space-y-2 max-h-64 overflow-y-auto custom-scroll pr-1">
                {habits.length === 0 ? (
                  <p className="text-xs text-[#9B95B3]">
                    Room toggles, voice routines, and tasks appear here as EON learns.
                  </p>
                ) : (
                  habits.slice(0, 12).map((habit) => (
                    <div
                      key={habit.id}
                      className="rounded-xl bg-white/3 border border-white/6 px-3 py-2 flex items-start justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="text-xs text-[#EDE9FE] truncate">{habit.action}</p>
                        {habit.detail && (
                          <p className="text-[11px] text-[#9B95B3] truncate">{habit.detail}</p>
                        )}
                      </div>
                      <span className="text-[11px] text-[#9B95B3] font-mono-tabular flex items-center gap-1 shrink-0">
                        <Clock className="w-3 h-3" />
                        {String(habit.hourOfDay).padStart(2, '0')}:00
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
