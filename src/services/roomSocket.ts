import type {
  HologramPreset,
  Participant,
  ParticleRipple,
  RoomSyncState,
  SmartRoomState,
} from '../types/eon';
import type { PeerBeaconUpdate } from '../engine/cosmos/peerBeaconsManager';

export interface RoomSocketCallbacks {
  onInit: (selfId: string, state: RoomSyncState) => void;
  onPresenceUpdate: (participants: Participant[]) => void;
  onPresetUpdate: (preset: HologramPreset) => void;
  onDeviceUpdate: (smartRoom: SmartRoomState) => void;
  onRippleSpawn: (ripple: ParticleRipple) => void;
  onPeerBeacon?: (beacon: PeerBeaconUpdate) => void;
  onConnectionChange: (connected: boolean) => void;
}

export class RoomSocketClient {
  private ws: WebSocket | null = null;
  private reconnectTimer: number | null = null;
  private reconnectAttempts = 0;
  private roomId = 'neural-cosmos';
  private presetId?: string;
  private handle = 'Explorer';
  private shouldReconnect = true;
  private callbacks: RoomSocketCallbacks;
  private lastCursorEmitAt = 0;
  private lifecycleBound = false;

  constructor(callbacks: RoomSocketCallbacks) {
    this.callbacks = callbacks;
  }

  private onResumeHint = () => {
    if (!this.shouldReconnect || document.hidden) return;
    if (!this.ws || this.ws.readyState === WebSocket.CLOSED) {
      this.reconnectAttempts = 0;
      this.openSocket();
    }
  };

  private bindLifecycleListeners() {
    if (this.lifecycleBound || typeof window === 'undefined') return;
    this.lifecycleBound = true;
    window.addEventListener('online', this.onResumeHint);
    document.addEventListener('visibilitychange', this.onResumeHint);
  }

  private unbindLifecycleListeners() {
    if (!this.lifecycleBound || typeof window === 'undefined') return;
    this.lifecycleBound = false;
    window.removeEventListener('online', this.onResumeHint);
    document.removeEventListener('visibilitychange', this.onResumeHint);
  }

  connect(roomId: string, handle: string, presetId?: string) {
    this.roomId = roomId;
    this.handle = handle;
    this.presetId = presetId;
    this.shouldReconnect = true;
    this.reconnectAttempts = 0;
    this.bindLifecycleListeners();
    this.openSocket();
  }

  private scheduleReconnect() {
    if (!this.shouldReconnect) return;
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
    }
    const delay = Math.min(15000, 2200 * Math.pow(1.4, this.reconnectAttempts));
    this.reconnectAttempts = Math.min(this.reconnectAttempts + 1, 6);
    this.reconnectTimer = window.setTimeout(() => this.openSocket(), delay);
  }

  private openSocket() {
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      this.ws.onclose = null;
      this.ws.onerror = null;
      try {
        this.ws.close();
      } catch {
        // ignore
      }
      this.ws = null;
    }

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const params = new URLSearchParams({
      room: this.roomId,
      handle: this.handle,
      allowRoom: '1',
    });
    if (this.presetId) {
      params.set('preset', this.presetId);
    }

    let ws: WebSocket;
    try {
      ws = new WebSocket(`${protocol}//${window.location.host}/ws/room?${params.toString()}`);
    } catch {
      this.callbacks.onConnectionChange(false);
      this.scheduleReconnect();
      return;
    }
    this.ws = ws;

    ws.onopen = () => {
      this.reconnectAttempts = 0;
      this.callbacks.onConnectionChange(true);
    };

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(String(event.data)) as {
          type: string;
          selfId?: string;
          state?: RoomSyncState;
          participants?: Participant[];
          preset?: HologramPreset;
          smartRoom?: SmartRoomState;
          ripple?: ParticleRipple;
          beacon?: PeerBeaconUpdate;
        };

        if (msg.type === 'room:init' && msg.state && msg.selfId) {
          this.callbacks.onInit(msg.selfId, msg.state);
        } else if (msg.type === 'presence:update' && msg.participants) {
          this.callbacks.onPresenceUpdate(msg.participants);
        } else if (msg.type === 'preset:update' && msg.preset) {
          this.callbacks.onPresetUpdate(msg.preset);
        } else if (msg.type === 'room:device_update' && msg.smartRoom) {
          this.callbacks.onDeviceUpdate(msg.smartRoom);
        } else if (msg.type === 'ripple:spawn' && msg.ripple) {
          this.callbacks.onRippleSpawn(msg.ripple);
        } else if (msg.type === 'cursor:move' && msg.beacon) {
          this.callbacks.onPeerBeacon?.(msg.beacon);
        }
      } catch {
        // ignore invalid frames
      }
    };

    ws.onclose = () => {
      this.callbacks.onConnectionChange(false);
      this.scheduleReconnect();
    };

    ws.onerror = () => {
      this.callbacks.onConnectionChange(false);
    };
  }

  emitPreset(preset: HologramPreset) {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'preset:update', preset }));
    }
  }

  emitSmartRoom(smartRoom: SmartRoomState) {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'room:device_update', smartRoom }));
    }
  }

  emitRipple(ripple: {
    id: string;
    x: number;
    y: number;
    z: number;
    colorHex: string;
    intensity: number;
  }) {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'ripple:spawn', ripple }));
    }
  }

  emitCursor(x: number, y: number, z: number) {
    const now = performance.now();
    if (now - this.lastCursorEmitAt < 120) return;
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.lastCursorEmitAt = now;
      this.ws.send(JSON.stringify({ type: 'cursor:move', cursor: { x, y, z } }));
    }
  }

  updateHandle(handle: string) {
    this.handle = handle;
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'handle:update', handle }));
    }
  }

  disconnect() {
    this.shouldReconnect = false;
    this.unbindLifecycleListeners();
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      this.ws.onclose = null;
      this.ws.onerror = null;
      try {
        this.ws.close();
      } catch {
        // ignore
      }
      this.ws = null;
    }
  }
}
