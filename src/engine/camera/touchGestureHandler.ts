export interface TouchGestureCallbacks {
  /** Return false during intro choreography or when the camera is locked. */
  canHandle?: () => boolean;
  /** Called when a 2-finger pinch/pan gesture takes ownership of the camera. */
  onGestureStart?: () => void;
  /**
   * Called on every 2-finger move frame.
   * - `zoomScale` > 1 means fingers spread apart (zoom in); < 1 means fingers pinched together (zoom out).
   * - `panDeltaX`, `panDeltaY` are midpoint screen-space deltas in CSS pixels.
   */
  onPinchPan: (
    zoomScale: number,
    panDeltaX: number,
    panDeltaY: number,
    viewportHeight: number
  ) => void;
  /** Called once all fingers lift after a multi-touch gesture. */
  onGestureEnd?: () => void;
  /** Optional single-finger double-tap reset hook. */
  onDoubleTap?: () => void;
}

/**
 * Lightweight, zero-allocation touch-gesture handler for the 3D HologramCanvas.
 * Handles simultaneous 2-finger pinch-to-zoom and camera panning cleanly while
 * preventing browser page-zoom/scroll hijacking and avoiding jump artifacts when
 * transitioning between 2-finger and 1-finger contact.
 */
export class TouchGestureHandler {
  private readonly element: HTMLElement;
  private readonly callbacks: TouchGestureCallbacks;

  private activeMultiTouch = false;
  private suppressingUntilLift = false;
  private prevDistance = 0;
  private prevMidX = 0;
  private prevMidY = 0;

  // Single-finger double-tap tracking
  private singleStartX = 0;
  private singleStartY = 0;
  private singleMoved = false;
  private lastTapTime = 0;
  private lastTapX = 0;
  private lastTapY = 0;

  constructor(element: HTMLElement, callbacks: TouchGestureCallbacks) {
    this.element = element;
    this.callbacks = callbacks;

    this.element.addEventListener('touchstart', this.onTouchStart, {
      passive: false,
      capture: true,
    });
    this.element.addEventListener('touchmove', this.onTouchMove, {
      passive: false,
      capture: true,
    });
    this.element.addEventListener('touchend', this.onTouchEnd, {
      passive: true,
      capture: true,
    });
    this.element.addEventListener('touchcancel', this.onTouchCancel, {
      passive: true,
      capture: true,
    });
  }

  /** True while a 2-finger pinch/pan gesture is active or waiting for all fingers to lift. */
  isMultiTouchActive(): boolean {
    return this.activeMultiTouch || this.suppressingUntilLift;
  }

  private samplePair(touches: TouchList): { dist: number; midX: number; midY: number } {
    const t0 = touches[0];
    const t1 = touches[1];
    const dx = t1.clientX - t0.clientX;
    const dy = t1.clientY - t0.clientY;
    return {
      dist: Math.hypot(dx, dy),
      midX: (t0.clientX + t1.clientX) * 0.5,
      midY: (t0.clientY + t1.clientY) * 0.5,
    };
  }

  private readonly onTouchStart = (e: TouchEvent): void => {
    if (this.callbacks.canHandle && !this.callbacks.canHandle()) {
      return;
    }

    if (e.touches.length === 1 && !this.suppressingUntilLift) {
      const t = e.touches[0];
      this.singleStartX = t.clientX;
      this.singleStartY = t.clientY;
      this.singleMoved = false;
      return;
    }

    if (e.touches.length >= 2) {
      // Prevent browser native pinch-zoom / scroll and take clean camera ownership
      if (e.cancelable) {
        e.preventDefault();
      }
      this.singleMoved = true;
      this.lastTapTime = 0;

      const { dist, midX, midY } = this.samplePair(e.touches);
      this.prevDistance = dist;
      this.prevMidX = midX;
      this.prevMidY = midY;

      if (!this.activeMultiTouch) {
        this.activeMultiTouch = true;
        this.suppressingUntilLift = true;
        this.callbacks.onGestureStart?.();
      }
    }
  };

