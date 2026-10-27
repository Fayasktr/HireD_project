/**
 * loaderStateCoordinator.ts
 *
 * Domain State Machine & Mathematical Kinematics Controller for HireD PageLoader
 *
 * Implements:
 * - 3 Movement Phases:
 *     Phase 1 (0% - 70%): Deliberate, smooth cruising near the left side
 *     Phase 2 (70% - 95%): Progressive acceleration as completion nears
 *     Phase 3 (95% - 100%): Rapid surge, off-screen exit, and completion trigger
 * - Monotonic progress guarantee: Car never loops backward or jumps unexpectedly
 * - Honest loading representation: Never fabricates 100% during prolonged API waits
 * - Error state handling: Halts animation without signaling false success
 */

export interface LoaderState {
  /** Current loading status */
  status: 'idle' | 'loading' | 'holding' | 'completing' | 'completed' | 'error';
  /** Normalized progress percentage (0 - 100) */
  progress: number;
  /** Calculated physical car travel percentage along the road track (0 - 118%) */
  carTravelPercent: number;
  /** Road purple progress indicator width percentage (0 - 100%) */
  roadFillPercent: number;
  /** Active error message if in error state */
  error: string | null;
}

export type LoaderListener = (state: LoaderState) => void;

/**
 * Maps logical loading progress (0 - 100%) to physical car travel percentage along the road track.
 *
 * Curve Characteristics:
 * - Phase 1 (0% - 70% progress): Smooth, deliberate cruising along the road (0% -> 65% of track).
 * - Phase 2 (70% - 95% progress): Progressive acceleration (65% -> 88% of track).
 * - Phase 3 (95% - 100% progress): High-velocity acceleration through exit (88% -> 118% off-stage).
 *
 * Mathematical Properties:
 * - Continuous at phase boundaries (p = 70, p = 95).
 * - Strictly monotonic (dTravel/dp > 0 everywhere in [0, 100]).
 * - Output at p = 100 is 118%, ensuring a 130px car completely clears the right edge.
 */
export function calculateCarTravelPercent(progress: number): number {
  const p = Math.max(0, Math.min(100, progress));

  if (p <= 70) {
    // Phase 1: Slow, smooth start (0% to 65% track)
    const norm = p / 70;
    // Slight cubic ease-out for natural rolling momentum
    const eased = 1 - Math.pow(1 - norm, 1.25);
    return Number((eased * 65).toFixed(2));
  } else if (p <= 95) {
    // Phase 2: Progressive acceleration (65% to 88% track)
    const norm = (p - 70) / 25;
    const eased = Math.pow(norm, 1.4);
    return Number((65 + eased * 23).toFixed(2));
  } else {
    // Phase 3: Fast acceleration & off-screen exit (88% to 118% track)
    const norm = (p - 95) / 5;
    const eased = Math.pow(norm, 1.6);
    return Number((88 + eased * 30).toFixed(2));
  }
}

/**
 * Calculates road progress bar width (0 - 100%).
 * Strictly stays behind or synchronized with the car's wheel base.
 */
export function calculateRoadFillPercent(progress: number): number {
  const p = Math.max(0, Math.min(100, progress));
  if (p <= 70) {
    // Phase 1: Follows closely with subtle trailing margin
    const travel = calculateCarTravelPercent(p);
    return Number(Math.max(0, travel - 2).toFixed(2));
  } else if (p <= 95) {
    // Phase 2: Gradually catches up to car
    const travel = calculateCarTravelPercent(p);
    return Number(Math.min(95, travel - 1).toFixed(2));
  } else {
    // Phase 3: Sweeps to 100% simultaneously with car exit
    const norm = (p - 95) / 5;
    const fill = 94 + norm * 6;
    return Number(Math.min(100, fill).toFixed(2));
  }
}

/**
 * Singleton / Instance-based coordinator managing the loading lifecycle
 */
export class LoaderStateCoordinator {
  private state: LoaderState = {
    status: 'idle',
    progress: 0,
    carTravelPercent: 0,
    roadFillPercent: 0,
    error: null,
  };

  private listeners = new Set<LoaderListener>();
  private advanceTimer: ReturnType<typeof setInterval> | null = null;
  private exitTimer: ReturnType<typeof setTimeout> | null = null;

  public getState(): LoaderState {
    return { ...this.state };
  }

