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
} from '../types/eon';

interface AdaptiveBrainPanelProps {
  preferences: AdaptivePreference[];
  habits: HabitEvent[];
  routines: LearnedRoutine[];
  tasks: TaskItem[];
  events: CalendarEventItem[];
  onAddPreference: (
    key: string,
    value: string,
    category: AdaptivePreference['category']
  ) => Promise<void>;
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
          colorHex: s.bulbColorHex || '#22D3EE',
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
    <div className="absolute inset-y-4 left-4 z-30 w-[calc(100%-2rem)] max-w-[580px] rounded-xl bg-[#0C0E18] border border-[#22D3EE]/30 shadow-2xl flex flex-col overflow-hidden">
      {/* Header */}
      <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-semibold text-[#F2F5FA] flex items-center gap-2">
            <Brain className="w-5 h-5 text-[#22D3EE]" />
            EON Adaptive Cortex
          </h2>
          <p className="text-xs text-[#8E9BB2]">
            Persistent habit memory · High Thinking schedule & routine synthesizer
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Adaptive Brain"
          className="p-1.5 rounded-md text-[#8E9BB2] hover:text-[#F2F5FA] hover:bg-[#141827]"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto custom-scroll p-5 space-y-5">
        {/* Deep Thinking Routine & Day Optimizer */}
        <form
          onSubmit={handleRunHighThinking}
          className="p-4 rounded-lg bg-[#141827] border border-white/10 space-y-3"
        >
          <div className="flex items-center justify-between">
            <div className="text-sm font-semibold text-[#F2F5FA]">
              Deep Thinking Schedule & Routine Optimizer
            </div>
            <span className="text-[11px] text-[#22D3EE] font-mono-tabular">Thinking: High</span>
          </div>
          <textarea
            rows={2}
            value={goalPrompt}
            onChange={(e) => setGoalPrompt(e.target.value)}
            placeholder="Optional focus (e.g. 'Optimize my evening around deep research and a calm wind-down, and propose two voice routines')..."
            className="w-full p-2.5 rounded-md bg-[#0C0E18] border border-white/12 text-xs text-[#F2F5FA] placeholder:text-[#8E9BB2]/70 focus:outline-none focus:border-[#22D3EE]"
          />
          <button
            type="submit"
            disabled={analyzing}
            className="w-full h-9 rounded-lg bg-[#22D3EE] hover:bg-[#67E8F9] disabled:opacity-60 text-[#05060B] text-xs font-semibold flex items-center justify-center gap-2 transition-colors"
          >
            <Sparkles className="w-4 h-4" />
            {analyzing
              ? 'Synthesizing Your Habits & Schedule...'
              : 'Analyze Habits & Generate Routines'}
          </button>
          {error && <p className="text-xs text-[#E040A0]">{error}</p>}
        </form>

        {/* High Thinking Results */}
        {analysis && (
          <div className="space-y-4">
            <div className="p-4 rounded-lg bg-[#101424] border border-[#22D3EE]/35 space-y-2">
              <div className="text-xs font-semibold text-[#22D3EE]">EON Synthesis Brief</div>
              <p className="text-sm text-[#F2F5FA] leading-relaxed">{analysis.summary}</p>
            </div>

            {analysis.dayPlan?.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-xs font-semibold text-[#F2F5FA]">Adaptive Day Plan</h3>
                <div className="space-y-2">
                  {analysis.dayPlan.map((block, idx) => (
                    <div
                      key={idx}
                      className="p-3 rounded-lg bg-[#141827] border border-white/10 space-y-1"
                    >
                      <div className="text-xs font-mono-tabular text-[#22D3EE]">
                        {block.timeWindow}
                      </div>
                      <div className="text-sm font-medium text-[#F2F5FA]">{block.focus}</div>
                      <div className="text-xs text-[#8E9BB2]">{block.roomSuggestion}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {analysis.suggestedRoutines?.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-xs font-semibold text-[#F2F5FA]">Proposed Voice Routines</h3>
                <div className="space-y-2.5">
                  {analysis.suggestedRoutines.map((r, idx) => {
                    const adopted = savedRoutineNames.has(r.name);
                    return (
                      <div
                        key={idx}
                        className="p-3.5 rounded-lg bg-[#141827] border border-white/12 space-y-2"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="text-sm font-semibold text-[#F2F5FA]">{r.name}</div>
                            <div className="text-xs text-[#E040A0] font-mono-tabular">
                              "{r.triggerPhrase}"
                            </div>
                          </div>
                          <button
                            type="button"
                            disabled={adopted}
                            onClick={() => handleAdoptSuggestedRoutine(r)}
                            className={`px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap shrink-0 ${
                              adopted
                                ? 'bg-[#172038] text-[#22D3EE]'
                                : 'bg-[#8B5CF6] hover:bg-[#7C3AED] text-white'
                            }`}
                          >
                            {adopted ? 'Added to Deck' : 'Save Routine'}
                          </button>
                        </div>
                        <p className="text-xs text-[#8E9BB2]">{r.description}</p>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {analysis.learnedInsights?.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-xs font-semibold text-[#F2F5FA]">New Patterns Detected</h3>
                <div className="space-y-1.5">
                  {analysis.learnedInsights.map((ins, idx) => (
                    <div
                      key={idx}
                      className="p-2.5 rounded-lg bg-[#141827] border border-white/10 flex items-center justify-between gap-2"
                    >
                      <div className="text-xs">
                        <span className="font-semibold text-[#F2F5FA]">{ins.key}:</span>{' '}
                        <span className="text-[#8E9BB2]">{ins.value}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onAddPreference(ins.key, ins.value, ins.category || 'vibe')}
                        className="text-xs text-[#22D3EE] hover:underline whitespace-nowrap shrink-0"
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
        <section className="space-y-2.5 pt-2 border-t border-white/10">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold text-[#F2F5FA]">Learned Memory</h3>
            <span className="text-xs text-[#8E9BB2] font-mono-tabular">
              {preferences.length} traits
            </span>
          </div>

          <form onSubmit={handlePrefSubmit} className="flex items-center gap-2">
            <input
              type="text"
              value={prefKey}
              onChange={(e) => setPrefKey(e.target.value)}
              placeholder="Trait (e.g. Study Temp)"
              className="w-36 h-8 px-2.5 rounded-md bg-[#141827] border border-white/12 text-xs text-[#F2F5FA]"
            />
            <input
              type="text"
              value={prefVal}
              onChange={(e) => setPrefVal(e.target.value)}
              placeholder="Preference value..."
              className="flex-1 min-w-0 h-8 px-2.5 rounded-md bg-[#141827] border border-white/12 text-xs text-[#F2F5FA]"
            />
            <select
              value={prefCat}
              onChange={(e) => setPrefCat(e.target.value as AdaptivePreference['category'])}
              className="h-8 px-2 rounded-md bg-[#141827] border border-white/12 text-xs text-[#F2F5FA]"
            >
              <option value="room">Room</option>
              <option value="schedule">Schedule</option>
              <option value="vibe">Vibe</option>
              <option value="voice">Voice</option>
            </select>
            <button
              type="submit"
              disabled={!prefKey.trim() || !prefVal.trim()}
              className="h-8 px-2.5 rounded-md bg-[#8B5CF6] disabled:opacity-50 text-white text-xs font-medium"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </form>

          <div className="space-y-1.5">
            {preferences.map((pref) => (
              <div
                key={pref.id}
                className="p-2.5 rounded-lg bg-[#141827] border border-white/10 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="text-xs font-medium text-[#F2F5FA]">
                    {pref.key} <span className="text-[#8E9BB2]">· {pref.category}</span>
                  </div>
                  <div className="text-xs text-[#8E9BB2] truncate">{pref.value}</div>
                </div>
                <button
                  type="button"
                  onClick={() => onDeletePreference(pref.id)}
                  aria-label={`Forget ${pref.key}`}
                  className="p-1 text-[#8E9BB2] hover:text-[#E040A0]"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </section>

        {/* Recent Observed Habits */}
        <section className="space-y-2 pt-2 border-t border-white/10">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-[#F2F5FA] flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-[#8B5CF6]" />
              Observed Activity Log
            </span>
            <span className="text-[#8E9BB2] font-mono-tabular">{habits.length} events</span>
          </div>
          <div className="space-y-1.5">
            {habits.slice(0, 8).map((h) => (
              <div
                key={h.id}
                className="px-3 py-2 rounded-md bg-[#101424] text-xs flex items-center justify-between gap-2"
              >
                <div className="truncate text-[#F2F5FA]">
                  {h.action}
                  {h.detail ? <span className="text-[#8E9BB2]"> · {h.detail}</span> : null}
                </div>
                <span className="text-[11px] text-[#8E9BB2] font-mono-tabular shrink-0">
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