  private readonly onTouchMove = (e: TouchEvent): void => {
    if (this.callbacks.canHandle && !this.callbacks.canHandle()) {
      if (this.activeMultiTouch || this.suppressingUntilLift) {
        this.finishGesture();
      }
      return;
    }

    if (e.touches.length === 1 && !this.suppressingUntilLift) {
      const t = e.touches[0];
      if (Math.hypot(t.clientX - this.singleStartX, t.clientY - this.singleStartY) > 10) {
        this.singleMoved = true;
      }
      return;
    }

    if (e.touches.length >= 2) {
      if (e.cancelable) {
        e.preventDefault();
      }

      const { dist, midX, midY } = this.samplePair(e.touches);

      if (!this.activeMultiTouch) {
        this.activeMultiTouch = true;
        this.suppressingUntilLift = true;
        this.prevDistance = dist;
        this.prevMidX = midX;
        this.prevMidY = midY;
        this.callbacks.onGestureStart?.();
        return;
      }

      const rawScale =
        this.prevDistance > 6 && dist > 6 ? dist / this.prevDistance : 1;
      // Clamp per-event ratio to prevent sudden jumps from noisy digitizers
      const zoomScale = Math.max(0.75, Math.min(1.35, rawScale));
      const panDeltaX = midX - this.prevMidX;
      const panDeltaY = midY - this.prevMidY;

      this.prevDistance = dist;
      this.prevMidX = midX;
      this.prevMidY = midY;

      const viewportHeight = Math.max(
        1,
        this.element.clientHeight || window.innerHeight || 1
      );
      this.callbacks.onPinchPan(zoomScale, panDeltaX, panDeltaY, viewportHeight);
    } else if (this.suppressingUntilLift && e.cancelable) {
      // Keep suppressing residual 1-finger move until all fingers lift after a 2-finger pinch/pan
      e.preventDefault();
    }
  };

  private readonly onTouchEnd = (e: TouchEvent): void => {
    if (this.activeMultiTouch || this.suppressingUntilLift) {
      if (e.touches.length >= 2) {
        // Re-anchor pair when going from 3+ fingers back to 2 fingers
        const { dist, midX, midY } = this.samplePair(e.touches);
        this.prevDistance = dist;
        this.prevMidX = midX;
        this.prevMidY = midY;
      } else if (e.touches.length === 1) {
        // Pause pinch/pan while waiting for final finger to lift so OrbitControls doesn't snap
        this.activeMultiTouch = false;
      } else {
        this.finishGesture();
      }
      return;
    }

    // Single-finger double-tap detection for camera reset on touchscreens
    if (
      e.touches.length === 0 &&
      e.changedTouches.length === 1 &&
      !this.singleMoved &&
      (!this.callbacks.canHandle || this.callbacks.canHandle())
    ) {
      const t = e.changedTouches[0];
      const now = performance.now();
      const withinTime = now - this.lastTapTime < 280;
      const withinDist = Math.hypot(t.clientX - this.lastTapX, t.clientY - this.lastTapY) < 26;
      if (withinTime && withinDist) {
        this.lastTapTime = 0;
        this.callbacks.onDoubleTap?.();
      } else {
        this.lastTapTime = now;
        this.lastTapX = t.clientX;
        this.lastTapY = t.clientY;
      }
    }
  };

  private readonly onTouchCancel = (): void => {
    if (this.activeMultiTouch || this.suppressingUntilLift) {
      this.finishGesture();
    }
    this.singleMoved = true;
  };

  private finishGesture(): void {
    const wasActive = this.activeMultiTouch || this.suppressingUntilLift;
    this.activeMultiTouch = false;
    this.suppressingUntilLift = false;
    this.prevDistance = 0;
    if (wasActive) {
      this.callbacks.onGestureEnd?.();
    }
  }

  dispose(): void {
    this.element.removeEventListener('touchstart', this.onTouchStart, {
      capture: true,
    });
    this.element.removeEventListener('touchmove', this.onTouchMove, {
      capture: true,
    });
    this.element.removeEventListener('touchend', this.onTouchEnd, {
      capture: true,
    });
    this.element.removeEventListener('touchcancel', this.onTouchCancel, {
      capture: true,
    });
  }
}
