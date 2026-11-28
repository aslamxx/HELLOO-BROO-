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
import type { LearnedRoutine, SmartRoomState } from '../types/eon';

interface SmartRoomSidebarProps {
  smartRoom: SmartRoomState;
  routines: LearnedRoutine[];
  onUpdateSmartRoom: (next: SmartRoomState, logAction?: string, logDetail?: string) => void;
  onRunRoutine: (routine: LearnedRoutine) => void;
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
}

const BULB_SCENES = [
  { name: 'Electric Cyan', hex: '#22D3EE' },
  { name: 'Ultraviolet', hex: '#8B5CF6' },
  { name: 'Controlled Magenta', hex: '#E040A0' },
  { name: 'Neon Lime', hex: '#B4F82A' },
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
    (smartRoom.ac.on
      ? smartRoom.ac.mode === 'turbo'
        ? 1450
        : smartRoom.ac.mode === 'eco'
          ? 780
          : 1120
      : 0) +
    (smartRoom.projector.on ? 240 : 0) +
    (smartRoom.bulbs.on ? Math.round(14 + (smartRoom.bulbs.brightness / 100) * 28) : 0) +
    (smartRoom.plugs.geyserOn ? 2000 : 0) +
    (smartRoom.plugs.deskRigOn ? 185 : 0);

  const updateAc = (patch: Partial<SmartRoomState['ac']>, label: string) => {
    const next: SmartRoomState = {
      ...smartRoom,
      ac: { ...smartRoom.ac, ...patch },
    };
    onUpdateSmartRoom(
      next,
      label,
      `${next.ac.on ? `${next.ac.tempC}°C ${next.ac.mode}` : 'Off'}`
    );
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
      } w-[308px] shrink-0 flex-col bg-[#0C0E18] border-l border-[#22D3EE]/20 h-full select-none`}
    >
      {/* Sidebar Header */}
      <div className="px-4 py-3.5 border-b border-white/10 flex items-center justify-between">
        <div>
          <h2 className="font-display text-sm font-semibold text-[#F2F5FA] tracking-wide">
            Smart Room Deck
          </h2>
          <p className="text-xs text-[#8E9BB2] mt-0.5 font-mono-tabular">
            BroadLink IR · Wi-Fi · {activeWatts} W
          </p>
        </div>
        {mobileOpen && onCloseMobile && (
          <button
            type="button"
            onClick={onCloseMobile}
            className="px-2.5 py-1 text-xs text-[#8E9BB2] hover:text-[#F2F5FA] border border-white/15 rounded-md"
          >
            Close
          </button>
        )}
      </div>

      {/* Scrollable Device & Routine Controls */}
      <div className="flex-1 overflow-y-auto custom-scroll px-4 py-4 space-y-5">
        {/* Section 1: BroadLink IR / RF */}
        <section aria-label="BroadLink IR Devices" className="space-y-3">
          <div className="flex items-center justify-between text-xs text-[#8E9BB2]">
            <span className="font-medium text-[#F2F5FA]">BroadLink IR Control</span>
            <span>AC · Projector</span>
          </div>

          {/* AC Controller */}
          <div className="p-3.5 rounded-lg bg-[#141827] border border-white/10 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <AirVent className="w-4 h-4 text-[#22D3EE]" />
                <div>
                  <div className="text-sm font-medium text-[#F2F5FA]">Room AC</div>
                  <div className="text-xs text-[#8E9BB2] font-mono-tabular">
                    {smartRoom.ac.on
                      ? `${smartRoom.ac.tempC}°C · ${smartRoom.ac.mode}`
                      : 'Standby'}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  updateAc(
                    { on: !smartRoom.ac.on },
                    smartRoom.ac.on ? 'Turned AC off' : 'Turned AC on'
                  )
                }
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  smartRoom.ac.on
                    ? 'bg-[#22D3EE] text-[#05060B]'
                    : 'bg-[#0C0E18] text-[#8E9BB2] border border-white/12 hover:text-[#F2F5FA]'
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
                  className="w-8 h-8 rounded-md bg-[#0C0E18] border border-white/12 text-[#F2F5FA] hover:border-[#22D3EE]/60 font-mono-tabular text-sm"
                >
                  −
                </button>
                <div className="flex items-center gap-1 px-2 text-sm font-semibold font-mono-tabular text-[#F2F5FA]">
                  <Thermometer className="w-3.5 h-3.5 text-[#E040A0]" />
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
                  className="w-8 h-8 rounded-md bg-[#0C0E18] border border-white/12 text-[#F2F5FA] hover:border-[#22D3EE]/60 font-mono-tabular text-sm"
                >
                  +
                </button>
              </div>

              <div className="flex items-center gap-1 bg-[#0C0E18] p-0.5 rounded-md border border-white/10">
                {(['cool', 'eco', 'turbo'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => updateAc({ on: true, mode }, `AC mode ${mode}`)}
                    className={`px-2 py-1 text-[11px] font-medium rounded capitalize transition-colors ${
                      smartRoom.ac.mode === mode && smartRoom.ac.on
                        ? 'bg-[#8B5CF6] text-white'
                        : 'text-[#8E9BB2] hover:text-[#F2F5FA]'
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Projector / TV Controller */}
          <div className="p-3.5 rounded-lg bg-[#141827] border border-white/10 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Projector className="w-4 h-4 text-[#E040A0]" />
                <div>
                  <div className="text-sm font-medium text-[#F2F5FA]">Projector / TV</div>
                  <div className="text-xs text-[#8E9BB2]">
                    {smartRoom.projector.on
                      ? `${smartRoom.projector.source} · Active`
                      : 'Standby'}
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
                    ? 'bg-[#E040A0] text-white'
                    : 'bg-[#0C0E18] text-[#8E9BB2] border border-white/12 hover:text-[#F2F5FA]'
                }`}
              >
                {smartRoom.projector.on ? 'On' : 'Off'}
              </button>
            </div>

            <div className="flex items-center gap-1 bg-[#0C0E18] p-1 rounded-md border border-white/10">
              {(['HDMI 1', 'Cast', 'Console'] as const).map((src) => (
                <button
                  key={src}
                  type="button"
                  onClick={() =>
                    updateProjector({ on: true, source: src }, `Projector input ${src}`)
                  }
                  className={`flex-1 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                    smartRoom.projector.source === src && smartRoom.projector.on
                      ? 'bg-[#1D253D] text-[#22D3EE]'
                      : 'text-[#8E9BB2] hover:text-[#F2F5FA]'
                  }`}
                >
                  {src}
                </button>
              ))}
            </div>
          </div>
        </section>

        <hr className="border-white/10" />

        {/* Section 2: Wi-Fi Smart Devices */}
        <section aria-label="Wi-Fi Smart Devices" className="space-y-3">
          <div className="flex items-center justify-between text-xs text-[#8E9BB2]">
            <span className="font-medium text-[#F2F5FA]">Wi-Fi Lighting & Plugs</span>
            <span>Synced to 3D Rig</span>
          </div>

          {/* Smart Bulbs */}
          <div className="p-3.5 rounded-lg bg-[#141827] border border-white/10 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Lightbulb
                  className="w-4 h-4"
                  style={{ color: smartRoom.bulbs.on ? smartRoom.bulbs.colorHex : '#8E9BB2' }}
                />
                <div>
                  <div className="text-sm font-medium text-[#F2F5FA]">Smart Bulbs</div>
                  <div className="text-xs text-[#8E9BB2] font-mono-tabular">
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
                    ? 'bg-[#8B5CF6] text-white'
                    : 'bg-[#0C0E18] text-[#8E9BB2] border border-white/12 hover:text-[#F2F5FA]'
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
                  updateBulbs(
                    { on: true, brightness: Number(e.target.value) },
                    'Adjusted bulb brightness'
                  )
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
                        active
                          ? 'border-white scale-105'
                          : 'border-transparent opacity-80 hover:opacity-100'
                      }`}
                      style={{ backgroundColor: scene.hex }}
                    />
                  );
                })}
              </div>
            </div>
          </div>

          {/* Smart Plugs (Geyser & Desk Rig) */}
          <div className="p-3.5 rounded-lg bg-[#141827] border border-white/10 space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <PlugZap className="w-4 h-4 text-[#B4F82A]" />
                <div>
                  <div className="text-sm font-medium text-[#F2F5FA]">Geyser Smart Plug</div>
                  <div className="text-xs text-[#8E9BB2] font-mono-tabular">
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
                    ? 'bg-[#B4F82A] text-[#05060B]'
                    : 'bg-[#0C0E18] text-[#8E9BB2] border border-white/12 hover:text-[#F2F5FA]'
                }`}
              >
                {smartRoom.plugs.geyserOn ? 'On' : 'Off'}
              </button>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-white/10">
              <div className="flex items-center gap-2.5">
                <Zap className="w-4 h-4 text-[#22D3EE]" />
                <div>
                  <div className="text-sm font-medium text-[#F2F5FA]">Desk Rig Plug</div>
                  <div className="text-xs text-[#8E9BB2]">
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
                    ? 'bg-[#22D3EE] text-[#05060B]'
                    : 'bg-[#0C0E18] text-[#8E9BB2] border border-white/12 hover:text-[#F2F5FA]'
                }`}
              >
                {smartRoom.plugs.deskRigOn ? 'On' : 'Off'}
              </button>
            </div>
          </div>
        </section>

        <hr className="border-white/10" />

        {/* Section 3: Adaptive Voice Routines */}
        <section aria-label="Learned Routines" className="space-y-2.5">
          <div className="flex items-center justify-between text-xs text-[#8E9BB2]">
            <span className="font-medium text-[#F2F5FA] flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#22D3EE]" />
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
                className="w-full text-left p-3 rounded-lg bg-[#141827] hover:bg-[#1B2237] border border-white/10 hover:border-[#22D3EE]/45 transition-colors group"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-[#F2F5FA] truncate">
                    {routine.name}
                  </span>
                  <span className="text-xs text-[#22D3EE] flex items-center gap-1 shrink-0">
                    <Play className="w-3 h-3" />
                    Run
                  </span>
                </div>
                <p className="text-xs text-[#8E9BB2] mt-1 line-clamp-2">
                  {routine.description}
                </p>
                <div className="text-[11px] text-[#8E9BB2]/80 mt-1.5 font-mono-tabular truncate">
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
