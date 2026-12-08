import React, { useState } from 'react';
import {
  Loader2,
  Play,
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
  SmartRoomState,
  TaskItem,
} from '../types/eon';

interface AdaptiveBrainPanelProps {
  preferences: AdaptivePreference[];
  habits: HabitEvent[];
  routines: LearnedRoutine[];
  smartRoom: SmartRoomState;
  events: CalendarEventItem[];
  tasks: TaskItem[];
  onAddPreference: (
    key: string,
    value: string,
    category: AdaptivePreference['category']
  ) => Promise<void>;
  onDeletePreference: (id: string) => void;
  onSaveSuggestedRoutine: (
    routine: AdaptiveAnalysisResult['suggestedRoutines'][number]
  ) => Promise<void>;
  onRunRoutine: (routine: LearnedRoutine) => void;
  onDeleteRoutine: (routineId: string) => void;
  onClose: () => void;
}

export const AdaptiveBrainPanel: React.FC<AdaptiveBrainPanelProps> = ({
  preferences,
  routines,
  events,
  tasks,
  onAddPreference,
  onDeletePreference,
  onSaveSuggestedRoutine,
  onRunRoutine,
  onDeleteRoutine,
}) => {
  const [prefKey, setPrefKey] = useState('');
  const [prefVal, setPrefVal] = useState('');
  const [goal, setGoal] = useState('');
  const [optimizing, setOptimizing] = useState(false);
  const [analysis, setAnalysis] = useState<AdaptiveAnalysisResult | null>(null);
  const [optError, setOptError] = useState<string | null>(null);

  const handleAddPref = async (e: React.FormEvent) => {
    e.preventDefault();
    const k = prefKey.trim();
    const v = prefVal.trim();
    if (!k || !v) return;
    setPrefKey('');
    setPrefVal('');
    await onAddPreference(k, v, 'schedule');
  };

  const handleOptimizeDay = async () => {
    if (optimizing) return;
    setOptimizing(true);
    setOptError(null);
    try {
      const resp = await fetch('/api/think', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          goal: goal.trim() || 'Maximize deep focus and smooth transitions today',
          events,
          tasks,
        }),
      });
      const data = (await resp.json()) as {
        analysis?: AdaptiveAnalysisResult;
        error?: string;
      };
      if (!resp.ok || !data.analysis) {
        throw new Error(data.error || `Optimization failed (${resp.status})`);
      }
      setAnalysis(data.analysis);
    } catch (err) {
      setOptError(err instanceof Error ? err.message : 'Unable to optimize day.');
    } finally {
      setOptimizing(false);
    }
  };

  return (
    <section className="relative w-full h-full bg-[#08080A] overflow-hidden flex flex-col">
      <div className="relative z-10 flex-1 min-h-0 max-w-4xl w-full mx-auto px-4 sm:px-6 pt-[78px] pb-6 flex flex-col">
        <div className="flex-1 min-h-0 tab-scroll-container space-y-6 pb-8">
          {/* Element 1: Day Optimizer */}
          <div className="tab-scroll-item rounded-2xl eon-smoked-surface p-5 sm:p-6 space-y-4">
            <h2 className="text-sm font-semibold text-[#F4F4F6]">Day Optimizer</h2>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={goal}
                onChange={(e) => setGoal(e.target.value)}
                placeholder="Focus goal for today..."
                className="flex-1 min-w-0 h-10 px-3.5 rounded-xl bg-[#0B0C0E] border border-white/[0.08] text-sm text-[#F4F4F6] placeholder-[#71717A] focus:outline-none focus:border-[#A855F7]/60"
              />
              <button
                type="button"
                onClick={() => void handleOptimizeDay()}
                disabled={optimizing}
                className="h-10 px-4 rounded-xl bg-[#A855F7] hover:bg-[#9333EA] disabled:opacity-45 text-xs font-semibold text-[#F4F4F6] inline-flex items-center justify-center gap-1.5 shrink-0 transition-colors whitespace-nowrap"
              >
                {optimizing ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5" />
                )}
                <span>{optimizing ? 'Optimizing' : 'Optimize'}</span>
              </button>
            </div>

            {optError && <div className="text-xs text-[#FDA4AF]">{optError}</div>}

            {analysis && (
              <div className="rounded-xl border border-white/[0.08] bg-[#0B0C0E] p-4 space-y-3">
                <p className="text-sm text-[#F4F4F6] leading-relaxed">{analysis.summary}</p>
                {analysis.dayPlan.length > 0 && (
                  <ul className="space-y-1.5 text-xs text-[#A1A1AA]">
                    {analysis.dayPlan.map((step, idx) => (
                      <li key={idx}>
                        <span className="font-mono text-[#C084FC]">{step.timeWindow}</span> —{' '}
                        {step.focus}
                      </li>
                    ))}
                  </ul>
                )}
                {analysis.suggestedRoutines.length > 0 && (
                  <div className="pt-2 border-t border-white/[0.08] space-y-2">
                    {analysis.suggestedRoutines.slice(0, 2).map((sr, idx) => (
                      <div key={idx} className="flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="text-xs font-medium text-[#F4F4F6] truncate">
                            {sr.name}
                          </div>
                          <div className="text-xs text-[#71717A] truncate">{sr.description}</div>
                        </div>
                        <button
                          type="button"
                          onClick={() => void onSaveSuggestedRoutine(sr)}
                          className="h-8 px-3 rounded-lg bg-[#A855F7]/20 border border-[#A855F7]/45 text-xs font-medium text-[#F4F4F6] shrink-0 whitespace-nowrap"
                        >
                          Save
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Element 2: Saved Routines */}
          <div className="tab-scroll-item rounded-2xl eon-smoked-surface p-5 sm:p-6 space-y-3">
            <h2 className="text-sm font-semibold text-[#F4F4F6]">Saved Routines</h2>
            {routines.length === 0 ? (
              <div className="text-xs text-[#71717A]">No routines saved yet.</div>
            ) : (
              <div className="space-y-2">
                {routines.map((r) => (
                  <div
                    key={r.id}
                    className="rounded-xl border border-white/[0.08] bg-[#0B0C0E] px-4 py-3 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-[#F4F4F6] truncate">{r.name}</div>
                      <div className="text-xs text-[#71717A] truncate">{r.description}</div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onRunRoutine(r)}
                        className="h-8 px-3 rounded-lg bg-[#A855F7]/20 hover:bg-[#A855F7]/30 border border-[#A855F7]/45 text-xs font-medium text-[#F4F4F6] inline-flex items-center gap-1 whitespace-nowrap"
                      >
                        <Play className="w-3 h-3" />
                        Run
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteRoutine(r.id)}
                        aria-label={`Delete ${r.name}`}
                        className="h-8 w-8 rounded-lg text-[#71717A] hover:text-[#FDA4AF] flex items-center justify-center"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Element 3: Personal Memory */}
          <div className="tab-scroll-item rounded-2xl eon-smoked-surface p-5 sm:p-6 space-y-3">
            <h2 className="text-sm font-semibold text-[#F4F4F6]">Personal Memory</h2>
            <form onSubmit={(e) => void handleAddPref(e)} className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={prefKey}
                onChange={(e) => setPrefKey(e.target.value)}
                placeholder="Topic (e.g., Work Hours)"
                className="sm:w-44 h-9 px-3 rounded-xl bg-[#0B0C0E] border border-white/[0.08] text-xs text-[#F4F4F6] placeholder-[#71717A] focus:outline-none focus:border-[#A855F7]/60"
              />
              <input
                type="text"
                value={prefVal}
                onChange={(e) => setPrefVal(e.target.value)}
                placeholder="Detail (e.g., 9am – 5pm deep focus)"
                className="flex-1 min-w-0 h-9 px-3 rounded-xl bg-[#0B0C0E] border border-white/[0.08] text-xs text-[#F4F4F6] placeholder-[#71717A] focus:outline-none focus:border-[#A855F7]/60"
              />
              <button
                type="submit"
                disabled={!prefKey.trim() || !prefVal.trim()}
                className="h-9 px-3.5 rounded-xl bg-[#A855F7]/20 hover:bg-[#A855F7]/30 disabled:opacity-40 border border-[#A855F7]/45 text-xs font-medium text-[#F4F4F6] inline-flex items-center justify-center gap-1 shrink-0 whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                Save
              </button>
            </form>

            {preferences.length > 0 && (
              <div className="space-y-1.5 pt-1">
                {preferences.map((pref) => (
                  <div
                    key={pref.id}
                    className="rounded-xl border border-white/[0.08] bg-[#0B0C0E] px-3.5 py-2.5 flex items-center justify-between gap-3"
                  >
                    <div className="text-xs text-[#E4E4E7] min-w-0 truncate">
                      <span className="font-medium text-[#F4F4F6]">{pref.key}:</span> {pref.value}
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeletePreference(pref.id)}
                      aria-label={`Delete ${pref.key}`}
                      className="text-[#71717A] hover:text-[#FDA4AF] shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
