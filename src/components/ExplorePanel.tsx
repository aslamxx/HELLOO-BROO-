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
} from '../types/hellobro';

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
      title: googleConnected ? 'Schedule Visit in Google Calendar?' : 'Add Visit to Local Schedule?',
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
    <div className="absolute inset-y-4 left-4 z-30 w-[calc(100%-2rem)] max-w-[540px] rounded-xl bg-[#100E1B] border border-[#9D4EDD]/35 shadow-2xl flex flex-col overflow-hidden">
      {/* Header */}
      <div className="px-5 py-4 border-b border-[#9D4EDD]/20 flex items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-semibold text-[#F4F3FA]">
            Live Explore · Search & Maps
          </h2>
          <p className="text-xs text-[#9A94B8]">
            Real-time Google Search answers & Google Maps place discovery
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close Explore"
          className="p-1.5 rounded-md text-[#9A94B8] hover:text-[#F4F3FA] hover:bg-[#181529]"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Mode Switch + Query Form */}
      <div className="p-5 border-b border-[#9D4EDD]/20 space-y-3">
        <div className="flex items-center gap-1 bg-[#181529] p-1 rounded-lg border border-[#9D4EDD]/20">
          <button
            type="button"
            onClick={() => setMode('search')}
            className={`flex-1 py-1.5 text-xs font-semibold rounded-md flex items-center justify-center gap-1.5 transition-colors ${
              mode === 'search' ? 'bg-[#9D4EDD] text-white' : 'text-[#9A94B8] hover:text-[#F4F3FA]'
            }`}
          >
            <Globe className="w-3.5 h-3.5" />
            Google Search
          </button>
          <button
            type="button"
            onClick={() => setMode('maps')}
            className={`flex-1 py-1.5 text-xs font-semibold rounded-md flex items-center justify-center gap-1.5 transition-colors ${
              mode === 'maps' ? 'bg-[#FF2A85] text-white' : 'text-[#9A94B8] hover:text-[#F4F3FA]'
            }`}
          >
            <MapPin className="w-3.5 h-3.5" />
            Google Maps
          </button>
        </div>

        <form onSubmit={runExplore} className="flex items-center gap-2">
          <div className="relative flex-1 min-w-0">
            <Search className="w-3.5 h-3.5 text-[#9A94B8] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                mode === 'search'
                  ? 'Ask anything live (e.g. "Latest AI audio hardware drops")'
                  : 'Find places (e.g. "Late-night coffee shops with Wi-Fi near me")'
              }
              className="w-full h-9 pl-8 pr-3 rounded-lg bg-[#181529] border border-[#9D4EDD]/25 text-xs text-[#F4F3FA] focus:outline-none focus:border-[#B8FF00]"
            />
          </div>
          <button
            type="submit"
            disabled={loading || !query.trim()}
            className="h-9 px-4 rounded-lg bg-[#B8FF00] hover:bg-[#ccff33] disabled:opacity-50 text-[#07060D] text-xs font-semibold whitespace-nowrap shrink-0"
          >
            {loading ? 'Searching...' : 'Go'}
          </button>
        </form>
        {mode === 'maps' && coordsNote && (
          <p className="text-[11px] text-[#9A94B8] font-mono-tabular">{coordsNote}</p>
        )}
      </div>

      {/* Results Area */}
      <div className="flex-1 overflow-y-auto custom-scroll p-5 space-y-4">
        {error && (
          <div className="p-3 rounded-lg bg-[#FF2A85]/15 border border-[#FF2A85]/35 text-xs text-[#FF2A85]">
            {error}
          </div>
        )}

        {!answerText && !loading && !error && (
          <div className="text-center py-10 text-xs text-[#9A94B8] space-y-1.5">
            <p className="text-[#F4F3FA] font-medium">
              {mode === 'search' ? 'Grounded Web Search Ready' : 'Google Maps Discovery Ready'}
            </p>
            <p>
              {mode === 'search'
                ? 'Pull verified up-to-date answers with source citations.'
                : 'Find spots near you and schedule visits directly to Google Calendar.'}
            </p>
          </div>
        )}

        {answerText && (
          <div className="p-4 rounded-lg bg-[#181529] border border-[#9D4EDD]/20 text-sm text-[#F4F3FA] leading-relaxed whitespace-pre-wrap">
            {answerText}
          </div>
        )}

        {/* Web Grounding Links */}
        {webSources.length > 0 && (
          <div className="space-y-2">
            <h3 className="text-xs font-semibold text-[#9A94B8]">Verified Web Sources</h3>
            <div className="space-y-1.5">
              {webSources.map((src) => (
                <a
                  key={src.uri}
                  href={src.uri}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-2.5 rounded-lg bg-[#181529] hover:bg-[#221D3A] border border-[#9D4EDD]/20 flex items-center justify-between gap-2 text-xs text-[#F4F3FA]"
                >
                  <span className="truncate">{src.title}</span>
                  <ExternalLink className="w-3.5 h-3.5 text-[#B8FF00] shrink-0" />
                </a>
              ))}
            </div>
          </div>
        )}

        {/* Maps Grounding Places & Review Snippets */}
        {mapPlaces.length > 0 && (
          <div className="space-y-2.5">
            <h3 className="text-xs font-semibold text-[#9A94B8]">Google Maps Places</h3>
            {mapPlaces.map((place) => (
              <div
                key={place.uri}
                className="p-3.5 rounded-lg bg-[#181529] border border-[#9D4EDD]/25 space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <a
                    href={place.uri}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sm font-semibold text-[#F4F3FA] hover:text-[#B8FF00] flex items-center gap-1.5"
                  >
                    <MapPin className="w-3.5 h-3.5 text-[#FF2A85] shrink-0" />
                    <span>{place.title}</span>
                    <ExternalLink className="w-3 h-3 text-[#9A94B8]" />
                  </a>
                  <button
                    type="button"
                    onClick={() => handleScheduleVisit(place)}
                    className="px-2.5 py-1 rounded-md bg-[#9D4EDD] hover:bg-[#8B3FD4] text-white text-[11px] font-semibold flex items-center gap-1 whitespace-nowrap shrink-0"
                  >
                    <CalendarPlus className="w-3 h-3" />
                    Schedule Visit
                  </button>
                </div>
                {place.snippets.length > 0 && (
                  <div className="space-y-1">
                    {place.snippets.map((snip, i) => (
                      <p key={i} className="text-xs text-[#9A94B8] italic">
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
