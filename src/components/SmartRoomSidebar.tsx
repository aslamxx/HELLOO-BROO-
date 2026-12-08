import React, { useState } from 'react';
import {
  Bluetooth,
  Lightbulb,
  Minus,
  Play,
  Plug,
  Plus,
  Power,
  Projector,
  Thermometer,
  Webhook,
} from 'lucide-react';
import type { LearnedRoutine, SmartRoomState } from '../types/eon';
import {
  scanBluetoothPeripheral,
  triggerSmartBridgeWebhook,
  type BluetoothPeripheralInfo,
  type SmartBridgeConfig,
} from '../services/deviceBridge';

interface SmartRoomSidebarProps {
  smartRoom: SmartRoomState;
  routines: LearnedRoutine[];
  bridgeConfig: SmartBridgeConfig;
  onUpdateBridgeConfig: (next: SmartBridgeConfig) => void;
  onUpdateSmartRoom: (next: SmartRoomState, logAction?: string, logDetail?: string) => void;
  onRunRoutine: (routine: LearnedRoutine) => void;
  onOpenSkills: () => void;
  onBackToStage: () => void;
  onNotify?: (message: string) => void;
}

const BULB_PRESETS = [
  { label: 'Warm', hex: '#FBBF24' },
  { label: 'Daylight', hex: '#F4F4F6' },
  { label: 'Amethyst', hex: '#A855F7' },
  { label: 'Cool', hex: '#38BDF8' },
];

