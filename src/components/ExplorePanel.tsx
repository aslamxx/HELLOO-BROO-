import React, { useState } from 'react';
import {
  CalendarPlus,
  ExternalLink,
  Globe,
  MapPin,
  Search,
  X,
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

export const ExplorePanel: React.FC<ExplorePanelProps> = ({
  googleConnected,
  onStageMutation,
  onClose,
}) => {
  const [mode, setMode] = useState<'search' | 'maps'>('search');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [answerText, setAnswerText] = useState('');
  const [webSources, setWebSources] = useState<GroundingWebSource[]>([]);
  const [mapPlaces, setMapPlaces] = useState<GroundingMapPlace[]>([]);
  const [coordsNote, setCoordsNote] = useState<string | null>(null);

  const runExplore = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = query.trim();
    if (!q || loading) return;
    setLoading(true);
    setError(null);
    setAnswerText('');
    setWebSources([]);
    setMapPlaces([]);

    try {
      if (mode === 'search') {
        const resp = await fetch('/api/search', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ query: q }),
        });
        const data = (await resp.json()) as {
          text?: string;
          sources?: GroundingWebSource[];
          error?: string;
        };
        if (!resp.ok) throw new Error(data.error || 'Search failed.');
        setAnswerText(data.text || '');
        setWebSources(data.sources || []);
      } else {
        let coords: { latitude: number; longitude: number } | undefined;
        if ('geolocation' in navigator) {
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
        setCoordsNote(
          coords
            ? `Grounded near ${coords.latitude.toFixed(3)}, ${coords.longitude.toFixed(3)}`
            : 'Using query location (browser GPS unavailable)'
        );

        const resp = await fetch('/api/maps', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            query: q,
            latitude: coords?.latitude,
            longitude: coords?.longitude,
          }),
        });
        const data = (await resp.json()) as {
          text?: string;
          places?: GroundingMapPlace[];
          error?: string;
        };
        if (!resp.ok) throw new Error(data.error || 'Maps lookup failed.');
        setAnswerText(data.text || '');
        setMapPlaces(data.places || []);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Explore lookup failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleScheduleVisit = (place: GroundingMapPlace) => {
    const start = new Date(Date.now() + 3600_000 * 2);
    start.setMinutes(0, 0, 0);
    const end = new Date(start.getTime() + 60 * 60_000);
    onStageMutation({
      type: 'create_event',
      title: googleConnected
        ? 'Schedule Visit in Google Calendar?'
        : 'Add Visit to Local Schedule?',
      targetName: `Visit: ${place.title}`,
      description: `Schedule a 1-hour visit to ${place.title} starting ${start.toLocaleString()}.`,
      requiresGoogleAuth: googleConnected,
      payload: {
        summary: `Visit: ${place.title}`,
        location: place.title,
        description: `Google Maps link: ${place.uri}`,
        startIso: start.toISOString(),
        endIso: end.toISOString(),
      },
    });
  };

  return (
    <div className="absolute inset-y-4 left-4 z-30 w-[calc(100%-2rem)] max-w-[540px] rounded-xl bg-[#0C0E18] border border-[#22D3EE]/30 shadow-2xl flex flex-col overflow-hidden">
      {/* Header */}
      <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-semibold text-[#F2F5FA]">
            Live Explore · Search & Maps
          </h2>
          <p className="text-xs text-[#8E9BB2]">
            Factual · Live Grounded · Google Search answers & Google Maps place discovery
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Explore"
          className="p-1.5 rounded-md text-[#8E9BB2] hover:text-[#F2F5FA] hover:bg-[#141827]"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Mode Switch + Query Form */}
      <div className="p-5 border-b border-white/10 space-y-3">
        <div className="flex items-center gap-1 bg-[#141827] p-1 rounded-lg border border-white/10">
          <button
            type="button"
            onClick={() => setMode('search')}
            className={`flex-1 py-1.5 text-xs font-semibold rounded-md flex items-center justify-center gap-1.5 transition-colors ${
              mode === 'search'
                ? 'bg-[#22D3EE]/20 text-[#22D3EE]'
                : 'text-[#8E9BB2] hover:text-[#F2F5FA]'
            }`}
          >
            <Globe className="w-3.5 h-3.5" />
            Google Search
          </button>
          <button
            type="button"
            onClick={() => setMode('maps')}
            className={`flex-1 py-1.5 text-xs font-semibold rounded-md flex items-center justify-center gap-1.5 transition-colors ${
              mode === 'maps'
                ? 'bg-[#E040A0] text-white'
                : 'text-[#8E9BB2] hover:text-[#F2F5FA]'
            }`}
          >
            <MapPin className="w-3.5 h-3.5" />
            Google Maps
          </button>
        </div>

        <form onSubmit={runExplore} className="flex items-center gap-2">
          <div className="relative flex-1 min-w-0">
            <Search className="w-3.5 h-3.5 text-[#8E9BB2] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                mode === 'search'
                  ? 'Ask anything live (e.g. "Latest James Webb deep-field discoveries")'
                  : 'Find places (e.g. "Quiet late-night coffee shops with Wi-Fi near me")'
              }
              className="w-full h-9 pl-8 pr-3 rounded-lg bg-[#141827] border border-white/12 text-xs text-[#F2F5FA] focus:outline-none focus:border-[#22D3EE]"
            />
          </div>
          <button
            type="submit"
            disabled={loading || !query.trim()}
            className="h-9 px-4 rounded-lg bg-[#22D3EE] hover:bg-[#67E8F9] disabled:opacity-50 text-[#05060B] text-xs font-semibold whitespace-nowrap shrink-0"
          >
            {loading ? 'Searching...' : 'Go'}
          </button>
        </form>
        {mode === 'maps' && coordsNote && (
          <p className="text-[11px] text-[#8E9BB2] font-mono-tabular">{coordsNote}</p>
        )}
      </div>

      {/* Results Area */}
      <div className="flex-1 overflow-y-auto custom-scroll p-5 space-y-4">
        {error && (
          <div className="p-3 rounded-lg bg-[#E040A0]/15 border border-[#E040A0]/35 text-xs text-[#F9A8D4]">
            {error}
          </div>
        )}

        {!answerText && !loading && !error && (
          <div className="text-center py-10 text-xs text-[#8E9BB2] space-y-1.5">
            <p className="text-[#F2F5FA] font-medium">
              {mode === 'search' ? 'Grounded Web Search Ready' : 'Google Maps Discovery Ready'}
            </p>
            <p>
              {mode === 'search'
                ? 'Pull verified up-to-date factual answers with source citations.'
                : 'Find spots near you and schedule visits directly to Google Calendar.'}
            </p>
          </div>
        )}

        {answerText && (
          <div className="p-4 rounded-lg bg-[#141827] border border-white/10 text-sm text-[#F2F5FA] leading-relaxed whitespace-pre-wrap">
            {answerText}
          </div>
        )}

        {/* Web Grounding Links */}
        {webSources.length > 0 && (
          <div className="space-y-2">
            <h3 className="text-xs font-semibold text-[#8E9BB2]">Verified Web Sources</h3>
            <div className="space-y-1.5">
              {webSources.map((src) => (
                <a
                  key={src.uri}
                  href={src.uri}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-2.5 rounded-lg bg-[#141827] hover:bg-[#1E243B] border border-white/10 flex items-center justify-between gap-2 text-xs text-[#F2F5FA]"
                >
                  <span className="truncate">{src.title}</span>
                  <ExternalLink className="w-3.5 h-3.5 text-[#22D3EE] shrink-0" />
                </a>
              ))}
            </div>
          </div>
        )}

        {/* Maps Grounding Places & Review Snippets */}
        {mapPlaces.length > 0 && (
          <div className="space-y-2.5">
            <h3 className="text-xs font-semibold text-[#8E9BB2]">Google Maps Places</h3>
            {mapPlaces.map((place) => (
              <div
                key={place.uri}
                className="p-3.5 rounded-lg bg-[#141827] border border-white/12 space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <a
                    href={place.uri}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sm font-semibold text-[#F2F5FA] hover:text-[#22D3EE] flex items-center gap-1.5"
                  >
                    <MapPin className="w-3.5 h-3.5 text-[#E040A0] shrink-0" />
                    <span>{place.title}</span>
                    <ExternalLink className="w-3 h-3 text-[#8E9BB2]" />
                  </a>
                  <button
                    type="button"
                    onClick={() => handleScheduleVisit(place)}
                    className="px-2.5 py-1 rounded-md bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-[11px] font-semibold flex items-center gap-1 whitespace-nowrap shrink-0"
                  >
                    <CalendarPlus className="w-3 h-3" />
                    Schedule Visit
                  </button>
                </div>
                {place.snippets.length > 0 && (
                  <div className="space-y-1">
                    {place.snippets.map((snip, i) => (
                      <p key={i} className="text-xs text-[#8E9BB2] italic">
                        "{snip}"
                      </p>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
