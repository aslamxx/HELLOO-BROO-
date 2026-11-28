import React from 'react';
import {
  AirVent,
  Lightbulb,
  Play,
  PlugZap,
  Projector,
  Sparkles,
  Thermometer,
  Zap,
} from 'lucide-react';
import type { LearnedRoutine, SmartRoomState } from '../types/hellobro';

interface SmartRoomSidebarProps {
  smartRoom: SmartRoomState;
  routines: LearnedRoutine[];
  onUpdateSmartRoom: (next: SmartRoomState, logAction?: string, logDetail?: string) => void;
  onRunRoutine: (routine: LearnedRoutine) => void;
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
}

const BULB_SCENES = [
  { name: 'Ultraviolet', hex: '#9D4EDD' },
  { name: 'Magenta', hex: '#FF2A85' },
  { name: 'Acid Lime', hex: '#B8FF00' },
  { name: 'Ice Cyan', hex: '#22D3EE' },
  { name: 'Warm Amber', hex: '#F59E0B' },
];

export const SmartRoomSidebar: React.FC<SmartRoomSidebarProps> = ({
  smartRoom,
  routines,
  onUpdateSmartRoom,
  onRunRoutine,
  mobileOpen = false,
  onCloseMobile,
}) => {
  const activeWatts =
    (smartRoom.ac.on ? (smartRoom.ac.mode === 'turbo' ? 1450 : smartRoom.ac.mode === 'eco' ? 780 : 1120) : 0) +
    (smartRoom.projector.on ? 240 : 0) +
    (smartRoom.bulbs.on ? Math.round(14 + (smartRoom.bulbs.brightness / 100) * 28) : 0) +
    (smartRoom.plugs.geyserOn ? 2000 : 0) +
    (smartRoom.plugs.deskRigOn ? 185 : 0);

  const updateAc = (patch: Partial<SmartRoomState['ac']>, label: string) => {
    const next: SmartRoomState = {
      ...smartRoom,
      ac: { ...smartRoom.ac, ...patch },
    };
    onUpdateSmartRoom(next, label, `${next.ac.on ? `${next.ac.tempC}°C ${next.ac.mode}` : 'Off'}`);
  };

  const updateProjector = (patch: Partial<SmartRoomState['projector']>, label: string) => {
    const next: SmartRoomState = {
      ...smartRoom,
      projector: { ...smartRoom.projector, ...patch },
    };
    onUpdateSmartRoom(next, label, next.projector.on ? next.projector.source : 'Off');
  };

  const updateBulbs = (patch: Partial<SmartRoomState['bulbs']>, label: string) => {
    const next: SmartRoomState = {
      ...smartRoom,
      bulbs: { ...smartRoom.bulbs, ...patch },
    };
    onUpdateSmartRoom(
      next,
      label,
      next.bulbs.on ? `${next.bulbs.sceneName} · ${next.bulbs.brightness}%` : 'Off'
    );
  };

  const updatePlugs = (patch: Partial<SmartRoomState['plugs']>, label: string) => {
    const next: SmartRoomState = {
      ...smartRoom,
      plugs: { ...smartRoom.plugs, ...patch },
    };
    onUpdateSmartRoom(
      next,
      label,
      `Geyser ${next.plugs.geyserOn ? 'On' : 'Off'} · Desk ${next.plugs.deskRigOn ? 'On' : 'Off'}`
    );
  };

  return (
    <aside
      aria-label="Smart Room Controls"
      className={`${
        mobileOpen ? 'fixed inset-y-0 right-0 z-40 flex' : 'hidden lg:flex'
      } w-[308px] shrink-0 flex-col bg-[#100E1B] border-l border-[#9D4EDD]/25 h-full select-none`}
    >
      {/* Sidebar Header */}
      <div className="px-4 py-3.5 border-b border-[#9D4EDD]/20 flex items-center justify-between">
        <div>
          <h2 className="font-display text-sm font-semibold text-[#F4F3FA] tracking-wide">
            Smart Room Deck
          </h2>
          <p className="text-xs text-[#9A94B8] mt-0.5 font-mono-tabular">
            BroadLink IR · Wi-Fi · {activeWatts} W
          </p>
        </div>
        {mobileOpen && onCloseMobile && (
          <button
            type="button"
            onClick={onCloseMobile}
            className="px-2.5 py-1 text-xs text-[#9A94B8] hover:text-[#F4F3FA] border border-[#9D4EDD]/25 rounded-md"
          >
            Close
          </button>
        )}
      </div>

      {/* Scrollable Device & Routine Controls */}
      <div className="flex-1 overflow-y-auto custom-scroll px-4 py-4 space-y-5">
        {/* Section 1: BroadLink IR / RF */}
        <section aria-label="BroadLink IR Devices" className="space-y-3">
          <div className="flex items-center justify-between text-xs text-[#9A94B8]">
            <span className="font-medium text-[#F4F3FA]">BroadLink IR Control</span>
            <span>AC · Projector</span>
          </div>

          {/* AC Controller */}
          <div className="p-3.5 rounded-lg bg-[#181529] border border-[#9D4EDD]/20 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <AirVent className="w-4 h-4 text-[#9D4EDD]" />
                <div>
                  <div className="text-sm font-medium text-[#F4F3FA]">Room AC</div>
                  <div className="text-xs text-[#9A94B8] font-mono-tabular">
                    {smartRoom.ac.on ? `${smartRoom.ac.tempC}°C · ${smartRoom.ac.mode}` : 'Standby'}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => updateAc({ on: !smartRoom.ac.on }, smartRoom.ac.on ? 'Turned AC off' : 'Turned AC on')}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  smartRoom.ac.on
                    ? 'bg-[#B8FF00] text-[#07060D]'
                    : 'bg-[#0D0B17] text-[#9A94B8] border border-[#9D4EDD]/25 hover:text-[#F4F3FA]'
                }`}
              >
                {smartRoom.ac.on ? 'On' : 'Off'}
              </button>
            </div>

            <div className="flex items-center justify-between gap-2 pt-1">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  aria-label="Decrease AC temperature"
                  onClick={() =>
                    updateAc(
                      { on: true, tempC: Math.max(16, smartRoom.ac.tempC - 1) },
                      `Set AC to ${Math.max(16, smartRoom.ac.tempC - 1)}°C`
                    )
                  }
                  className="w-8 h-8 rounded-md bg-[#100E1B] border border-[#9D4EDD]/25 text-[#F4F3FA] hover:border-[#B8FF00]/60 font-mono-tabular text-sm"
                >
                  −
                </button>
                <div className="flex items-center gap-1 px-2 text-sm font-semibold font-mono-tabular text-[#F4F3FA]">
                  <Thermometer className="w-3.5 h-3.5 text-[#FF2A85]" />
                  {smartRoom.ac.tempC}°C
                </div>
                <button
                  type="button"
                  aria-label="Increase AC temperature"
                  onClick={() =>
                    updateAc(
                      { on: true, tempC: Math.min(30, smartRoom.ac.tempC + 1) },
                      `Set AC to ${Math.min(30, smartRoom.ac.tempC + 1)}°C`
                    )
                  }
                  className="w-8 h-8 rounded-md bg-[#100E1B] border border-[#9D4EDD]/25 text-[#F4F3FA] hover:border-[#B8FF00]/60 font-mono-tabular text-sm"
                >
                  +
                </button>
              </div>

              <div className="flex items-center gap-1 bg-[#100E1B] p-0.5 rounded-md border border-[#9D4EDD]/20">
                {(['cool', 'eco', 'turbo'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => updateAc({ on: true, mode }, `AC mode ${mode}`)}
                    className={`px-2 py-1 text-[11px] font-medium rounded capitalize transition-colors ${
                      smartRoom.ac.mode === mode && smartRoom.ac.on
                        ? 'bg-[#9D4EDD] text-white'
                        : 'text-[#9A94B8] hover:text-[#F4F3FA]'
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Projector / TV Controller */}
          <div className="p-3.5 rounded-lg bg-[#181529] border border-[#9D4EDD]/20 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Projector className="w-4 h-4 text-[#FF2A85]" />
                <div>
                  <div className="text-sm font-medium text-[#F4F3FA]">Projector / TV</div>
                  <div className="text-xs text-[#9A94B8]">
                    {smartRoom.projector.on ? `${smartRoom.projector.source} · Active` : 'Standby'}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  updateProjector(
                    { on: !smartRoom.projector.on },
                    smartRoom.projector.on ? 'Turned Projector off' : 'Turned Projector on'
                  )
                }
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  smartRoom.projector.on
                    ? 'bg-[#FF2A85] text-white'
                    : 'bg-[#0D0B17] text-[#9A94B8] border border-[#9D4EDD]/25 hover:text-[#F4F3FA]'
                }`}
              >
                {smartRoom.projector.on ? 'On' : 'Off'}
              </button>
            </div>

            <div className="flex items-center gap-1 bg-[#100E1B] p-1 rounded-md border border-[#9D4EDD]/20">
              {(['HDMI 1', 'Cast', 'Console'] as const).map((src) => (
                <button
                  key={src}
                  type="button"
                  onClick={() => updateProjector({ on: true, source: src }, `Projector input ${src}`)}
                  className={`flex-1 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                    smartRoom.projector.source === src && smartRoom.projector.on
                      ? 'bg-[#2A2245] text-[#F4F3FA]'
                      : 'text-[#9A94B8] hover:text-[#F4F3FA]'
                  }`}
                >
                  {src}
                </button>
              ))}
            </div>
          </div>
        </section>

        <hr className="border-[#9D4EDD]/15" />

        {/* Section 2: Wi-Fi Smart Devices */}
        <section aria-label="Wi-Fi Smart Devices" className="space-y-3">
          <div className="flex items-center justify-between text-xs text-[#9A94B8]">
            <span className="font-medium text-[#F4F3FA]">Wi-Fi Lighting & Plugs</span>
            <span>Synced to 3D Rig</span>
          </div>

          {/* Smart Bulbs */}
          <div className="p-3.5 rounded-lg bg-[#181529] border border-[#9D4EDD]/20 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Lightbulb
                  className="w-4 h-4"
                  style={{ color: smartRoom.bulbs.on ? smartRoom.bulbs.colorHex : '#9A94B8' }}
                />
                <div>
                  <div className="text-sm font-medium text-[#F4F3FA]">Smart Bulbs</div>
                  <div className="text-xs text-[#9A94B8] font-mono-tabular">
                    {smartRoom.bulbs.on
                      ? `${smartRoom.bulbs.sceneName} · ${smartRoom.bulbs.brightness}%`
                      : 'Lights Off'}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  updateBulbs(
                    { on: !smartRoom.bulbs.on },
                    smartRoom.bulbs.on ? 'Turned lights off' : 'Turned lights on'
                  )
                }
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  smartRoom.bulbs.on
                    ? 'bg-[#9D4EDD] text-white'
                    : 'bg-[#0D0B17] text-[#9A94B8] border border-[#9D4EDD]/25 hover:text-[#F4F3FA]'
                }`}
              >
                {smartRoom.bulbs.on ? 'On' : 'Off'}
              </button>
            </div>

            <div className="space-y-2">
              <input
                type="range"
                min={10}
                max={100}
                value={smartRoom.bulbs.brightness}
                aria-label="Smart bulb brightness"
                onChange={(e) =>
                  updateBulbs({ on: true, brightness: Number(e.target.value) }, 'Adjusted bulb brightness')
                }
                className="w-full cyber-slider"
              />
              <div className="flex items-center justify-between gap-1.5 pt-1">
                {BULB_SCENES.map((scene) => {
                  const active =
                    smartRoom.bulbs.on &&
                    smartRoom.bulbs.colorHex.toLowerCase() === scene.hex.toLowerCase();
                  return (
                    <button
                      key={scene.name}
                      type="button"
                      title={scene.name}
                      aria-label={`Set bulb color ${scene.name}`}
                      onClick={() =>
                        updateBulbs(
                          { on: true, colorHex: scene.hex, sceneName: scene.name },
                          `Set lights to ${scene.name}`
                        )
                      }
                      className={`h-7 flex-1 rounded-md border transition-transform ${
                        active ? 'border-white scale-105' : 'border-transparent opacity-80 hover:opacity-100'
                      }`}
                      style={{ backgroundColor: scene.hex }}
                    />
                  );
                })}
              </div>
            </div>
          </div>

          {/* Smart Plugs (Geyser & Desk Rig) */}
          <div className="p-3.5 rounded-lg bg-[#181529] border border-[#9D4EDD]/20 space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <PlugZap className="w-4 h-4 text-[#B8FF00]" />
                <div>
                  <div className="text-sm font-medium text-[#F4F3FA]">Geyser Smart Plug</div>
                  <div className="text-xs text-[#9A94B8] font-mono-tabular">
                    {smartRoom.plugs.geyserOn
                      ? `Heating · Auto-off ${smartRoom.plugs.autoOffMins}m`
                      : 'Safe Standby'}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  updatePlugs(
                    { geyserOn: !smartRoom.plugs.geyserOn },
                    smartRoom.plugs.geyserOn ? 'Turned geyser off' : 'Turned geyser on'
                  )
                }
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  smartRoom.plugs.geyserOn
                    ? 'bg-[#B8FF00] text-[#07060D]'
                    : 'bg-[#0D0B17] text-[#9A94B8] border border-[#9D4EDD]/25 hover:text-[#F4F3FA]'
                }`}
              >
                {smartRoom.plugs.geyserOn ? 'On' : 'Off'}
              </button>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-[#9D4EDD]/15">
              <div className="flex items-center gap-2.5">
                <Zap className="w-4 h-4 text-[#9D4EDD]" />
                <div>
                  <div className="text-sm font-medium text-[#F4F3FA]">Desk Rig Plug</div>
                  <div className="text-xs text-[#9A94B8]">
                    {smartRoom.plugs.deskRigOn ? 'Monitors & Synth Dock On' : 'Off'}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  updatePlugs(
                    { deskRigOn: !smartRoom.plugs.deskRigOn },
                    smartRoom.plugs.deskRigOn ? 'Turned desk rig off' : 'Turned desk rig on'
                  )
                }
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  smartRoom.plugs.deskRigOn
                    ? 'bg-[#9D4EDD] text-white'
                    : 'bg-[#0D0B17] text-[#9A94B8] border border-[#9D4EDD]/25 hover:text-[#F4F3FA]'
                }`}
              >
                {smartRoom.plugs.deskRigOn ? 'On' : 'Off'}
              </button>
            </div>
          </div>
        </section>

        <hr className="border-[#9D4EDD]/15" />

        {/* Section 3: Adaptive Voice Routines */}
        <section aria-label="Learned Routines" className="space-y-2.5">
          <div className="flex items-center justify-between text-xs text-[#9A94B8]">
            <span className="font-medium text-[#F4F3FA] flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#B8FF00]" />
              Adaptive Routines
            </span>
            <span className="font-mono-tabular">{routines.length} saved</span>
          </div>

          <div className="space-y-2">
            {routines.map((routine) => (
              <button
                key={routine.id}
                type="button"
                onClick={() => onRunRoutine(routine)}
                className="w-full text-left p-3 rounded-lg bg-[#181529] hover:bg-[#211D38] border border-[#9D4EDD]/20 hover:border-[#B8FF00]/50 transition-colors group"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-[#F4F3FA] truncate">
                    {routine.name}
                  </span>
                  <span className="text-xs text-[#B8FF00] flex items-center gap-1 shrink-0">
                    <Play className="w-3 h-3" />
                    Run
                  </span>
                </div>
                <p className="text-xs text-[#9A94B8] mt-1 line-clamp-2">
                  {routine.description}
                </p>
                <div className="text-[11px] text-[#9A94B8]/80 mt-1.5 font-mono-tabular truncate">
                  "{routine.triggerPhrase}" · {routine.runCount} runs
                </div>
              </button>
            ))}
          </div>
        </section>
      </div>
    </aside>
  );
};