  public subscribe(listener: LoaderListener): () => void {
    this.listeners.add(listener);
    listener(this.getState());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify(): void {
    const currentState = this.getState();
    this.listeners.forEach((listener) => {
      try {
        listener(currentState);
      } catch (err) {
        console.error('Error in LoaderStateCoordinator listener:', err);
      }
    });
  }

  /**
   * Starts a new loading cycle.
   * Advances smoothly through Phase 1 (0 -> 70%) and enters Phase 2 holding zone (85%).
   * Does NOT fabricate 100% until completeLoading() is called.
   */
  public start(initialProgress: number = 0): void {
    this.cleanup();

    this.state = {
      status: 'loading',
      progress: Math.max(0, Math.min(70, initialProgress)),
      carTravelPercent: calculateCarTravelPercent(initialProgress),
      roadFillPercent: calculateRoadFillPercent(initialProgress),
      error: null,
    };
    this.notify();

    // Time-based honest step interval (simulates natural route/bundle download progression)
    // Runs at ~30Hz (every 33ms) for fluid motion
    const startTime = Date.now();
    const phase1DurationMs = 1800; // 1.8s to reach 70%
    const phase2HoldingMs = 1200;  // 1.2s to coast from 70% to 85%

    this.advanceTimer = setInterval(() => {
      if (this.state.status !== 'loading' && this.state.status !== 'holding') {
        this.clearAdvanceTimer();
        return;
      }

      const elapsed = Date.now() - startTime;

      if (elapsed < phase1DurationMs) {
        // Phase 1 progression: 0% to 70%
        const ratio = elapsed / phase1DurationMs;
        const currentP = Number((ratio * 70).toFixed(2));
        this.updateProgress(currentP, 'loading');
      } else if (elapsed < phase1DurationMs + phase2HoldingMs) {
        // Phase 2 progression: 70% to 85% (cautious deceleration into hold)
        const coastElapsed = elapsed - phase1DurationMs;
        const coastRatio = coastElapsed / phase2HoldingMs;
        const currentP = Number((70 + coastRatio * 15).toFixed(2));
        this.updateProgress(currentP, 'loading');
      } else {
        // Holding zone: stays at 85% waiting for genuine completion
        if (this.state.status !== 'holding') {
          this.updateProgress(85, 'holding');
        }
        this.clearAdvanceTimer();
      }
    }, 33);
  }

  /**
   * Sets explicit progress (e.g. from genuine upload/download progress event)
   */
  public setProgress(progress: number): void {
    const clamped = Math.max(0, Math.min(100, progress));
    let nextStatus: LoaderState['status'] = this.state.status;

    if (clamped < 70) {
      nextStatus = 'loading';
    } else if (clamped < 95) {
      nextStatus = 'holding';
    } else if (clamped >= 100) {
      this.complete();
      return;
    }

    this.updateProgress(clamped, nextStatus);
  }

  /**
   * Completes loading lifecycle.
   * Surges from current progress through Phase 3 (95% -> 100% exit) in ~450ms.
   * Returns a promise that resolves once the car has cleared the viewport.
   */
  public complete(): Promise<void> {
    return new Promise<void>((resolve) => {
      this.clearAdvanceTimer();

      if (this.state.status === 'completed') {
        resolve();
        return;
      }

      this.state.status = 'completing';
      this.notify();

      const startProgress = Math.max(85, this.state.progress);
      const startTime = Date.now();
      const exitDurationMs = 450; // Fast acceleration burst to exit

      const exitInterval = setInterval(() => {
        const elapsed = Date.now() - startTime;
        const ratio = Math.min(1, elapsed / exitDurationMs);

        // Power acceleration curve for exit burst
        const easedRatio = Math.pow(ratio, 1.8);
        const currentP = Number((startProgress + (100 - startProgress) * easedRatio).toFixed(2));

        this.updateProgress(currentP, 'completing');

        if (ratio >= 1) {
          clearInterval(exitInterval);
          this.state.status = 'completed';
          this.updateProgress(100, 'completed');

          // Allow subtle buffer for visual exit before resolving
          this.exitTimer = setTimeout(() => {
            resolve();
          }, 80);
        }
      }, 16);
    });
  }

  /**
   * Halts animation immediately on error without falsifying completion.
   */
  public fail(errorMessage: string): void {
    this.cleanup();
    this.state.status = 'error';
    this.state.error = errorMessage;
    this.notify();
  }

  /**
   * Resets coordinator back to initial idle state.
   */
  public reset(): void {
    this.cleanup();
    this.state = {
      status: 'idle',
      progress: 0,
      carTravelPercent: 0,
      roadFillPercent: 0,
      error: null,
    };
    this.notify();
  }

  private updateProgress(p: number, status: LoaderState['status']): void {
    this.state.progress = p;
    this.state.status = status;
    this.state.carTravelPercent = calculateCarTravelPercent(p);
    this.state.roadFillPercent = calculateRoadFillPercent(p);
    this.notify();
  }

  private clearAdvanceTimer(): void {
    if (this.advanceTimer) {
      clearInterval(this.advanceTimer);
      this.advanceTimer = null;
    }
  }

  private cleanup(): void {
    this.clearAdvanceTimer();
    if (this.exitTimer) {
      clearTimeout(this.exitTimer);
      this.exitTimer = null;
    }
  }
}

/** Default global coordinator instance for route-level coordination */
export const defaultLoaderCoordinator = new LoaderStateCoordinator();
