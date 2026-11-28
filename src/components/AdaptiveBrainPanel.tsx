import React, { useState } from 'react';
import {
  Brain,
  Clock,
  Plus,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type {
  AdaptiveAnalysisResult,
  AdaptivePreference,
  CalendarEventItem,
  HabitEvent,
  LearnedRoutine,
  TaskItem,
} from '../types/hellobro';

interface AdaptiveBrainPanelProps {
  preferences: AdaptivePreference[];
  habits: HabitEvent[];
  routines: LearnedRoutine[];
  tasks: TaskItem[];
  events: CalendarEventItem[];
  onAddPreference: (key: string, value: string, category: AdaptivePreference['category']) => Promise<void>;
  onDeletePreference: (id: string) => Promise<void>;
  onSaveRoutine: (routine: Omit<LearnedRoutine, 'id' | 'runCount'>) => Promise<void>;
  onClose: () => void;
}

export const AdaptiveBrainPanel: React.FC<AdaptiveBrainPanelProps> = ({
  preferences,
  habits,
  tasks,
  events,
  onAddPreference,
  onDeletePreference,
  onSaveRoutine,
  onClose,
}) => {
  const [goalPrompt, setGoalPrompt] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [analysis, setAnalysis] = useState<AdaptiveAnalysisResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [savedRoutineNames, setSavedRoutineNames] = useState<Set<string>>(new Set());

  const [prefKey, setPrefKey] = useState('');
  const [prefVal, setPrefVal] = useState('');
  const [prefCat, setPrefCat] = useState<AdaptivePreference['category']>('room');

  const handleRunHighThinking = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setAnalyzing(true);
    setError(null);
    try {
      const resp = await fetch('/api/think', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: goalPrompt.trim() || undefined,
          tasks,
          events,
        }),
      });
      const data = (await resp.json()) as { analysis?: AdaptiveAnalysisResult; error?: string };
      if (!resp.ok || !data.analysis) {
        throw new Error(data.error || 'High Thinking analysis failed.');
      }
      setAnalysis(data.analysis);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to analyze habits.');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleAdoptSuggestedRoutine = async (
    s: AdaptiveAnalysisResult['suggestedRoutines'][number]
  ) => {
    await onSaveRoutine({
      name: s.name,
      triggerPhrase: s.triggerPhrase,
      description: s.description,
      devicePatch: {
        ...(typeof s.acTempC === 'number' || typeof s.acOn === 'boolean'
          ? {
              ac: {
                on: s.acOn ?? true,
                tempC: s.acTempC ?? 22,
                mode: 'cool',
              },
            }
          : {}),
        ...(typeof s.projectorOn === 'boolean'
          ? {
              projector: {
                on: s.projectorOn,
                source: 'Cast',
                ambientSync: true,
              },
            }
          : {}),
        bulbs: {
          on: true,
          brightness: 72,
          colorHex: s.bulbColorHex || '#9D4EDD',
          sceneName: s.name,
        },
      },
      focusNote: s.focusNote,
      isAiSuggested: true,
    });
    setSavedRoutineNames((prev) => new Set(prev).add(s.name));
  };

  const handlePrefSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prefKey.trim() || !prefVal.trim()) return;
    await onAddPreference(prefKey.trim(), prefVal.trim(), prefCat);
    setPrefKey('');
    setPrefVal('');
  };

  return (
    <div className="absolute inset-y-4 left-4 z-30 w-[calc(100%-2rem)] max-w-[580px] rounded-xl bg-[#100E1B] border border-[#9D4EDD]/35 shadow-2xl flex flex-col overflow-hidden">
      {/* Header */}
      <div className="px-5 py-4 border-b border-[#9D4EDD]/20 flex items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-semibold text-[#F4F3FA] flex items-center gap-2">
            <Brain className="w-5 h-5 text-[#B8FF00]" />
            Voice-Adaptive Learning Brain
          </h2>
          <p className="text-xs text-[#9A94B8]">
            Alexa-style habit memory · High Thinking schedule & routine synthesizer
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Adaptive Brain"
          className="p-1.5 rounded-md text-[#9A94B8] hover:text-[#F4F3FA] hover:bg-[#181529]"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto custom-scroll p-5 space-y-5">
        {/* Deep Thinking Routine & Day Optimizer */}
        <form
          onSubmit={handleRunHighThinking}
          className="p-4 rounded-lg bg-[#181529] border border-[#9D4EDD]/25 space-y-3"
        >
          <div className="flex items-center justify-between">
            <div className="text-sm font-semibold text-[#F4F3FA]">
              Deep Thinking Schedule & Routine Optimizer
            </div>
            <span className="text-[11px] text-[#B8FF00] font-mono-tabular">Thinking: High</span>
          </div>
          <textarea
            rows={2}
            value={goalPrompt}
            onChange={(e) => setGoalPrompt(e.target.value)}
            placeholder="Optional focus (e.g. 'Optimize my evening around deep coding and a gym break, and suggest two new voice routines')..."
            className="w-full p-2.5 rounded-md bg-[#100E1B] border border-[#9D4EDD]/25 text-xs text-[#F4F3FA] placeholder:text-[#9A94B8]/70 focus:outline-none focus:border-[#B8FF00]"
          />
          <button
            type="submit"
            disabled={analyzing}
            className="w-full h-9 rounded-lg bg-[#B8FF00] hover:bg-[#ccff33] disabled:opacity-60 text-[#07060D] text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
          >
            <Sparkles className="w-4 h-4" />
            {analyzing ? 'Deep Thinking on Your Habits & Schedule...' : 'Analyze Habits & Generate Routines'}
          </button>
          {error && <p className="text-xs text-[#FF2A85]">{error}</p>}
        </form>

        {/* High Thinking Results */}
        {analysis && (
          <div className="space-y-4">
            <div className="p-4 rounded-lg bg-[#151226] border border-[#B8FF00]/35 space-y-2">
              <div className="text-xs font-semibold text-[#B8FF00]">HELLO BRO Brief</div>
              <p className="text-sm text-[#F4F3FA] leading-relaxed">{analysis.summary}</p>
            </div>

            {analysis.dayPlan?.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-xs font-semibold text-[#F4F3FA]">Adaptive Day Plan</h3>
                <div className="space-y-2">
                  {analysis.dayPlan.map((block, idx) => (
                    <div
                      key={idx}
                      className="p-3 rounded-lg bg-[#181529] border border-[#9D4EDD]/20 space-y-1"
                    >
                      <div className="text-xs font-mono-tabular text-[#B8FF00]">{block.timeWindow}</div>
                      <div className="text-sm font-medium text-[#F4F3FA]">{block.focus}</div>
                      <div className="text-xs text-[#9A94B8]">{block.roomSuggestion}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {analysis.suggestedRoutines?.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-xs font-semibold text-[#F4F3FA]">Proposed Voice Routines</h3>
                <div className="space-y-2.5">
                  {analysis.suggestedRoutines.map((r, idx) => {
                    const adopted = savedRoutineNames.has(r.name);
                    return (
                      <div
                        key={idx}
                        className="p-3.5 rounded-lg bg-[#181529] border border-[#9D4EDD]/25 space-y-2"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="text-sm font-semibold text-[#F4F3FA]">{r.name}</div>
                            <div className="text-xs text-[#FF2A85] font-mono-tabular">
                              "{r.triggerPhrase}"
                            </div>
                          </div>
                          <button
                            type="button"
                            disabled={adopted}
                            onClick={() => handleAdoptSuggestedRoutine(r)}
                            className={`px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap shrink-0 ${
                              adopted
                                ? 'bg-[#251E42] text-[#B8FF00]'
                                : 'bg-[#9D4EDD] hover:bg-[#8B3FD4] text-white'
                            }`}
                          >
                            {adopted ? 'Added to Deck' : 'Save Routine'}
                          </button>
                        </div>
                        <p className="text-xs text-[#9A94B8]">{r.description}</p>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {analysis.learnedInsights?.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-xs font-semibold text-[#F4F3FA]">New Patterns Detected</h3>
                <div className="space-y-1.5">
                  {analysis.learnedInsights.map((ins, idx) => (
                    <div
                      key={idx}
                      className="p-2.5 rounded-lg bg-[#181529] border border-[#9D4EDD]/20 flex items-center justify-between gap-2"
                    >
                      <div className="text-xs">
                        <span className="font-semibold text-[#F4F3FA]">{ins.key}:</span>{' '}
                        <span className="text-[#9A94B8]">{ins.value}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onAddPreference(ins.key, ins.value, ins.category || 'vibe')}
                        className="text-xs text-[#B8FF00] hover:underline whitespace-nowrap shrink-0"
                      >
                        Remember
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Learned Preferences Memory */}
        <section className="space-y-2.5 pt-2 border-t border-[#9D4EDD]/20">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold text-[#F4F3FA]">Learned Memory</h3>
            <span className="text-xs text-[#9A94B8] font-mono-tabular">
              {preferences.length} traits
            </span>
          </div>

          <form onSubmit={handlePrefSubmit} className="flex items-center gap-2">
            <input
              type="text"
              value={prefKey}
              onChange={(e) => setPrefKey(e.target.value)}
              placeholder="Trait (e.g. Study Temp)"
              className="w-36 h-8 px-2.5 rounded-md bg-[#181529] border border-[#9D4EDD]/20 text-xs text-[#F4F3FA]"
            />
            <input
              type="text"
              value={prefVal}
              onChange={(e) => setPrefVal(e.target.value)}
              placeholder="Preference value..."
              className="flex-1 min-w-0 h-8 px-2.5 rounded-md bg-[#181529] border border-[#9D4EDD]/20 text-xs text-[#F4F3FA]"
            />
            <select
              value={prefCat}
              onChange={(e) => setPrefCat(e.target.value as AdaptivePreference['category'])}
              className="h-8 px-2 rounded-md bg-[#181529] border border-[#9D4EDD]/20 text-xs text-[#F4F3FA]"
            >
              <option value="room">Room</option>
              <option value="schedule">Schedule</option>
              <option value="vibe">Vibe</option>
              <option value="voice">Voice</option>
            </select>
            <button
              type="submit"
              disabled={!prefKey.trim() || !prefVal.trim()}
              className="h-8 px-2.5 rounded-md bg-[#9D4EDD] disabled:opacity-50 text-white text-xs font-medium"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </form>

          <div className="space-y-1.5">
            {preferences.map((pref) => (
              <div
                key={pref.id}
                className="p-2.5 rounded-lg bg-[#181529] border border-[#9D4EDD]/20 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="text-xs font-medium text-[#F4F3FA]">
                    {pref.key} <span className="text-[#9A94B8]">· {pref.category}</span>
                  </div>
                  <div className="text-xs text-[#9A94B8] truncate">{pref.value}</div>
                </div>
                <button
                  type="button"
                  onClick={() => onDeletePreference(pref.id)}
                  aria-label={`Forget ${pref.key}`}
                  className="p-1 text-[#9A94B8] hover:text-[#FF2A85]"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </section>

        {/* Recent Observed Habits */}
        <section className="space-y-2 pt-2 border-t border-[#9D4EDD]/20">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-[#F4F3FA] flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-[#9D4EDD]" />
              Observed Activity Log
            </span>
            <span className="text-[#9A94B8] font-mono-tabular">{habits.length} events</span>
          </div>
          <div className="space-y-1.5">
            {habits.slice(0, 8).map((h) => (
              <div
                key={h.id}
                className="px-3 py-2 rounded-md bg-[#151226] text-xs flex items-center justify-between gap-2"
              >
                <div className="truncate text-[#F4F3FA]">
                  {h.action}
                  {h.detail ? <span className="text-[#9A94B8]"> · {h.detail}</span> : null}
                </div>
                <span className="text-[11px] text-[#9A94B8] font-mono-tabular shrink-0">
                  {new Date(h.timestamp).toLocaleTimeString(undefined, {
                    hour: 'numeric',
                    minute: '2-digit',
                  })}
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};
