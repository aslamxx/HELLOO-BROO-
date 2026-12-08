import React, { useState } from 'react';
import {
  ArrowLeft,
  Bell,
  Bluetooth,
  Check,
  Flame,
  Lightbulb,
  Loader2,
  Monitor,
  Play,
  Plug,
  Power,
  Send,
  ShieldCheck,
  Snowflake,
  Sparkles,
  Tv,
  Webhook,
  Zap,
} from 'lucide-react';
import type { LearnedRoutine, PrivacySettings, SmartRoomState } from '../types/eon';
import {
  getNotificationPermission,
  isWebBluetoothSupported,
  requestNotificationPermission,
  scanBluetoothPeripheral,
  triggerSmartBridgeWebhook,
  validateSafeHttpsUrl,
  type BluetoothPeripheralInfo,
  type SmartBridgeConfig,
} from '../services/deviceBridge';
import { buildPrivacyRequestHeaders } from '../services/privateVault';
import { RoomMatrixEmblem, SkillsPortalEmblem } from './StudioEmblems';

interface SmartRoomSidebarProps {
  smartRoom: SmartRoomState;
  routines: LearnedRoutine[];
  bridgeConfig: SmartBridgeConfig;
  privacySettings?: PrivacySettings;
  onOpenPrivacyShield?: () => void;
  onUpdateBridgeConfig: (next: SmartBridgeConfig) => void;
  onUpdateSmartRoom: (next: SmartRoomState, logAction?: string, logDetail?: string) => void;
  onRunRoutine: (routine: LearnedRoutine) => void;
  onOpenSkills: () => void;
  onBackToStage: () => void;
  onNotify?: (message: string) => void;
}

const BULB_SCENES = [
  { name: 'Orchid Focus', hex: '#D946EF' },
  { name: 'Rose Nebula', hex: '#F472B6' },
  { name: 'Deep Violet', hex: '#A855F7' },
  { name: 'Warm Sunset', hex: '#FB923C' },
  { name: 'Arctic Clear', hex: '#38BDF8' },
  { name: 'Soft Daylight', hex: '#F5F3FF' },
];

