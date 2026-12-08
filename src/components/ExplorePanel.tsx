import React, { useState } from 'react';
import {
  ExternalLink,
  Globe,
  Loader2,
  MapPin,
  Plus,
  Search,
} from 'lucide-react';
import type {
  GroundingMapPlace,
  GroundingWebSource,
  PendingWorkspaceMutation,
} from '../types/eon';

interface ExplorePanelProps {
  googleConnected: boolean;
  onStageMutation: (mutation: Omit<PendingWorkspaceMutation, 'id'>) => void;
  onClose: () => void;
}

interface SearchResultState {
  text: string;
  sources: GroundingWebSource[];
  places: GroundingMapPlace[];
}

export const ExplorePanel: React.FC<ExplorePanelProps> = ({
  googleConnected,
  onStageMutation,
}) => {
  const [mode, setMode] = useState<'web' | 'places'>('web');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<SearchResultState | null>(null);

  const runSearch = async () => {
    const q = query.trim();
    if (!q || loading) return;
    setLoading(true);
    setError(null);
    try {
      let coords: { latitude: number; longitude: number } | undefined;
      if (mode === 'places' && navigator.geolocation) {
        coords = await new Promise((resolve) => {
          navigator.geolocation.getCurrentPosition(
            (pos) =>
              resolve({
                latitude: pos.coords.latitude,
                longitude: pos.coords.longitude,
              }),
            () => resolve(undefined),
            { timeout: 3500 }
          );
        });
      }

      const endpoint = mode === 'web' ? '/api/search' : '/api/maps';
      const resp = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          mode === 'places' && coords
            ? { query: q, latitude: coords.latitude, longitude: coords.longitude }
            : { query: q }
        ),
      });
      const data = (await resp.json()) as {
        text?: string;
        sources?: GroundingWebSource[];
        places?: GroundingMapPlace[];
        error?: string;
      };
      if (!resp.ok) {
        throw new Error(data.error || `Search failed (${resp.status})`);
      }
      setResult({
        text: data.text || '',
        sources: Array.isArray(data.sources) ? data.sources : [],
        places: Array.isArray(data.places) ? data.places : [],
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Search failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="relative w-full h-full bg-[#08080A] overflow-hidden flex flex-col">
      <div className="relative z-10 flex-1 min-h-0 max-w-3xl w-full mx-auto px-4 sm:px-6 pt-[78px] pb-6 flex flex-col gap-6">
        {/* Element 1: Mode Switcher & Search Bar */}
        <div className="space-y-3 shrink-0">
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#0B0C0E] border border-white/[0.08]">
            <button
              type="button"
              onClick={() => setMode('web')}
              className={`h-8 px-3.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                mode === 'web'
                  ? 'bg-[#A855F7]/22 text-[#F4F4F6] border border-[#A855F7]/45'
                  : 'text-[#71717A] hover:text-[#F4F4F6] border border-transparent'
              }`}
            >
              <Globe className="w-3.5 h-3.5" />
              Web
            </button>
            <button
              type="button"
              onClick={() => setMode('places')}
              className={`h-8 px-3.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                mode === 'places'
                  ? 'bg-[#A855F7]/22 text-[#F4F4F6] border border-[#A855F7]/45'
                  : 'text-[#71717A] hover:text-[#F4F4F6] border border-transparent'
              }`}
            >
              <MapPin className="w-3.5 h-3.5" />
              Places
            </button>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void runSearch();
            }}
            className="rounded-2xl eon-smoked-surface p-2 flex items-center gap-2"
          >
            <Search className="w-4 h-4 text-[#71717A] ml-2.5 shrink-0" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={mode === 'web' ? 'Search the web...' : 'Search nearby places...'}
              className="flex-1 min-w-0 h-10 bg-transparent text-sm text-[#F4F4F6] placeholder-[#71717A] focus:outline-none"
            />
            <button
              type="submit"
              disabled={loading || !query.trim()}
              className="h-10 px-4 rounded-xl bg-[#A855F7] hover:bg-[#9333EA] disabled:opacity-40 text-xs font-semibold text-[#F4F4F6] inline-flex items-center gap-1.5 shrink-0 transition-colors whitespace-nowrap"
            >
              {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
              <span>{loading ? 'Searching' : 'Search'}</span>
            </button>
          </form>

          {error && (
            <div className="rounded-xl border border-[#F43F5E]/35 bg-[#F43F5E]/10 px-4 py-2.5 text-xs text-[#FDA4AF]">
              {error}
            </div>
          )}
        </div>

        {/* Elements 2 & 3: Grounded Answer + Sources / Places */}
        <div className="flex-1 min-h-0 tab-scroll-container space-y-6 pb-8">
          {result && (
            <>
              <div className="tab-scroll-item rounded-2xl eon-smoked-surface p-6 text-[14.5px] leading-[1.75] text-[#F4F4F6] whitespace-pre-wrap">
                {result.text}
              </div>

              {(result.places.length > 0 || result.sources.length > 0) && (
                <div className="tab-scroll-item space-y-2.5">
                  {result.places.map((p, idx) => (
                    <div
                      key={`${p.uri}-${idx}`}
                      className="rounded-xl border border-white/[0.08] bg-[#0B0C0E] px-4 py-3 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-[#F4F4F6] truncate">
                          {p.title}
                        </div>
                        {p.snippets?.[0] && (
                          <div className="text-xs text-[#71717A] truncate mt-0.5">
                            {p.snippets[0]}
                          </div>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <a
                          href={p.uri}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="h-8 px-3 rounded-lg border border-white/[0.08] bg-white/[0.04] hover:border-[#A855F7]/50 text-xs text-[#F4F4F6] inline-flex items-center gap-1 whitespace-nowrap"
                        >
                          Maps
                          <ExternalLink className="w-3 h-3" />
                        </a>
                        <button
                          type="button"
                          onClick={() =>
                            onStageMutation({
                              type: 'create_task',
                              title: 'Save Place as Task?',
                              targetName: `Visit ${p.title}`,
                              description: p.uri,
                              requiresGoogleAuth: googleConnected,
                              payload: { title: `Visit ${p.title}`, notes: p.uri },
                            })
                          }
                          className="h-8 px-2.5 rounded-lg bg-[#A855F7]/18 border border-[#A855F7]/40 text-xs text-[#F4F4F6] inline-flex items-center gap-1 whitespace-nowrap"
                        >
                          <Plus className="w-3 h-3" />
                          Task
                        </button>
                      </div>
                    </div>
                  ))}

                  {result.sources.map((s, idx) => (
                    <a
                      key={`${s.uri}-${idx}`}
                      href={s.uri}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-xl border border-white/[0.08] bg-[#0B0C0E] hover:border-[#A855F7]/45 px-4 py-3 flex items-center justify-between gap-3 transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-[#F4F4F6] truncate">{s.title}</div>
                        <div className="text-xs text-[#71717A] truncate mt-0.5">{s.uri}</div>
                      </div>
                      <ExternalLink className="w-3.5 h-3.5 text-[#71717A] shrink-0" />
                    </a>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </section>
  );
};