export const SmartRoomSidebar: React.FC<SmartRoomSidebarProps> = ({
  smartRoom,
  routines,
  bridgeConfig,
  onUpdateBridgeConfig,
  onUpdateSmartRoom,
  onRunRoutine,
  onNotify,
}) => {
  const [bridgeOpen, setBridgeOpen] = useState(false);
  const [bleDevice, setBleDevice] = useState<BluetoothPeripheralInfo | null>(null);
  const [bleBusy, setBleBusy] = useState(false);
  const [webhookBusy, setWebhookBusy] = useState(false);

  const handlePairBle = async () => {
    setBleBusy(true);
    try {
      const device = await scanBluetoothPeripheral();
      setBleDevice(device);
      onNotify?.(`Paired ${device.name}`);
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Bluetooth pairing cancelled.');
    } finally {
      setBleBusy(false);
    }
  };

  const handleTestWebhook = async () => {
    if (!bridgeConfig.webhookUrl.trim()) return;
    setWebhookBusy(true);
    try {
      const res = await triggerSmartBridgeWebhook(bridgeConfig, {
        event: 'manual_sync',
        smartRoom,
      });
      onNotify?.(res.message);
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Webhook sync failed.');
    } finally {
      setWebhookBusy(false);
    }
  };

  return (
    <section className="relative w-full h-full bg-[#08080A] overflow-hidden flex flex-col">
      <div className="relative z-10 flex-1 min-h-0 max-w-4xl w-full mx-auto px-4 sm:px-6 pt-[78px] pb-6 flex flex-col">
        <div className="flex-1 min-h-0 tab-scroll-container space-y-6 pb-8">
          {/* Element 1: Lighting */}
          <div className="tab-scroll-item rounded-2xl eon-smoked-surface p-5 sm:p-6 space-y-5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Lightbulb className="w-4 h-4 text-[#A855F7]" />
                <h2 className="text-sm font-semibold text-[#F4F4F6]">Lighting</h2>
              </div>
              <button
                type="button"
                onClick={() =>
                  onUpdateSmartRoom(
                    { ...smartRoom, bulbs: { ...smartRoom.bulbs, on: !smartRoom.bulbs.on } },
                    'Lights',
                    smartRoom.bulbs.on ? 'Off' : 'On'
                  )
                }
                className={`h-8 px-3.5 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                  smartRoom.bulbs.on
                    ? 'bg-[#A855F7]/22 border-[#A855F7]/50 text-[#F4F4F6]'
                    : 'bg-[#0B0C0E] border-white/[0.08] text-[#71717A] hover:text-[#F4F4F6]'
                }`}
              >
                <Power className="w-3.5 h-3.5" />
                {smartRoom.bulbs.on ? 'On' : 'Off'}
              </button>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs text-[#A1A1AA]">
                <span>Brightness</span>
                <span className="font-mono text-[#F4F4F6] tabular-nums">
                  {smartRoom.bulbs.brightness}%
                </span>
              </div>
              <input
                type="range"
                min={5}
                max={100}
                value={smartRoom.bulbs.brightness}
                onChange={(e) =>
                  onUpdateSmartRoom({
                    ...smartRoom,
                    bulbs: { ...smartRoom.bulbs, on: true, brightness: Number(e.target.value) },
                  })
                }
                className="cyber-slider w-full"
              />
            </div>

            <div className="grid grid-cols-4 gap-2">
              {BULB_PRESETS.map((preset) => {
                const active = smartRoom.bulbs.colorHex.toLowerCase() === preset.hex.toLowerCase();
                return (
                  <button
                    key={preset.hex}
                    type="button"
                    onClick={() =>
                      onUpdateSmartRoom(
                        {
                          ...smartRoom,
                          bulbs: {
                            ...smartRoom.bulbs,
                            on: true,
                            colorHex: preset.hex,
                            sceneName: preset.label,
                          },
                        },
                        'Lights',
                        preset.label
                      )
                    }
                    className={`h-9 rounded-xl border text-xs font-medium inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap ${
                      active
                        ? 'border-[#A855F7]/60 bg-[#A855F7]/18 text-[#F4F4F6]'
                        : 'border-white/[0.08] bg-[#0B0C0E] text-[#A1A1AA] hover:text-[#F4F4F6]'
                    }`}
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: preset.hex }}
                    />
                    <span>{preset.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Element 2: Climate */}
          <div className="tab-scroll-item rounded-2xl eon-smoked-surface p-5 sm:p-6 space-y-5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Thermometer className="w-4 h-4 text-[#A855F7]" />
                <h2 className="text-sm font-semibold text-[#F4F4F6]">Climate</h2>
              </div>
              <button
                type="button"
                onClick={() =>
                  onUpdateSmartRoom(
                    { ...smartRoom, ac: { ...smartRoom.ac, on: !smartRoom.ac.on } },
                    'Climate',
                    smartRoom.ac.on ? 'Off' : 'On'
                  )
                }
                className={`h-8 px-3.5 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                  smartRoom.ac.on
                    ? 'bg-[#A855F7]/22 border-[#A855F7]/50 text-[#F4F4F6]'
                    : 'bg-[#0B0C0E] border-white/[0.08] text-[#71717A] hover:text-[#F4F4F6]'
                }`}
              >
                <Power className="w-3.5 h-3.5" />
                {smartRoom.ac.on ? 'On' : 'Off'}
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  aria-label="Decrease temperature"
                  onClick={() =>
                    onUpdateSmartRoom({
                      ...smartRoom,
                      ac: { ...smartRoom.ac, on: true, tempC: Math.max(16, smartRoom.ac.tempC - 1) },
                    })
                  }
                  className="h-10 w-10 rounded-xl border border-white/[0.08] bg-[#0B0C0E] hover:border-[#A855F7]/50 text-[#F4F4F6] flex items-center justify-center"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="font-mono text-2xl font-semibold text-[#F4F4F6] tabular-nums w-16 text-center">
                  {smartRoom.ac.tempC}°C
                </span>
                <button
                  type="button"
                  aria-label="Increase temperature"
                  onClick={() =>
                    onUpdateSmartRoom({
                      ...smartRoom,
                      ac: { ...smartRoom.ac, on: true, tempC: Math.min(30, smartRoom.ac.tempC + 1) },
                    })
                  }
                  className="h-10 w-10 rounded-xl border border-white/[0.08] bg-[#0B0C0E] hover:border-[#A855F7]/50 text-[#F4F4F6] flex items-center justify-center"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>

              <div className="flex items-center gap-1.5 p-1 rounded-xl bg-[#0B0C0E] border border-white/[0.08]">
                {(['cool', 'eco', 'turbo'] as const).map((m) => {
                  const active = smartRoom.ac.mode === m;
                  return (
                    <button
                      key={m}
                      type="button"
                      onClick={() =>
                        onUpdateSmartRoom({
                          ...smartRoom,
                          ac: { ...smartRoom.ac, on: true, mode: m },
                        })
                      }
                      className={`h-8 px-3 rounded-lg text-xs font-medium capitalize transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-[#A855F7]/22 text-[#F4F4F6] border border-[#A855F7]/45'
                          : 'text-[#71717A] hover:text-[#F4F4F6] border border-transparent'
                      }`}
                    >
                      {m}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Element 3: Devices & Routines */}
          <div className="tab-scroll-item rounded-2xl eon-smoked-surface p-5 sm:p-6 space-y-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <Plug className="w-4 h-4 text-[#A855F7]" />
                <h2 className="text-sm font-semibold text-[#F4F4F6]">Devices &amp; Routines</h2>
              </div>
              <button
                type="button"
                onClick={() => setBridgeOpen((v) => !v)}
                className="h-8 px-3 rounded-xl border border-white/[0.08] bg-[#0B0C0E] hover:border-[#A855F7]/50 text-xs text-[#A1A1AA] hover:text-[#F4F4F6] transition-colors whitespace-nowrap"
              >
                {bridgeOpen ? 'Hide Bridge' : 'Device Bridge'}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <button
                type="button"
                onClick={() =>
                  onUpdateSmartRoom({
                    ...smartRoom,
                    projector: { ...smartRoom.projector, on: !smartRoom.projector.on },
                  })
                }
                className={`p-3.5 rounded-xl border text-left flex items-center justify-between gap-2 transition-colors ${
                  smartRoom.projector.on
                    ? 'border-[#A855F7]/50 bg-[#A855F7]/18 text-[#F4F4F6]'
                    : 'border-white/[0.08] bg-[#0B0C0E] text-[#A1A1AA] hover:text-[#F4F4F6]'
                }`}
              >
                <span className="inline-flex items-center gap-2 text-xs font-medium">
                  <Projector className="w-4 h-4 text-[#A855F7]" />
                  Projector
                </span>
                <span className="font-mono text-[11px]">
                  {smartRoom.projector.on ? 'On' : 'Off'}
                </span>
              </button>

              <button
                type="button"
                onClick={() =>
                  onUpdateSmartRoom({
                    ...smartRoom,
                    plugs: { ...smartRoom.plugs, deskRigOn: !smartRoom.plugs.deskRigOn },
                  })
                }
                className={`p-3.5 rounded-xl border text-left flex items-center justify-between gap-2 transition-colors ${
                  smartRoom.plugs.deskRigOn
                    ? 'border-[#A855F7]/50 bg-[#A855F7]/18 text-[#F4F4F6]'
                    : 'border-white/[0.08] bg-[#0B0C0E] text-[#A1A1AA] hover:text-[#F4F4F6]'
                }`}
              >
                <span className="text-xs font-medium">Desk Rig</span>
                <span className="font-mono text-[11px]">
                  {smartRoom.plugs.deskRigOn ? 'On' : 'Off'}
                </span>
              </button>

              <button
                type="button"
                onClick={() =>
                  onUpdateSmartRoom({
                    ...smartRoom,
                    plugs: { ...smartRoom.plugs, geyserOn: !smartRoom.plugs.geyserOn },
                  })
                }
                className={`p-3.5 rounded-xl border text-left flex items-center justify-between gap-2 transition-colors ${
                  smartRoom.plugs.geyserOn
                    ? 'border-[#A855F7]/50 bg-[#A855F7]/18 text-[#F4F4F6]'
                    : 'border-white/[0.08] bg-[#0B0C0E] text-[#A1A1AA] hover:text-[#F4F4F6]'
                }`}
              >
                <span className="text-xs font-medium">Geyser</span>
                <span className="font-mono text-[11px]">
                  {smartRoom.plugs.geyserOn ? 'On' : 'Off'}
                </span>
              </button>
            </div>

            {routines.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-1">
                {routines.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => onRunRoutine(r)}
                    className="h-9 px-3.5 rounded-xl border border-white/[0.08] bg-[#0B0C0E] hover:border-[#A855F7]/50 text-xs font-medium text-[#F4F4F6] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                  >
                    <Play className="w-3 h-3 text-[#A855F7]" />
                    {r.name}
                  </button>
                ))}
              </div>
            )}

            {bridgeOpen && (
              <div className="pt-4 border-t border-white/[0.08] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => void handlePairBle()}
                    disabled={bleBusy}
                    className="h-9 px-3.5 rounded-xl border border-white/[0.08] bg-[#0B0C0E] hover:border-[#A855F7]/50 text-xs font-medium text-[#F4F4F6] inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Bluetooth className="w-3.5 h-3.5 text-[#A855F7]" />
                    {bleDevice ? `Paired: ${bleDevice.name}` : 'Pair Bluetooth Device'}
                  </button>

                  <label className="inline-flex items-center gap-2 text-xs text-[#A1A1AA]">
                    <input
                      type="checkbox"
                      checked={bridgeConfig.autoSyncToggles}
                      onChange={(e) =>
                        onUpdateBridgeConfig({
                          ...bridgeConfig,
                          autoSyncToggles: e.target.checked,
                        })
                      }
                      className="accent-[#A855F7]"
                    />
                    Auto-Sync Webhook
                  </label>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="url"
                    value={bridgeConfig.webhookUrl}
                    onChange={(e) =>
                      onUpdateBridgeConfig({ ...bridgeConfig, webhookUrl: e.target.value })
                    }
                    placeholder="https://homeassistant.local/api/webhook/..."
                    className="flex-1 min-w-0 h-9 px-3 rounded-xl bg-[#0B0C0E] border border-white/[0.08] text-xs text-[#F4F4F6] placeholder-[#71717A] focus:outline-none focus:border-[#A855F7]/60"
                  />
                  <button
                    type="button"
                    onClick={() => void handleTestWebhook()}
                    disabled={webhookBusy || !bridgeConfig.webhookUrl.trim()}
                    className="h-9 px-3.5 rounded-xl bg-[#A855F7]/20 border border-[#A855F7]/45 disabled:opacity-40 text-xs font-medium text-[#F4F4F6] inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap"
                  >
                    <Webhook className="w-3.5 h-3.5" />
                    Test
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