export const SmartRoomSidebar: React.FC<SmartRoomSidebarProps> = ({
  smartRoom,
  routines,
  bridgeConfig,
  privacySettings,
  onOpenPrivacyShield,
  onUpdateBridgeConfig,
  onUpdateSmartRoom,
  onRunRoutine,
  onOpenSkills,
  onBackToStage,
  onNotify,
}) => {
  const webhooksBlocked =
    privacySettings !== undefined &&
    (!privacySettings.allowSmartBridgeWebhooks || privacySettings.posture === 'airgapped_local');
  const [bleScanning, setBleScanning] = useState(false);
  const [bleDevices, setBleDevices] = useState<BluetoothPeripheralInfo[]>([]);
  const [bleError, setBleError] = useState<string | null>(null);

  const [bridgeTesting, setBridgeTesting] = useState(false);
  const [bridgeStatus, setBridgeStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [notifPermission, setNotifPermission] = useState(() => getNotificationPermission());

  const bleSupported = isWebBluetoothSupported();

  const patchRoom = (partial: Partial<SmartRoomState>, logAction: string, logDetail: string) => {
    const next: SmartRoomState = {
      ac: partial.ac ? { ...smartRoom.ac, ...partial.ac } : smartRoom.ac,
      projector: partial.projector ? { ...smartRoom.projector, ...partial.projector } : smartRoom.projector,
      bulbs: partial.bulbs ? { ...smartRoom.bulbs, ...partial.bulbs } : smartRoom.bulbs,
      plugs: partial.plugs ? { ...smartRoom.plugs, ...partial.plugs } : smartRoom.plugs,
    };
    onUpdateSmartRoom(next, logAction, logDetail);
  };

  const handleScanBluetooth = async () => {
    setBleScanning(true);
    setBleError(null);
    try {
      const info = await scanBluetoothPeripheral();
      setBleDevices((prev) => [info, ...prev.filter((d) => d.id !== info.id)]);
      onNotify?.(`Paired ${info.name}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Bluetooth discovery cancelled.';
      if (!msg.toLowerCase().includes('cancelled') && !msg.toLowerCase().includes('canceled')) {
        setBleError(msg);
      }
    } finally {
      setBleScanning(false);
    }
  };

  const handleTestBridge = async () => {
    if (webhooksBlocked) {
      setBridgeStatus({
        ok: false,
        text: 'Outbound webhooks are blocked by Privacy Shield. Enable them in Privacy Shield to test.',
      });
      return;
    }
    const check = validateSafeHttpsUrl(bridgeConfig.webhookUrl);
    if (!check.valid) {
      setBridgeStatus({ ok: false, text: check.error || 'Enter a valid HTTPS webhook URL.' });
      return;
    }
    setBridgeTesting(true);
    setBridgeStatus(null);
    try {
      const res = await triggerSmartBridgeWebhook(
        bridgeConfig,
        {
          event: 'room_bridge_ping',
          smartRoom,
        },
        privacySettings ? buildPrivacyRequestHeaders(privacySettings) : undefined
      );
      setBridgeStatus({ ok: res.ok, text: res.message });
      onNotify?.(res.message);
    } catch (err) {
      setBridgeStatus({
        ok: false,
        text: err instanceof Error ? err.message : 'Bridge trigger failed.',
      });
    } finally {
      setBridgeTesting(false);
    }
  };

  const handleEnableNotifications = async () => {
    const next = await requestNotificationPermission();
    setNotifPermission(next);
    if (next === 'granted') {
      onUpdateBridgeConfig({ ...bridgeConfig, routineNotifications: true });
      onNotify?.('Room alerts enabled');
    } else if (next === 'denied') {
      onNotify?.('Notifications blocked in browser settings');
    }
  };

  const activeDeviceCount =
    (smartRoom.ac.on ? 1 : 0) +
    (smartRoom.projector.on ? 1 : 0) +
    (smartRoom.bulbs.on ? 1 : 0) +
    (smartRoom.plugs.geyserOn ? 1 : 0) +
    (smartRoom.plugs.deskRigOn ? 1 : 0);

  return (
    <section
      aria-label="Smart Room Studio"
      className="absolute inset-0 z-30 obsidian-studio flex flex-col overflow-hidden"
    >
      {/* Top Studio Header */}
      <div className="shrink-0 px-4 sm:px-6 lg:px-8 py-4 border-b border-[rgba(217,70,239,0.2)] bg-[rgba(12,10,20,0.88)]">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onBackToStage}
              className="min-h-[40px] px-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-medium text-[#E5E0F5] flex items-center gap-1.5 whitespace-nowrap shrink-0 touch-manipulation transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5 text-[#F472B6]" />
              <span>Stage</span>
            </button>

            <div className="w-9 h-9 rounded-xl bg-[#D946EF]/15 border border-[#F472B6]/35 flex items-center justify-center text-[#F472B6] shrink-0">
              <RoomMatrixEmblem className="w-4 h-4" />
            </div>

            <div className="min-w-0">
              <h1 className="font-display text-base sm:text-lg font-semibold text-[#FFF5FC] truncate">
                Smart Room
              </h1>
              <p className="text-xs text-[#B5AFC9] truncate font-mono-tabular">
                {activeDeviceCount} active · {smartRoom.bulbs.sceneName} · {smartRoom.ac.tempC}°C
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenSkills}
              className="min-h-[40px] px-3.5 rounded-xl bg-[rgba(54,18,64,0.62)] hover:bg-[rgba(217,70,239,0.22)] border border-[rgba(244,114,182,0.38)] text-xs font-medium text-[#FFF5FC] flex items-center gap-2 whitespace-nowrap shrink-0 touch-manipulation transition-all"
            >
              <SkillsPortalEmblem className="w-3.5 h-3.5 text-[#F472B6]" />
              <span>Web Skills</span>
            </button>

            <button
              type="button"
              onClick={() => void handleEnableNotifications()}
              className={`min-h-[40px] px-3 rounded-xl border text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 touch-manipulation transition-colors ${
                notifPermission === 'granted' && bridgeConfig.routineNotifications
                  ? 'bg-[#D946EF]/18 border-[#F472B6]/45 text-[#FCE7F3]'
                  : 'bg-white/5 border-white/10 text-[#C7C3D8] hover:text-white'
              }`}
            >
              <Bell className="w-3.5 h-3.5 text-[#F472B6]" />
              <span className="hidden sm:inline">
                {notifPermission === 'granted' ? 'Alerts Ready' : 'Enable Alerts'}
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Scrollable Studio Body */}
      <div className="flex-1 min-h-0 overflow-y-auto custom-scroll px-4 sm:px-6 lg:px-8 py-6 pb-24 md:pb-8">
        <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left Column: Climate, Lighting, Projector, Power */}
          <div className="lg:col-span-7 space-y-5">
            {/* Ambient Bulbs + Color Scene */}
            <div className="rounded-2xl obsidian-card p-5 space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div
                    className="w-9 h-9 rounded-xl border border-white/15 flex items-center justify-center shrink-0"
                    style={{
                      backgroundColor: smartRoom.bulbs.on ? `${smartRoom.bulbs.colorHex}26` : 'rgba(255,255,255,0.04)',
                      color: smartRoom.bulbs.on ? smartRoom.bulbs.colorHex : '#9B95B3',
                    }}
                  >
                    <Lightbulb className="w-4 h-4" />
                  </div>
                  <div>
                    <h2 className="font-display text-sm font-semibold text-[#FFF5FC]">
                      Spatial Lighting
                    </h2>
                    <p className="text-xs text-[#B5AFC9] font-mono-tabular">
                      {smartRoom.bulbs.on
                        ? `${smartRoom.bulbs.sceneName} · ${smartRoom.bulbs.brightness}%`
                        : 'Lights off'}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    patchRoom(
                      { bulbs: { ...smartRoom.bulbs, on: !smartRoom.bulbs.on } },
                      smartRoom.bulbs.on ? 'Turned bulbs off' : 'Turned bulbs on',
                      smartRoom.bulbs.sceneName
                    )
                  }
                  className={`min-h-[40px] px-3.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 touch-manipulation transition-all ${
                    smartRoom.bulbs.on
                      ? 'uai-btn-primary'
                      : 'bg-white/5 border border-white/10 text-[#C7C3D8] hover:text-white'
                  }`}
                >
                  <Power className="w-3.5 h-3.5" />
                  <span>{smartRoom.bulbs.on ? 'On' : 'Off'}</span>
                </button>
              </div>

              <div>
                <div className="flex items-center justify-between text-xs text-[#C7C3D8] mb-2">
                  <span>Brightness</span>
                  <span className="font-mono-tabular text-[#F9A8D4]">{smartRoom.bulbs.brightness}%</span>
                </div>
                <input
                  type="range"
                  min={5}
                  max={100}
                  value={smartRoom.bulbs.brightness}
                  onChange={(e) =>
                    patchRoom(
                      { bulbs: { ...smartRoom.bulbs, on: true, brightness: Number(e.target.value) } },
                      'Adjusted bulb brightness',
                      `${e.target.value}%`
                    )
                  }
                  className="w-full cyber-slider"
                  aria-label="Lighting brightness"
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {BULB_SCENES.map((scene) => {
                  const selected = smartRoom.bulbs.colorHex.toLowerCase() === scene.hex.toLowerCase();
                  return (
                    <button
                      key={scene.name}
                      type="button"
                      onClick={() =>
                        patchRoom(
                          {
                            bulbs: {
                              ...smartRoom.bulbs,
                              on: true,
                              colorHex: scene.hex,
                              sceneName: scene.name,
                            },
                          },
                          'Set lighting scene',
                          scene.name
                        )
                      }
                      className={`min-h-[40px] px-3 py-2 rounded-xl border text-left text-xs font-medium flex items-center gap-2 transition-all touch-manipulation ${
                        selected
                          ? 'bg-[#D946EF]/18 border-[#F472B6]/60 text-[#FFF5FC]'
                          : 'bg-white/4 border-white/8 text-[#C7C3D8] hover:border-white/20 hover:text-white'
                      }`}
                    >
                      <span
                        className="w-3 h-3 rounded-full shrink-0 border border-white/25"
                        style={{ backgroundColor: scene.hex }}
                      />
                      <span className="truncate">{scene.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Climate & Projector Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              {/* Air Conditioner */}
              <div className="rounded-2xl obsidian-card p-5 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-[#A855F7]/15 border border-[#A855F7]/35 text-[#E879F9] flex items-center justify-center">
                      <Snowflake className="w-4 h-4" />
                    </div>
                    <div>
                      <h2 className="font-display text-sm font-semibold text-[#FFF5FC]">Climate AC</h2>
                      <p className="text-xs text-[#B5AFC9] capitalize">{smartRoom.ac.mode} mode</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      patchRoom(
                        { ac: { ...smartRoom.ac, on: !smartRoom.ac.on } },
                        smartRoom.ac.on ? 'Turned AC off' : 'Turned AC on',
                        `${smartRoom.ac.tempC}°C`
                      )
                    }
                    className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 touch-manipulation ${
                      smartRoom.ac.on
                        ? 'uai-btn-primary'
                        : 'bg-white/5 border border-white/10 text-[#C7C3D8]'
                    }`}
                  >
                    {smartRoom.ac.on ? 'On' : 'Off'}
                  </button>
                </div>

                <div className="flex items-center justify-between py-1">
                  <button
                    type="button"
                    onClick={() =>
                      patchRoom(
                        { ac: { ...smartRoom.ac, on: true, tempC: Math.max(16, smartRoom.ac.tempC - 1) } },
                        'Lowered AC temperature',
                        `${Math.max(16, smartRoom.ac.tempC - 1)}°C`
                      )
                    }
                    className="w-11 h-11 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-lg font-semibold text-white touch-manipulation"
                    aria-label="Decrease temperature"
                  >
                    −
                  </button>
                  <div className="text-center">
                    <span className="font-display text-3xl font-bold text-[#FFF5FC] font-mono-tabular">
                      {smartRoom.ac.tempC}°C
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      patchRoom(
                        { ac: { ...smartRoom.ac, on: true, tempC: Math.min(30, smartRoom.ac.tempC + 1) } },
                        'Raised AC temperature',
                        `${Math.min(30, smartRoom.ac.tempC + 1)}°C`
                      )
                    }
                    className="w-11 h-11 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-lg font-semibold text-white touch-manipulation"
                    aria-label="Increase temperature"
                  >
                    +
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-1.5">
                  {(['cool', 'eco', 'turbo'] as const).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() =>
                        patchRoom(
                          { ac: { ...smartRoom.ac, on: true, mode } },
                          'Changed AC mode',
                          mode
                        )
                      }
                      className={`min-h-[36px] rounded-lg text-xs font-medium capitalize transition-colors touch-manipulation ${
                        smartRoom.ac.mode === mode
                          ? 'bg-[#D946EF]/20 border border-[#F472B6]/50 text-[#FFF5FC]'
                          : 'bg-white/4 border border-white/8 text-[#B5AFC9] hover:text-white'
                      }`}
                    >
                      {mode}
                    </button>
                  ))}
                </div>
              </div>

              {/* Projector */}
              <div className="rounded-2xl obsidian-card p-5 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-[#F472B6]/15 border border-[#F472B6]/35 text-[#F472B6] flex items-center justify-center">
                      <Tv className="w-4 h-4" />
                    </div>
                    <div>
                      <h2 className="font-display text-sm font-semibold text-[#FFF5FC]">Projector</h2>
                      <p className="text-xs text-[#B5AFC9]">{smartRoom.projector.source}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      patchRoom(
                        { projector: { ...smartRoom.projector, on: !smartRoom.projector.on } },
                        smartRoom.projector.on ? 'Turned projector off' : 'Turned projector on',
                        smartRoom.projector.source
                      )
                    }
                    className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 touch-manipulation ${
                      smartRoom.projector.on
                        ? 'uai-btn-primary'
                        : 'bg-white/5 border border-white/10 text-[#C7C3D8]'
                    }`}
                  >
                    {smartRoom.projector.on ? 'On' : 'Off'}
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-1.5">
                  {(['HDMI 1', 'Cast', 'Console'] as const).map((src) => (
                    <button
                      key={src}
                      type="button"
                      onClick={() =>
                        patchRoom(
                          { projector: { ...smartRoom.projector, on: true, source: src } },
                          'Switched projector input',
                          src
                        )
                      }
                      className={`min-h-[38px] rounded-lg text-xs font-medium whitespace-nowrap transition-colors touch-manipulation ${
                        smartRoom.projector.source === src
                          ? 'bg-[#D946EF]/20 border border-[#F472B6]/50 text-[#FFF5FC]'
                          : 'bg-white/4 border border-white/8 text-[#B5AFC9] hover:text-white'
                      }`}
                    >
                      {src}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() =>
                    patchRoom(
                      {
                        projector: {
                          ...smartRoom.projector,
                          ambientSync: !smartRoom.projector.ambientSync,
                        },
                      },
                      'Toggled ambient sync',
                      smartRoom.projector.ambientSync ? 'off' : 'on'
                    )
                  }
                  className={`w-full min-h-[40px] px-3 rounded-xl border text-xs font-medium flex items-center justify-between transition-colors touch-manipulation ${
                    smartRoom.projector.ambientSync
                      ? 'bg-[#D946EF]/15 border-[#F472B6]/45 text-[#FCE7F3]'
                      : 'bg-white/4 border-white/8 text-[#B5AFC9]'
                  }`}
                >
                  <span>Stage Color Sync</span>
                  <span className="font-mono-tabular text-[11px]">
                    {smartRoom.projector.ambientSync ? 'Active' : 'Off'}
                  </span>
                </button>
              </div>
            </div>

            {/* Smart Plugs & Power */}
            <div className="rounded-2xl obsidian-card p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-[#D946EF]/15 border border-[#D946EF]/35 text-[#E879F9] flex items-center justify-center">
                    <Plug className="w-4 h-4" />
                  </div>
                  <div>
                    <h2 className="font-display text-sm font-semibold text-[#FFF5FC]">Power Outlets</h2>
                    <p className="text-xs text-[#B5AFC9] font-mono-tabular">
                      Auto-off timer · {smartRoom.plugs.autoOffMins} min
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() =>
                    patchRoom(
                      { plugs: { ...smartRoom.plugs, geyserOn: !smartRoom.plugs.geyserOn } },
                      smartRoom.plugs.geyserOn ? 'Turned water heater off' : 'Turned water heater on',
                      `${smartRoom.plugs.autoOffMins}m timer`
                    )
                  }
                  className={`min-h-[52px] px-4 py-3 rounded-xl border flex items-center justify-between transition-all touch-manipulation ${
                    smartRoom.plugs.geyserOn
                      ? 'bg-[#D946EF]/18 border-[#F472B6]/55 text-[#FFF5FC]'
                      : 'bg-white/4 border-white/8 text-[#C7C3D8] hover:border-white/20'
                  }`}
                >
                  <span className="flex items-center gap-2.5 text-xs font-semibold">
                    <Flame className="w-4 h-4 text-[#F472B6]" />
                    Water Heater
                  </span>
                  <span className="text-xs font-mono-tabular">
                    {smartRoom.plugs.geyserOn ? 'On' : 'Off'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    patchRoom(
                      { plugs: { ...smartRoom.plugs, deskRigOn: !smartRoom.plugs.deskRigOn } },
                      smartRoom.plugs.deskRigOn ? 'Turned desk rig off' : 'Turned desk rig on',
                      'Workstation power'
                    )
                  }
                  className={`min-h-[52px] px-4 py-3 rounded-xl border flex items-center justify-between transition-all touch-manipulation ${
                    smartRoom.plugs.deskRigOn
                      ? 'bg-[#A855F7]/20 border-[#E879F9]/55 text-[#FFF5FC]'
                      : 'bg-white/4 border-white/8 text-[#C7C3D8] hover:border-white/20'
                  }`}
                >
                  <span className="flex items-center gap-2.5 text-xs font-semibold">
                    <Monitor className="w-4 h-4 text-[#E879F9]" />
                    Desk Rig
                  </span>
                  <span className="text-xs font-mono-tabular">
                    {smartRoom.plugs.deskRigOn ? 'On' : 'Off'}
                  </span>
                </button>
              </div>
            </div>
          </div>

          {/* Right Column: One-Tap Routines, Web Bluetooth, Smart Bridge Webhook */}
          <div className="lg:col-span-5 space-y-5">
            {/* One-Tap Routines */}
            <div className="rounded-2xl obsidian-card p-5 space-y-3.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#F472B6]" />
                  <h2 className="font-display text-sm font-semibold text-[#FFF5FC]">
                    Room Routines
                  </h2>
                </div>
                <span className="text-xs text-[#9B95B3] font-mono-tabular">
                  {routines.length} ready
                </span>
              </div>

              {routines.length === 0 ? (
                <p className="text-xs text-[#9B95B3] py-2">
                  No routines yet. Generate adaptive routines in Brain.
                </p>
              ) : (
                <div className="space-y-2">
                  {routines.map((routine) => (
                    <button
                      key={routine.id}
                      type="button"
                      onClick={() => onRunRoutine(routine)}
                      className="w-full min-h-[52px] px-3.5 py-2.5 rounded-xl bg-white/4 hover:bg-[#D946EF]/15 border border-white/8 hover:border-[#F472B6]/45 text-left flex items-center justify-between gap-3 transition-all touch-manipulation group"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#FFF5FC] truncate">
                          {routine.name}
                        </p>
                        <p className="text-[11px] text-[#B5AFC9] truncate">
                          “{routine.triggerPhrase}” · {routine.runCount} runs
                        </p>
                      </div>
                      <span className="w-8 h-8 rounded-lg bg-[#D946EF]/15 border border-[#F472B6]/35 text-[#F472B6] flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                        <Play className="w-3.5 h-3.5 fill-current" />
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Web Bluetooth Nearby Discovery */}
            <div className="rounded-2xl obsidian-card p-5 space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-[#A855F7]/15 border border-[#A855F7]/35 text-[#E879F9] flex items-center justify-center">
                    <Bluetooth className="w-4 h-4" />
                  </div>
                  <div>
                    <h2 className="font-display text-sm font-semibold text-[#FFF5FC]">
                      Bluetooth Peripherals
                    </h2>
                    <p className="text-xs text-[#B5AFC9]">
                      {bleSupported ? 'Direct GATT scan' : 'Browser unsupported · use Bridge'}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => void handleScanBluetooth()}
                  disabled={bleScanning || !bleSupported}
                  className="min-h-[38px] px-3 rounded-xl bg-[rgba(54,18,64,0.72)] hover:bg-[rgba(217,70,239,0.22)] border border-[rgba(244,114,182,0.4)] text-xs font-medium text-[#FFF5FC] flex items-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-45 touch-manipulation transition-colors"
                >
                  {bleScanning ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[#F472B6]" />
                  ) : (
                    <Bluetooth className="w-3.5 h-3.5 text-[#F472B6]" />
                  )}
                  <span>Scan Nearby</span>
                </button>
              </div>

              {bleError && <p className="text-xs text-[#FDA4AF]">{bleError}</p>}

              {bleDevices.length > 0 && (
                <div className="space-y-2">
                  {bleDevices.map((dev) => (
                    <div
                      key={dev.id}
                      className="px-3 py-2 rounded-xl bg-white/4 border border-white/8 flex items-center justify-between text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-medium text-[#FFF5FC] truncate">{dev.name}</p>
                        <p className="text-[11px] text-[#9B95B3] font-mono-tabular">
                          {dev.connected ? 'Connected' : 'Paired'}
                          {dev.batteryLevel !== null ? ` · ${dev.batteryLevel}% battery` : ''}
                        </p>
                      </div>
                      <Check className="w-3.5 h-3.5 text-[#F472B6] shrink-0" />
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Smart Home HTTP / Home Assistant Webhook Bridge */}
            <div className="rounded-2xl obsidian-card p-5 space-y-3.5">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-[#D946EF]/15 border border-[#F472B6]/35 text-[#F472B6] flex items-center justify-center">
                  <Webhook className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="font-display text-sm font-semibold text-[#FFF5FC]">
                    Smart Home Bridge
                  </h2>
                  <p className="text-xs text-[#B5AFC9]">
                    Home Assistant or HTTPS webhook relay
                  </p>
                </div>
              </div>

              {webhooksBlocked && (
                <div className="rounded-xl bg-[#22D3EE]/8 border border-[#22D3EE]/25 px-3 py-2 flex items-center justify-between gap-2 text-[11px] text-[#CFFAFE]">
                  <span className="flex items-center gap-1.5 min-w-0">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#22D3EE] shrink-0" />
                    <span className="truncate">Outbound webhooks paused by Privacy Shield</span>
                  </span>
                  {onOpenPrivacyShield && (
                    <button
                      type="button"
                      onClick={onOpenPrivacyShield}
                      className="text-[11px] font-semibold text-[#67E8F9] hover:text-white underline shrink-0"
                    >
                      Configure
                    </button>
                  )}
                </div>
              )}

              <div className="space-y-2.5">
                <input
                  type="url"
                  value={bridgeConfig.webhookUrl}
                  onChange={(e) =>
                    onUpdateBridgeConfig({ ...bridgeConfig, webhookUrl: e.target.value })
                  }
                  placeholder="https://your-ha-cloud.example/api/webhook/eon"
                  className="w-full min-h-[40px] px-3 rounded-xl bg-[#0A0912] border border-white/12 focus:border-[#F472B6]/60 text-xs text-[#FFF5FC] placeholder-[#7F7896] outline-none"
                />

                <div className="grid grid-cols-5 gap-2">
                  <select
                    value={bridgeConfig.authHeaderName}
                    onChange={(e) =>
                      onUpdateBridgeConfig({ ...bridgeConfig, authHeaderName: e.target.value })
                    }
                    aria-label="Webhook auth header"
                    className="col-span-2 min-h-[38px] px-2.5 rounded-xl bg-[#0A0912] border border-white/12 text-xs text-[#E5E0F5] outline-none"
                  >
                    <option value="Authorization">Authorization</option>
                    <option value="X-API-Key">X-API-Key</option>
                    <option value="X-Webhook-Secret">X-Webhook-Secret</option>
                    <option value="X-HA-Token">X-HA-Token</option>
                  </select>
                  <input
                    type="password"
                    value={bridgeConfig.authToken}
                    onChange={(e) =>
                      onUpdateBridgeConfig({ ...bridgeConfig, authToken: e.target.value })
                    }
                    placeholder="Optional bearer / token"
                    className="col-span-3 min-h-[38px] px-3 rounded-xl bg-[#0A0912] border border-white/12 focus:border-[#F472B6]/60 text-xs text-[#FFF5FC] placeholder-[#7F7896] outline-none"
                  />
                </div>

                <div className="flex items-center justify-between gap-2 pt-1">
                  <label className="flex items-center gap-2 text-xs text-[#C7C3D8] cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={bridgeConfig.autoSyncToggles}
                      onChange={(e) =>
                        onUpdateBridgeConfig({
                          ...bridgeConfig,
                          autoSyncToggles: e.target.checked,
                        })
                      }
                      className="rounded border-white/20 accent-[#D946EF]"
                    />
                    <span>Auto-dispatch on room toggles</span>
                  </label>

                  <button
                    type="button"
                    onClick={() => void handleTestBridge()}
                    disabled={bridgeTesting || !bridgeConfig.webhookUrl.trim()}
                    className="min-h-[38px] px-3.5 rounded-xl uai-btn-primary text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-45 touch-manipulation"
                  >
                    {bridgeTesting ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Send className="w-3.5 h-3.5" />
                    )}
                    <span>Test Bridge</span>
                  </button>
                </div>

                {bridgeStatus && (
                  <p
                    className={`text-xs flex items-center gap-1.5 ${
                      bridgeStatus.ok ? 'text-[#F9A8D4]' : 'text-[#FDA4AF]'
                    }`}
                  >
                    <Zap className="w-3.5 h-3.5 shrink-0" />
                    <span>{bridgeStatus.text}</span>
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
