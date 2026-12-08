import React, { useState } from 'react';
import {
  ArrowLeft,
  CalendarPlus,
  ExternalLink,
  Globe,
  Loader2,
  MapPin,
  Search,
} from 'lucide-react';
import type {
  GroundingMapPlace,
  GroundingWebSource,
  PendingWorkspaceMutation,
  PrivacySettings,
} from '../types/eon';
import { buildPrivacyRequestHeaders } from '../services/privateVault';
import { ExploreCompassEmblem } from './StudioEmblems';

interface ExplorePanelProps {
  googleConnected: boolean;
  privacySettings?: PrivacySettings;
  onOpenPrivacyShield?: () => void;
  onStageMutation: (mutation: Omit<PendingWorkspaceMutation, 'id'>) => void;
  onClose: () => void;
}

const SEARCH_PROMPTS = [
  'Latest breakthroughs in spatial AI hardware',
  'Smart home Matter protocol updates this month',
  'Best productivity habits for deep work',
];

const MAPS_PROMPTS = [
  'Quiet specialty coffee shops open now nearby',
  'Late-night dining spots with great atmosphere',
  'Co-working spaces with fast Wi-Fi nearby',
];

function isSafeExternalHref(uri: string): boolean {
  try {
    const parsed = new URL(uri);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export const ExplorePanel: React.FC<ExplorePanelProps> = ({
  googleConnected,
  privacySettings,
  onOpenPrivacyShield,
  onStageMutation,
  onClose,
}) => {
  const [mode, setMode] = useState<'search' | 'maps'>('search');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [answer, setAnswer] = useState('');
  const [webSources, setWebSources] = useState<GroundingWebSource[]>([]);
  const [mapPlaces, setMapPlaces] = useState<GroundingMapPlace[]>([]);
  const [coords, setCoords] = useState<{ latitude: number; longitude: number } | null>(null);
  const [locating, setLocating] = useState(false);

  const searchBlockedByPrivacy = Boolean(
    privacySettings &&
      (privacySettings.posture === 'airgapped_local' || !privacySettings.allowWebSearchAndMaps)
  );

  const requestLocation = (): Promise<{ latitude: number; longitude: number } | null> => {
    if (privacySettings && !privacySettings.allowLocationCapture) {
      return Promise.resolve(null);
    }
    return new Promise((resolve) => {
      if (!navigator.geolocation) {
        resolve(null);
        return;
      }
      setLocating(true);
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const next = {
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
          };
          setCoords(next);
          setLocating(false);
          resolve(next);
        },
        () => {
          setLocating(false);
          resolve(null);
        },
        { enableHighAccuracy: false, timeout: 5000 }
      );
    });
  };

  const runExplore = async (customQuery?: string, overrideMode?: 'search' | 'maps') => {
    const targetQuery = (customQuery ?? query).trim();
    const targetMode = overrideMode ?? mode;
    if (!targetQuery || loading) return;

    if (searchBlockedByPrivacy) {
      setError(
        'Blocked by Private JARVIS Shield: External Web Search & Maps are turned off so your queries never leave your private space. Open Privacy Shield to enable them when needed.'
      );
      onOpenPrivacyShield?.();
      return;
    }

    setQuery(targetQuery);
    setMode(targetMode);
    setLoading(true);
    setError(null);

    const privacyHeaders = privacySettings ? buildPrivacyRequestHeaders(privacySettings) : {};

    try {
      if (targetMode === 'search') {
        const resp = await fetch('/api/search', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...privacyHeaders,
          },
          body: JSON.stringify({ query: targetQuery }),
        });
        const data = (await resp.json()) as {
          text?: string;
          sources?: GroundingWebSource[];
          error?: string;
        };
        if (!resp.ok) throw new Error(data.error || 'Web search failed.');
        setAnswer(data.text || '');
        setWebSources(data.sources || []);
        setMapPlaces([]);
      } else {
        const loc = coords || (await requestLocation());
        const resp = await fetch('/api/maps', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...privacyHeaders,
          },
          body: JSON.stringify({
            query: targetQuery,
            latitude: loc?.latitude,
            longitude: loc?.longitude,
          }),
        });
        const data = (await resp.json()) as {
          text?: string;
          places?: GroundingMapPlace[];
          error?: string;
        };
        if (!resp.ok) throw new Error(data.error || 'Places search failed.');
        setAnswer(data.text || '');
        setMapPlaces(data.places || []);
        setWebSources([]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to complete search.');
    } finally {
      setLoading(false);
    }
  };

  const handleSavePlaceToCalendar = (place: GroundingMapPlace) => {
    const start = new Date(Date.now() + 2 * 60 * 60 * 1000);
    const end = new Date(start.getTime() + 60 * 60 * 1000);
    onStageMutation({
      type: 'create_event',
      title: `Visit ${place.title}`,
      description: 'Schedule this place on your Calendar.',
      targetName: place.title,
      requiresGoogleAuth: googleConnected,
      payload: {
        summary: `Visit ${place.title}`,
        location: place.title,
        description: place.uri ? `Google Maps: ${place.uri}` : 'Found in EON Explore',
        startIso: start.toISOString(),
        endIso: end.toISOString(),
      },
    });
  };

  const prompts = mode === 'search' ? SEARCH_PROMPTS : MAPS_PROMPTS;

  return (
    <section
      aria-label="Explore Web and Places Studio"
      className="absolute inset-0 z-30 obsidian-studio flex flex-col overflow-hidden"
    >
      {/* Top Studio Header */}
      <div className="shrink-0 px-4 sm:px-6 lg:px-8 py-4 border-b border-[rgba(217,70,239,0.2)] bg-[rgba(12,10,20,0.88)]">
        <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-3">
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
              <ExploreCompassEmblem className="w-4 h-4" />
            </div>

            <div className="min-w-0">
              <h1 className="font-display text-base sm:text-lg font-semibold text-[#FFF5FC] truncate">
                Live Explore
              </h1>
              <p className="text-xs text-[#B5AFC9] truncate">
                Real-time web citations & nearby places
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 p-1 rounded-xl bg-[#0D0B16] border border-white/10 shrink-0">
            <button
              type="button"
              onClick={() => setMode('search')}
              className={`min-h-[34px] px-3 rounded-lg text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 touch-manipulation transition-all ${
                mode === 'search'
                  ? 'uai-btn-primary'
                  : 'text-[#C7C3D8] hover:text-white'
              }`}
            >
              <Globe className="w-3.5 h-3.5" />
              <span>Web Search</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('maps')}
              className={`min-h-[34px] px-3 rounded-lg text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 touch-manipulation transition-all ${
                mode === 'maps'
                  ? 'uai-btn-primary'
                  : 'text-[#C7C3D8] hover:text-white'
              }`}
            >
              <MapPin className="w-3.5 h-3.5" />
              <span>Places</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 min-h-0 overflow-y-auto custom-scroll px-4 sm:px-6 lg:px-8 py-6 pb-24 md:pb-8">
        <div className="max-w-5xl mx-auto space-y-6">
          {/* Search Bar Card */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void runExplore();
            }}
            className="rounded-2xl obsidian-card p-4 sm:p-5 space-y-3.5"
          >
            <div className="flex flex-col sm:flex-row gap-2.5">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[#B5AFC9] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={
                    mode === 'search'
                      ? 'Search live news, docs, or real-time facts...'
                      : 'Find restaurants, studios, or places nearby...'
                  }
                  className="w-full min-h-[44px] pl-10 pr-4 rounded-xl bg-[#0A0912] border border-white/12 focus:border-[#F472B6]/60 text-sm text-[#FFF5FC] placeholder-[#7F7896] outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={loading || !query.trim()}
                className="min-h-[44px] px-5 rounded-xl uai-btn-primary text-xs font-semibold flex items-center justify-center gap-2 whitespace-nowrap shrink-0 disabled:opacity-45 touch-manipulation"
              >
                {loading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Search className="w-4 h-4" />
                )}
                <span>{mode === 'search' ? 'Search Web' : 'Find Places'}</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {prompts.map((sample) => (
                <button
                  key={sample}
                  type="button"
                  onClick={() => void runExplore(sample, mode)}
                  className="min-h-[32px] px-3 py-1 rounded-lg bg-white/4 hover:bg-[#D946EF]/15 border border-white/8 hover:border-[#F472B6]/40 text-xs text-[#D6CBE6] hover:text-white transition-colors touch-manipulation"
                >
                  {sample}
                </button>
              ))}
              {mode === 'maps' && (
                <button
                  type="button"
                  onClick={() => void requestLocation()}
                  disabled={locating}
                  className="min-h-[32px] px-3 py-1 rounded-lg bg-[#A855F7]/15 border border-[#A855F7]/35 text-xs text-[#E879F9] flex items-center gap-1.5 whitespace-nowrap shrink-0 touch-manipulation"
                >
                  <MapPin className="w-3 h-3" />
                  <span>
                    {locating
                      ? 'Locating...'
                      : coords
                        ? 'Location Ready'
                        : 'Use Current Location'}
                  </span>
                </button>
              )}
            </div>
          </form>

          {error && (
            <div className="rounded-xl bg-[#3B1020]/70 border border-[#F43F5E]/40 px-4 py-3 text-xs text-[#FDA4AF]">
              {error}
            </div>
          )}

          {/* Grounded Answer */}
          {answer && (
            <div className="rounded-2xl obsidian-card p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-sm font-semibold text-[#F9A8D4]">
                  {mode === 'search' ? 'Live Web Brief' : 'Places Brief'}
                </h2>
                <span className="text-xs text-[#9B95B3] font-mono-tabular">
                  {webSources.length > 0
                    ? `${webSources.length} sources`
                    : mapPlaces.length > 0
                      ? `${mapPlaces.length} places`
                      : 'Grounded'}
                </span>
              </div>
              <div className="text-sm text-[#EDE9FE] leading-relaxed whitespace-pre-wrap">
                {answer}
              </div>
            </div>
          )}

          {/* Web Citations Grid */}
          {webSources.length > 0 && (
            <div className="space-y-3">
              <h3 className="font-display text-xs font-semibold uppercase tracking-wider text-[#B5AFC9]">
                Verified Sources
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {webSources
                  .filter((src) => isSafeExternalHref(src.uri))
                  .map((src, idx) => (
                    <a
                      key={`${src.uri}-${idx}`}
                      href={src.uri}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-xl obsidian-card-subtle hover:border-[#F472B6]/45 p-3.5 flex items-start justify-between gap-2.5 transition-colors group"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#FFF5FC] group-hover:text-[#F9A8D4] line-clamp-2">
                          {src.title || src.uri}
                        </p>
                        <p className="text-[11px] text-[#9B95B3] truncate mt-1">
                          {new URL(src.uri).hostname}
                        </p>
                      </div>
                      <ExternalLink className="w-3.5 h-3.5 text-[#F472B6] shrink-0 mt-0.5" />
                    </a>
                  ))}
              </div>
            </div>
          )}

          {/* Map Places Grid */}
          {mapPlaces.length > 0 && (
            <div className="space-y-3">
              <h3 className="font-display text-xs font-semibold uppercase tracking-wider text-[#B5AFC9]">
                Matched Places
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {mapPlaces.map((place, idx) => (
                  <div
                    key={`${place.title}-${idx}`}
                    className="rounded-xl obsidian-card-subtle p-4 flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-1.5">
                      <h4 className="font-display text-sm font-semibold text-[#FFF5FC]">
                        {place.title}
                      </h4>
                      {place.snippets.length > 0 && (
                        <p className="text-xs text-[#C7C3D8] line-clamp-2">
                          {place.snippets[0]}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => handleSavePlaceToCalendar(place)}
                        className="min-h-[36px] px-3 rounded-lg bg-[#D946EF]/18 hover:bg-[#D946EF]/28 border border-[#F472B6]/40 text-xs font-medium text-[#FCE7F3] flex items-center gap-1.5 whitespace-nowrap touch-manipulation transition-colors"
                      >
                        <CalendarPlus className="w-3.5 h-3.5" />
                        <span>Schedule Visit</span>
                      </button>
                      {place.uri && isSafeExternalHref(place.uri) && (
                        <a
                          href={place.uri}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="min-h-[36px] px-3 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-medium text-[#E5E0F5] flex items-center gap-1.5 whitespace-nowrap transition-colors"
                        >
                          <span>Maps</span>
                          <ExternalLink className="w-3 h-3 text-[#F472B6]" />
                        </a>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {!answer && !loading && !error && (
            <div className="rounded-2xl obsidian-card-subtle p-8 text-center space-y-2">
              <p className="font-display text-sm font-semibold text-[#FFF5FC]">
                Grounded live intelligence
              </p>
              <p className="text-xs text-[#9B95B3] max-w-md mx-auto">
                Ask for real-time web research with verified links or locate nearby places and schedule visits directly to your Calendar.
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
