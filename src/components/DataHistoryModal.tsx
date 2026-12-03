import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Crosshair,
  Database,
  Download,
  ExternalLink,
  Laptop,
  Loader2,
  LogIn,
  MapPin,
  Search,
  ShieldCheck,
  Smartphone,
  Tablet,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type {
  AdminUserDirectoryItem,
  LocationHistoryEntry,
  LoginHistoryEntry,
} from '../types/eon';
import {
  deleteLocationHistoryEntryFromCloud,
  deleteLoginHistoryEntryFromCloud,
  isBootstrapAdminUser,
  subscribeAdminUsersDirectory,
  subscribeUserLocationHistory,
  subscribeUserLoginHistory,
} from '../services/firestoreSync';

interface DataHistoryModalProps {
  open: boolean;
  firebaseUser: User | null;
  cloudSyncActive: boolean;
  loginHistory: LoginHistoryEntry[];
  locationHistory: LocationHistoryEntry[];
  locationAutoCapture: boolean;
  capturingLocation: boolean;
  locationError: string | null;
  onToggleLocationAutoCapture: (enabled: boolean) => void;
  onCaptureLocationNow: () => Promise<void>;
  onRequestSignIn: () => void;
  onNotify?: (msg: string) => void;
  onClose: () => void;
}

function formatDateTime(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function buildGoogleMapsHref(lat: number, lng: number): string {
  const safeLat = Number.isFinite(lat) ? lat.toFixed(6) : '0';
  const safeLng = Number.isFinite(lng) ? lng.toFixed(6) : '0';
  return `https://www.google.com/maps?q=${encodeURIComponent(`${safeLat},${safeLng}`)}`;
}

function downloadJsonFile(filename: string, payload: unknown): void {
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

const DeviceIcon: React.FC<{ type: 'desktop' | 'mobile' | 'tablet' }> = ({ type }) => {
  if (type === 'mobile') return <Smartphone className="w-3.5 h-3.5 text-[#F472B6] shrink-0" />;
  if (type === 'tablet') return <Tablet className="w-3.5 h-3.5 text-[#E879F9] shrink-0" />;
  return <Laptop className="w-3.5 h-3.5 text-[#A855F7] shrink-0" />;
};

export const DataHistoryModal: React.FC<DataHistoryModalProps> = ({
  open,
  firebaseUser,
  cloudSyncActive,
  loginHistory,
  locationHistory,
  locationAutoCapture,
  capturingLocation,
  locationError,
  onToggleLocationAutoCapture,
  onCaptureLocationNow,
  onRequestSignIn,
  onNotify,
  onClose,
}) => {
  const isAdmin = isBootstrapAdminUser(firebaseUser);
  const [activeTab, setActiveTab] = useState<'my_data' | 'all_users'>('my_data');
  const [mySection, setMySection] = useState<'location' | 'login'>('location');

  // Admin All-Users Directory State
  const [adminUsers, setAdminUsers] = useState<AdminUserDirectoryItem[]>([]);
  const [adminSearch, setAdminSearch] = useState('');
  const [selectedAdminUser, setSelectedAdminUser] = useState<AdminUserDirectoryItem | null>(null);
  const [selectedUserLogins, setSelectedUserLogins] = useState<LoginHistoryEntry[]>([]);
  const [selectedUserLocations, setSelectedUserLocations] = useState<LocationHistoryEntry[]>([]);
  const [adminSection, setAdminSection] = useState<'location' | 'login'>('location');

  useEffect(() => {
    if (!open || !isAdmin || !firebaseUser) return;
    const unsub = subscribeAdminUsersDirectory(
      firebaseUser,
      (users) => {
        setAdminUsers(users);
        setSelectedAdminUser((prev) => {
          if (!prev && users.length > 0) return users[0];
          if (prev) {
            return users.find((u) => u.uid === prev.uid) ?? users[0] ?? null;
          }
          return null;
        });
      },
      () => {
        // surfaced cleanly in Firestore logs
      }
    );
    return () => unsub();
  }, [open, isAdmin, firebaseUser]);

  useEffect(() => {
    if (!open || !isAdmin || !selectedAdminUser) {
      setSelectedUserLogins([]);
      setSelectedUserLocations([]);
      return;
    }
    const unsubLogins = subscribeUserLoginHistory(selectedAdminUser.uid, setSelectedUserLogins);
    const unsubLocations = subscribeUserLocationHistory(
      selectedAdminUser.uid,
      setSelectedUserLocations
    );
    return () => {
      unsubLogins();
      unsubLocations();
    };
  }, [open, isAdmin, selectedAdminUser]);

  if (!open) return null;

  const filteredAdminUsers = adminUsers.filter((u) => {
    const q = adminSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      u.email.toLowerCase().includes(q) ||
      u.displayName.toLowerCase().includes(q) ||
      u.uid.toLowerCase().includes(q)
    );
  });

  const handleDeleteLocation = async (targetUid: string, entryId: string) => {
    if (!firebaseUser) return;
    try {
      await deleteLocationHistoryEntryFromCloud(firebaseUser, targetUid, entryId);
      onNotify?.('Location entry removed');
    } catch {
      onNotify?.('Could not delete location entry');
    }
  };

  const handleDeleteLogin = async (targetUid: string, eventId: string) => {
    if (!firebaseUser) return;
    try {
      await deleteLoginHistoryEntryFromCloud(firebaseUser, targetUid, eventId);
      onNotify?.('Login entry removed');
    } catch {
      onNotify?.('Could not delete login entry');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Saved Data, Login & Location History"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/80"
      onClick={onClose}
    >
      <div
        className="w-full max-w-5xl h-[86dvh] rounded-2xl obsidian-card flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="shrink-0 px-5 py-4 border-b border-[rgba(217,70,239,0.22)] flex flex-wrap items-center justify-between gap-3 bg-[rgba(14,11,24,0.92)]">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#D946EF]/18 border border-[#F472B6]/40 text-[#F472B6] flex items-center justify-center shrink-0">
              <Database className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-base font-semibold text-[#FFF5FC] truncate">
                Data Collection &amp; History
              </h2>
              <p className="text-xs text-[#B5AFC9] truncate font-mono-tabular">
                {cloudSyncActive
                  ? `Firestore synced · ${locationHistory.length} locations · ${loginHistory.length} logins`
                  : firebaseUser
                    ? 'Verify email to unlock Firestore cloud history'
                    : 'Sign in to persist login and location history'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isAdmin && (
              <div className="flex items-center p-1 rounded-xl bg-[#0A0812] border border-white/10">
                <button
                  type="button"
                  onClick={() => setActiveTab('my_data')}
                  className={`min-h-[34px] px-3 rounded-lg text-xs font-medium whitespace-nowrap transition-all ${
                    activeTab === 'my_data' ? 'uai-btn-primary' : 'text-[#C7C3D8] hover:text-white'
                  }`}
                >
                  My History
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('all_users')}
                  className={`min-h-[34px] px-3 rounded-lg text-xs font-medium flex items-center gap-1.5 whitespace-nowrap transition-all ${
                    activeTab === 'all_users' ? 'uai-btn-primary' : 'text-[#C7C3D8] hover:text-white'
                  }`}
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>All Users ({adminUsers.length})</span>
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={onClose}
              aria-label="Close Data History"
              className="w-9 h-9 rounded-xl bg-white/5 hover:bg-white/10 text-[#C7C3D8] flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        {!firebaseUser ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-[#D946EF]/15 border border-[#F472B6]/40 text-[#F472B6] flex items-center justify-center">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div className="space-y-1.5 max-w-md">
              <h3 className="font-display text-base font-semibold text-[#FFF5FC]">
                Sign in to save your account &amp; location history
              </h3>
              <p className="text-xs text-[#B5AFC9] leading-relaxed">
                Login details and precise location check-ins are stored privately in Firestore under
                your authenticated account so you can inspect or export them anytime.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                onClose();
                onRequestSignIn();
              }}
              className="min-h-[42px] px-5 rounded-xl uai-btn-primary text-xs font-semibold flex items-center gap-2"
            >
              <LogIn className="w-4 h-4" />
              <span>Sign In</span>
            </button>
          </div>
        ) : activeTab === 'my_data' ? (
          <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
            {/* Location Capture Control Strip */}
            <div className="shrink-0 px-5 py-4 border-b border-white/10 bg-[#0D0A17] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-[#A855F7]/18 border border-[#E879F9]/35 text-[#E879F9] flex items-center justify-center shrink-0">
                    <Crosshair className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#FFF5FC]">
                      Precise Location Data Collection
                    </p>
                    <p className="text-[11px] text-[#B5AFC9] truncate">
                      {locationHistory[0]
                        ? `Latest: ${locationHistory[0].latitude.toFixed(5)}, ${locationHistory[0].longitude.toFixed(5)} · ±${Math.round(locationHistory[0].accuracyMeters)}m`
                        : 'Capture high-accuracy GPS coordinates to record in Firestore'}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <label className="min-h-[36px] px-3 rounded-xl bg-white/4 border border-white/10 text-xs text-[#E5E0F5] flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={locationAutoCapture}
                      onChange={(e) => onToggleLocationAutoCapture(e.target.checked)}
                      className="accent-[#D946EF]"
                    />
                    <span className="whitespace-nowrap">Auto-capture on login</span>
                  </label>

                  <button
                    type="button"
                    onClick={() => void onCaptureLocationNow()}
                    disabled={capturingLocation || !cloudSyncActive}
                    className="min-h-[38px] px-3.5 rounded-xl uai-btn-primary text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap disabled:opacity-45 touch-manipulation"
                  >
                    {capturingLocation ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <MapPin className="w-3.5 h-3.5" />
                    )}
                    <span>Capture Location Now</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      downloadJsonFile(
                        `hello-eon-history-${firebaseUser.uid.slice(0, 8)}.json`,
                        {
                          exportedAt: new Date().toISOString(),
                          user: {
                            uid: firebaseUser.uid,
                            email: firebaseUser.email,
                            displayName: firebaseUser.displayName,
                          },
                          loginHistory,
                          locationHistory,
                        }
                      )
                    }
                    className="min-h-[38px] px-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-medium text-[#E5E0F5] flex items-center gap-1.5 whitespace-nowrap touch-manipulation"
                  >
                    <Download className="w-3.5 h-3.5 text-[#F472B6]" />
                    <span>Export JSON</span>
                  </button>
                </div>
              </div>

              {locationError && <p className="text-xs text-[#FDA4AF]">{locationError}</p>}

              {/* Sub-tab Switcher */}
              <div className="flex items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setMySection('location')}
                  className={`min-h-[34px] px-3 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors ${
                    mySection === 'location'
                      ? 'bg-[#D946EF]/20 border border-[#F472B6]/50 text-[#FFF5FC]'
                      : 'bg-white/4 border border-white/8 text-[#B5AFC9] hover:text-white'
                  }`}
                >
                  <MapPin className="w-3.5 h-3.5 text-[#F472B6]" />
                  <span>Location History ({locationHistory.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setMySection('login')}
                  className={`min-h-[34px] px-3 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors ${
                    mySection === 'login'
                      ? 'bg-[#D946EF]/20 border border-[#F472B6]/50 text-[#FFF5FC]'
                      : 'bg-white/4 border border-white/8 text-[#B5AFC9] hover:text-white'
                  }`}
                >
                  <LogIn className="w-3.5 h-3.5 text-[#E879F9]" />
                  <span>Login Details ({loginHistory.length})</span>
                </button>
              </div>
            </div>

            {/* History List */}
            <div className="flex-1 min-h-0 overflow-y-auto custom-scroll p-5 space-y-2.5">
              {mySection === 'location' ? (
                locationHistory.length === 0 ? (
                  <div className="rounded-xl obsidian-card-subtle p-8 text-center space-y-2">
                    <p className="text-sm font-medium text-[#FFF5FC]">No location captures yet</p>
                    <p className="text-xs text-[#9B95B3]">
                      Click Capture Location Now above to record your precise GPS coordinates in
                      Firestore history.
                    </p>
                  </div>
                ) : (
                  locationHistory.map((loc) => (
                    <div
                      key={loc.id}
                      className="rounded-xl obsidian-card-subtle p-3.5 flex flex-wrap items-center justify-between gap-3"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs font-mono-tabular text-[#FFF5FC]">
                          <MapPin className="w-3.5 h-3.5 text-[#F472B6] shrink-0" />
                          <span className="font-semibold">
                            {loc.latitude.toFixed(6)}, {loc.longitude.toFixed(6)}
                          </span>
                          <span className="text-[#B5AFC9]">
                            · ±{Math.round(loc.accuracyMeters)}m
                          </span>
                          {typeof loc.altitudeMeters === 'number' && (
                            <span className="text-[#9B95B3]">· {loc.altitudeMeters}m alt</span>
                          )}
                        </div>
                        <p className="text-[11px] text-[#9B95B3] font-mono-tabular">
                          {formatDateTime(loc.createdAt)} · {loc.source.replace('_', ' ')} ·{' '}
                          {loc.timezone}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <a
                          href={buildGoogleMapsHref(loc.latitude, loc.longitude)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="min-h-[32px] px-2.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-[#F9A8D4] flex items-center gap-1 whitespace-nowrap"
                        >
                          <span>Map</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                        <button
                          type="button"
                          onClick={() => void handleDeleteLocation(firebaseUser.uid, loc.id)}
                          aria-label="Delete location record"
                          className="w-8 h-8 rounded-lg hover:bg-[#F43F5E]/15 text-[#9B95B3] hover:text-[#FDA4AF] flex items-center justify-center"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))
                )
              ) : loginHistory.length === 0 ? (
                <div className="rounded-xl obsidian-card-subtle p-8 text-center space-y-2">
                  <p className="text-sm font-medium text-[#FFF5FC]">No login records yet</p>
                  <p className="text-xs text-[#9B95B3]">
                    Verified sign-in events are automatically saved here with device and session
                    details.
                  </p>
                </div>
              ) : (
                loginHistory.map((log) => (
                  <div
                    key={log.id}
                    className="rounded-xl obsidian-card-subtle p-3.5 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#FFF5FC]">
                        <DeviceIcon type={log.deviceType} />
                        <span className="font-semibold capitalize">
                          {log.eventType.replace('_', ' ')}
                        </span>
                        <span className="text-[#F9A8D4] capitalize">· {log.provider}</span>
                        <span className="text-[#C7C3D8] truncate">· {log.email}</span>
                      </div>
                      <p className="text-[11px] text-[#9B95B3] font-mono-tabular">
                        {formatDateTime(log.createdAt)} · {log.platform} ({log.deviceType}) ·{' '}
                        {log.screenResolution} · {log.timezone} · {log.language}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => void handleDeleteLogin(firebaseUser.uid, log.id)}
                      aria-label="Delete login record"
                      className="w-8 h-8 rounded-lg hover:bg-[#F43F5E]/15 text-[#9B95B3] hover:text-[#FDA4AF] flex items-center justify-center shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        ) : (
          /* Admin All-Users Collection Inspector (Verified Admin Only) */
          <div className="flex-1 min-h-0 flex flex-col md:flex-row overflow-hidden">
            {/* Left Directory Column */}
            <div className="md:w-80 shrink-0 border-b md:border-b-0 md:border-r border-white/10 flex flex-col bg-[#0C0A15]">
              <div className="p-3 border-b border-white/10 space-y-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-[#9B95B3] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={adminSearch}
                    onChange={(e) => setAdminSearch(e.target.value)}
                    placeholder="Filter users by email or name..."
                    className="w-full min-h-[36px] pl-8 pr-3 rounded-xl bg-[#07060D] border border-white/12 text-xs text-[#FFF5FC] placeholder-[#7F7896] outline-none focus:border-[#F472B6]/60"
                  />
                </div>
                <button
                  type="button"
                  onClick={() =>
                    downloadJsonFile('hello-eon-all-users-directory.json', {
                      exportedAt: new Date().toISOString(),
                      totalUsers: adminUsers.length,
                      users: adminUsers,
                    })
                  }
                  className="w-full min-h-[34px] px-3 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-medium text-[#E5E0F5] flex items-center justify-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5 text-[#F472B6]" />
                  <span>Export Directory JSON</span>
                </button>
              </div>

              <div className="flex-1 min-h-0 overflow-y-auto custom-scroll p-2.5 space-y-1.5 max-h-48 md:max-h-none">
                {filteredAdminUsers.map((u) => {
                  const selected = selectedAdminUser?.uid === u.uid;
                  return (
                    <button
                      key={u.uid}
                      type="button"
                      onClick={() => setSelectedAdminUser(u)}
                      className={`w-full rounded-xl border p-3 text-left transition-colors ${
                        selected
                          ? 'bg-[#D946EF]/18 border-[#F472B6]/55'
                          : 'bg-white/3 border-white/8 hover:border-white/20'
                      }`}
                    >
                      <p className="text-xs font-semibold text-[#FFF5FC] truncate">
                        {u.displayName}
                      </p>
                      <p className="text-[11px] text-[#C7C3D8] truncate">{u.email}</p>
                      <p className="text-[10px] text-[#9B95B3] font-mono-tabular mt-1 truncate">
                        {u.lastLoginAt
                          ? `Login: ${formatDateTime(u.lastLoginAt)}`
                          : `Joined: ${formatDateTime(u.createdAt)}`}
                      </p>
                      {typeof u.lastLatitude === 'number' && typeof u.lastLongitude === 'number' && (
                        <p className="text-[10px] text-[#F9A8D4] font-mono-tabular truncate mt-0.5">
                          GPS: {u.lastLatitude.toFixed(4)}, {u.lastLongitude.toFixed(4)}
                        </p>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Right Selected User Inspector */}
            <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
              {selectedAdminUser ? (
                <>
                  <div className="shrink-0 px-5 py-3.5 border-b border-white/10 bg-[#0F0C1B] flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4 text-[#F472B6] shrink-0" />
                        <h3 className="font-display text-sm font-semibold text-[#FFF5FC] truncate">
                          {selectedAdminUser.displayName}
                        </h3>
                      </div>
                      <p className="text-xs text-[#B5AFC9] truncate">
                        {selectedAdminUser.email} · UID {selectedAdminUser.uid.slice(0, 12)}…
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setAdminSection('location')}
                        className={`min-h-[32px] px-2.5 rounded-lg text-xs font-medium ${
                          adminSection === 'location'
                            ? 'bg-[#D946EF]/22 border border-[#F472B6]/50 text-[#FFF5FC]'
                            : 'bg-white/5 border border-white/10 text-[#C7C3D8]'
                        }`}
                      >
                        Locations ({selectedUserLocations.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setAdminSection('login')}
                        className={`min-h-[32px] px-2.5 rounded-lg text-xs font-medium ${
                          adminSection === 'login'
                            ? 'bg-[#D946EF]/22 border border-[#F472B6]/50 text-[#FFF5FC]'
                            : 'bg-white/5 border border-white/10 text-[#C7C3D8]'
                        }`}
                      >
                        Logins ({selectedUserLogins.length})
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          downloadJsonFile(
                            `hello-eon-user-${selectedAdminUser.uid.slice(0, 8)}.json`,
                            {
                              exportedAt: new Date().toISOString(),
                              profile: selectedAdminUser,
                              loginHistory: selectedUserLogins,
                              locationHistory: selectedUserLocations,
                            }
                          )
                        }
                        className="min-h-[32px] px-2.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-[#F9A8D4] flex items-center gap-1"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>JSON</span>
                      </button>
                    </div>
                  </div>

                  <div className="flex-1 min-h-0 overflow-y-auto custom-scroll p-4 space-y-2">
                    {adminSection === 'location' ? (
                      selectedUserLocations.length === 0 ? (
                        <p className="text-xs text-[#9B95B3] p-4">
                          No precise location history saved for this user yet.
                        </p>
                      ) : (
                        selectedUserLocations.map((loc) => (
                          <div
                            key={loc.id}
                            className="rounded-xl obsidian-card-subtle p-3 flex flex-wrap items-center justify-between gap-2"
                          >
                            <div className="min-w-0 space-y-0.5">
                              <p className="text-xs font-mono-tabular text-[#FFF5FC]">
                                {loc.latitude.toFixed(6)}, {loc.longitude.toFixed(6)} · ±
                                {Math.round(loc.accuracyMeters)}m
                              </p>
                              <p className="text-[11px] text-[#9B95B3] font-mono-tabular flex items-center gap-1.5">
                                <Clock className="w-3 h-3" />
                                {formatDateTime(loc.createdAt)} · {loc.source.replace('_', ' ')} ·{' '}
                                {loc.timezone}
                              </p>
                            </div>
                            <a
                              href={buildGoogleMapsHref(loc.latitude, loc.longitude)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="min-h-[30px] px-2.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-[#F9A8D4] flex items-center gap-1"
                            >
                              <span>Map</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          </div>
                        ))
                      )
                    ) : selectedUserLogins.length === 0 ? (
                      <p className="text-xs text-[#9B95B3] p-4">
                        No login events recorded for this user yet.
                      </p>
                    ) : (
                      selectedUserLogins.map((log) => (
                        <div
                          key={log.id}
                          className="rounded-xl obsidian-card-subtle p-3 space-y-1"
                        >
                          <div className="flex flex-wrap items-center gap-2 text-xs text-[#FFF5FC]">
                            <DeviceIcon type={log.deviceType} />
                            <span className="font-semibold capitalize">
                              {log.eventType.replace('_', ' ')}
                            </span>
                            <span className="text-[#F9A8D4] capitalize">· {log.provider}</span>
                            <span className="text-[#9B95B3] font-mono-tabular">
                              · {formatDateTime(log.createdAt)}
                            </span>
                          </div>
                          <p className="text-[11px] text-[#B5AFC9] font-mono-tabular">
                            {log.platform} ({log.deviceType}) · {log.screenResolution} ·{' '}
                            {log.timezone} · {log.language}
                          </p>
                        </div>
                      ))
                    )}
                  </div>
                </>
              ) : (
                <div className="flex-1 flex items-center justify-center p-8 text-xs text-[#9B95B3]">
                  Select a user on the left to inspect saved login and location history.
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
