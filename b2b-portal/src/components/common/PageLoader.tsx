import React, { useEffect, useState, useRef, useMemo } from 'react';
import {
  calculateCarTravelPercent,
  calculateRoadFillPercent,
  defaultLoaderCoordinator,
  type LoaderState,
} from './loaderStateCoordinator';

export interface PageLoaderProps {
  /**
   * Optional explicit loading progress percentage (0 - 100).
   * When provided, directly drives the car and road indicator through the 3 phases.
   */
  progress?: number;

  /**
   * Boolean loading status indicator.
   * - `true`: Car advances smoothly through Phase 1 (0-70%) and holds in Phase 2 (~85%) while waiting.
   * - `false`: Triggers Phase 3 acceleration (95% -> 100%+) and exits off-screen.
   * Defaults to `true` when mounted.
   */
  isLoading?: boolean;

  /**
   * Error state or error message.
   * When active, freezes the car in place without falsifying completion.
   */
  error?: Error | string | boolean | null;

  /**
   * Optional callback fired when the car completely exits the screen at 100%.
   */
  onAnimationComplete?: () => void;

  /**
   * Status caption text displayed below the road.
   * Defaults to "Connecting Fleet Services"
   */
  message?: string;

  /**
   * Callback to retry if an error occurs.
   */
  onRetry?: () => void;

  /**
   * Enable interactive debug controls (auto-enabled on /loading and /loader routes).
   */
  interactivePreview?: boolean;
}

/**
 * PageLoader — Progress-Synchronized Driving Motion Loader
 *
 * Visual Features:
 * - Perfectly centered vertically & horizontally on viewport
 * - 100% seamless blend with page background (#F8FAFC) — zero container borders
 * - Uses 90% screen width and middle ~30% viewport height
 * - HireD Official Logo centered at the top
 * - High-fidelity executive sedan illustration with dynamic physics:
 *     * Metallic gradient chassis & chrome accents
 *     * Xenon headlight beam projection
 *     * Billowing exhaust smoke particles
 *     * Spinning alloy rims & suspension bounce
 * - Road asphalt surface with continuous dashed lane markings and purple progress fill
 *
 * Motion Kinematics:
 * - Phase 1 (0% to 70%): Slow, smooth, deliberate movement from the left side
 * - Phase 2 (70% to 95%): Progressive acceleration as completion nears
 * - Phase 3 (95% to 100%): Rapid surge, off-screen exit, and completion trigger
 * - Strictly monotonic: Never loops back to the left
 * - Honest loading representation: Never fabricates 100% during prolonged API waits
 * - Error state: Halts motion without false success
 * - Full `prefers-reduced-motion` compliance
 */
export const PageLoader: React.FC<PageLoaderProps> = ({
  progress: externalProgress,
  isLoading = true,
  error: externalError = null,
  onAnimationComplete,
  message = 'Connecting Fleet Services',
  onRetry,
  interactivePreview,
}) => {
  // Check if current route is a dedicated preview route
  const isPreviewRoute = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return (
      interactivePreview ??
      (window.location.pathname === '/loader' || window.location.pathname === '/loading')
    );
  }, [interactivePreview]);

  // Internal state when not externally driven
  const [internalState, setInternalState] = useState<LoaderState>(() =>
    defaultLoaderCoordinator.getState()
  );

  // Manual interactive override state for previewing all 11 test scenarios
  const [manualProgress, setManualProgress] = useState<number | null>(null);
  const [manualError, setManualError] = useState<string | null>(null);

  // Animation completion guard
  const hasTriggeredCompleteRef = useRef(false);

  // Subscribe to coordinator or handle props
  useEffect(() => {
    if (typeof externalProgress === 'number') {
      return;
    }

    const unsubscribe = defaultLoaderCoordinator.subscribe((state) => {
      setInternalState(state);
    });

    // Start lifecycle if idle
    if (defaultLoaderCoordinator.getState().status === 'idle') {
      defaultLoaderCoordinator.start();
    }

    return () => {
      unsubscribe();
    };
  }, [externalProgress]);

  // Synchronize boolean `isLoading` prop changes
  useEffect(() => {
    if (typeof externalProgress === 'number') return;

    if (!isLoading && internalState.status !== 'completed' && internalState.status !== 'completing') {
      defaultLoaderCoordinator.complete().then(() => {
        if (!hasTriggeredCompleteRef.current) {
          hasTriggeredCompleteRef.current = true;
          onAnimationComplete?.();
        }
      });
    }
  }, [isLoading, externalProgress, internalState.status, onAnimationComplete]);

  // Synchronize external error prop
  useEffect(() => {
    if (externalError) {
      const errText =
        typeof externalError === 'string'
          ? externalError
          : externalError instanceof Error
          ? externalError.message
          : 'Failed to connect to fleet services';
      defaultLoaderCoordinator.fail(errText);
    }
  }, [externalError]);

  // Effective progress, car position, and road fill
  const activeError = manualError || (externalError ? String(externalError) : internalState.error);
  const isFailed = Boolean(activeError);

  const activeProgress = useMemo(() => {
    if (manualProgress !== null) return manualProgress;
    if (typeof externalProgress === 'number') return Math.max(0, Math.min(100, externalProgress));
    return internalState.progress;
  }, [manualProgress, externalProgress, internalState.progress]);

  const carTravelPercent = useMemo(() => {
    return calculateCarTravelPercent(activeProgress);
  }, [activeProgress]);

  const roadFillPercent = useMemo(() => {
    return calculateRoadFillPercent(activeProgress);
  }, [activeProgress]);

  const isExiting = activeProgress >= 95;
  const isCompleted = activeProgress >= 100 || internalState.status === 'completed';

  // Fire onAnimationComplete when progress reaches 100%
  useEffect(() => {
    if (isCompleted && !hasTriggeredCompleteRef.current) {
      hasTriggeredCompleteRef.current = true;
      const timer = setTimeout(() => {
        onAnimationComplete?.();
      }, 150);
      return () => clearTimeout(timer);
    }
  }, [isCompleted, onAnimationComplete]);

  // Determine motion phase for CSS styling
  const phaseClass = useMemo(() => {
    if (isFailed) return 'phase-halted';
    if (activeProgress <= 70) return 'phase-1';
    if (activeProgress <= 95) return 'phase-2';
    return 'phase-3';
  }, [isFailed, activeProgress]);

  return (
    <div
      role="status"
      data-testid="page-loader-spinner"
      aria-label="Loading HireD Fleet Portal..."
      aria-live="polite"
      className={`hire-d-loader-container ${phaseClass} ${isFailed ? 'has-error' : ''}`}
    >
      {/* Subtle Ambient Brand Glow */}
      <div className="hire-d-loader-ambient-glow" />

      {/* Main Content Column (Takes 90% viewport width) */}
      <div className="hire-d-loader-content">
        {/* 1. Centered HireD Logo */}
        <div className="hire-d-loader-brand">
          <img
            src="/logo.svg"
            alt="HireD"
            className="hire-d-loader-logo"
          />
        </div>

        {/* 2. Wide Road Stage: 90% screen width, middle ~30% height */}
        <div className="hire-d-road-stage">
          {/* Aerodynamic Wind Speed Lines */}
          <div className="hire-d-wind-layer">
            <span className="hire-d-wind-streak wind-1" />
            <span className="hire-d-wind-streak wind-2" />
            <span className="hire-d-wind-streak wind-3" />
            <span className="hire-d-wind-streak wind-4" />
          </div>

          {/* Moving Vehicle Track Across 90% Width */}
          <div className="hire-d-vehicle-track">
            {/* The Car Slider translates along the road driven by carTravelPercent */}
            <div
              className="hire-d-car-slider"
              style={{
                transform: `translateX(${carTravelPercent}%)`,
                transition: isFailed
                  ? 'none'
                  : isExiting
                  ? 'transform 0.42s cubic-bezier(0.2, 0, 0, 1)'
                  : 'transform 0.25s cubic-bezier(0.16, 1, 0.3, 1)',
              }}
            >
              <div className="hire-d-car-rig">
                {/* Exhaust Smoke Particle System (Active when moving) */}
                {!isFailed && (
                  <div className="hire-d-smoke-emitter">
                    <span className="hire-d-smoke-puff puff-1" />
                    <span className="hire-d-smoke-puff puff-2" />
                    <span className="hire-d-smoke-puff puff-3" />
                    <span className="hire-d-smoke-puff puff-4" />
                  </div>
                )}

                {/* Xenon Headlight Beam Projecting Forward */}
                <div className="hire-d-headlight-cone" />

                {/* Executive Sedan SVG — Moving Forward Left-to-Right with Guaranteed Solid Brand Violet Fill */}
                <svg
                  viewBox="0 0 100 36"
                  className="hire-d-car-svg"
                  aria-hidden="true"
                >
                  {/* Underbody Ground Shadow */}
                  <ellipse cx="48" cy="33" rx="43" ry="2.2" fill="rgba(15, 23, 42, 0.45)" />

                  {/* Main Chassis Silhouette — Aggressive Forward Wedge Stance (Low nose on right, elevated spoiler on left) */}
                  <path
                    d="M 4 26.5 L 2.8 24.5 C 2.2 22 2.5 19 4 17 L 4.5 15.5 L 18 15.5 C 23 15.5 28 11.5 34 8.5 L 52 7.8 C 58 8.5 66 12.5 72 17.5 C 78 18.2 86 19.8 94 21.5 C 96 22 96.5 23.5 95.5 25 L 94 26.5 L 80 27 C 79 22 65 22 64 27 L 29 27 C 28 22 14 22 13 27 L 4 26.5 Z"
                    fill="#6F2794"
                    stroke="#4A1566"
                    strokeWidth="0.8"
                    className="hire-d-car-chassis-base"
                  />

                  {/* Metallic Gloss Upper Highlight (Layered vector sheen — immune to SVG defs/URL bugs) */}
                  <path
                    d="M 18 15.5 C 23 15.5 28 11.5 34 8.5 L 52 7.8 C 58 8.5 66 12.5 72 17.5 L 94 21.5 C 86 20.2 78 19 72 18.5 C 66 14 58 9.5 52 9 L 34 9.5 C 28 12.5 23 16 18 16 Z"
                    fill="#9D4EDD"
                    opacity="0.55"
                  />

                  {/* Deep Lower Underbody & Rocker Shadow */}
                  <path
                    d="M 13 26.5 L 29 26.5 L 29 27.2 L 13 27.2 Z M 64 26.5 L 80 26.5 L 80 27.2 L 64 27.2 Z"
                    fill="#4A1566"
                  />

                  {/* Speed-Wedge Shoulder Crease (Sloping forward from rear tail to front nose) */}
                  <path
                    d="M 4.5 16.5 L 94 22"
                    stroke="#E9D5FF"
                    strokeWidth="0.6"
                    strokeLinecap="round"
                    opacity="0.8"
                  />

                  {/* Cabin Window Opening (Privacy Tint + Aerodynamic Fastback Glass) */}
                  <path
                    d="M 20 16 L 35 9.2 L 51 8.8 L 70 17 L 20 16 Z"
                    fill="#0F172A"
                  />

                  {/* Windshield Reflection Glare (Forward Windshield) */}
                  <polygon points="52,9 68,16.8 61,16.8 47,9" fill="#38BDF8" opacity="0.45" />
                  <polygon points="36,9.5 44,15.8 39,15.8 32,10" fill="#38BDF8" opacity="0.35" />
                  <line x1="53" y1="9.2" x2="69" y2="17" stroke="#FFFFFF" strokeWidth="0.8" opacity="0.5" />

                  {/* Slanted B-Pillar Divider (Raked forward to enhance velocity vector) */}
                  <polygon points="46,8.6 48.5,8.6 47,16.5 44.5,16.5" fill="#1E293B" />

                  {/* Aerodynamic Side View Mirror (Pointed rearward) */}
                  <path d="M 69 17.5 L 66 16.5 L 66 18.5 Z" fill="#4A1566" />
                  <circle cx="68" cy="17.5" r="0.8" fill="#F8FAFC" />

                  {/* Flush Door Handles */}
                  <rect x="54" y="19" width="4.5" height="1" rx="0.5" fill="#F8FAFC" />
                  <rect x="36" y="18.5" width="4.5" height="1" rx="0.5" fill="#F8FAFC" />

                  {/* Front LED Matrix Headlight Assembly (Right / Forward) */}
                  <polygon points="90,21 95,22 93.5,24 89,23" fill="#FEF08A" />
                  <polygon points="90,21 95,22 94,22.8 89.5,22" fill="#67E8F9" opacity="0.8" />
                  <circle cx="92.5" cy="22.5" r="1.1" fill="#FFFFFF" />

                  {/* Rear LED Taillight Bar & Diffuser (Left / Rear) */}
                  <rect x="2.5" y="15.8" width="4" height="2.2" rx="0.8" fill="#EF4444" />
                  <line x1="2.5" y1="16.8" x2="6.5" y2="16.8" stroke="#FCA5A5" strokeWidth="0.6" />
                  <circle cx="3" cy="16.8" r="2.2" fill="#DC2626" opacity="0.85" />

                  {/* Dual Exhaust Tip (Left / Rear) */}
                  <rect x="2" y="25" width="2" height="1.5" rx="0.4" fill="#94A3B8" />

                  {/* Wheel Assembly 1 (Rear Wheel at 21, 28) */}
                  <g className="hire-d-wheel-rotator" style={{ transformOrigin: '21px 28px' }}>
                    <circle cx="21" cy="28" r="6.8" fill="#0F172A" stroke="#1E293B" strokeWidth="1" />
                    <circle cx="21" cy="28" r="4.5" fill="#E2E8F0" />
                    <circle cx="21" cy="28" r="3.2" fill="#0F172A" />
                    <line x1="21" y1="23.8" x2="21" y2="32.2" stroke="#94A3B8" strokeWidth="0.9" />
                    <line x1="16.8" y1="28" x2="25.2" y2="28" stroke="#94A3B8" strokeWidth="0.9" />
                    <line x1="18" y1="25" x2="24" y2="31" stroke="#94A3B8" strokeWidth="0.9" />
                    <line x1="18" y1="31" x2="24" y2="25" stroke="#94A3B8" strokeWidth="0.9" />
                    <circle cx="21" cy="28" r="1.5" fill="#6F2794" />
                  </g>

                  {/* Wheel Assembly 2 (Front Wheel at 72, 28) */}
                  <g className="hire-d-wheel-rotator" style={{ transformOrigin: '72px 28px' }}>
                    <circle cx="72" cy="28" r="6.8" fill="#0F172A" stroke="#1E293B" strokeWidth="1" />
                    <circle cx="72" cy="28" r="4.5" fill="#E2E8F0" />
                    <circle cx="72" cy="28" r="3.2" fill="#0F172A" />
                    <line x1="72" y1="23.8" x2="72" y2="32.2" stroke="#94A3B8" strokeWidth="0.9" />
                    <line x1="67.8" y1="28" x2="76.2" y2="28" stroke="#94A3B8" strokeWidth="0.9" />
                    <line x1="69" y1="25" x2="75" y2="31" stroke="#94A3B8" strokeWidth="0.9" />
                    <line x1="69" y1="31" x2="75" y2="25" stroke="#94A3B8" strokeWidth="0.9" />
                    <circle cx="72" cy="28" r="1.5" fill="#6F2794" />
                  </g>
                </svg>
              </div>
            </div>
          </div>

          {/* Asphalt Road Surface with Lane Markings & Synchronized Progress Fill */}
          <div className="hire-d-road-surface">
            <div className="hire-d-road-ambient-glow" />
            <div className="hire-d-road-lane-stripes" />
            <div
              className="hire-d-road-progress-fill"
              style={{
                width: `${roadFillPercent}%`,
                transition: isFailed
                  ? 'none'
                  : isExiting
                  ? 'width 0.42s cubic-bezier(0.2, 0, 0, 1)'
                  : 'width 0.25s cubic-bezier(0.16, 1, 0.3, 1)',
              }}
            />
          </div>
        </div>

        {/* 3. Simple Centered Caption or Error State */}
        {isFailed ? (
          <div className="hire-d-loader-error-box">
            <div className="hire-d-loader-error-text">
              <span className="hire-d-error-badge">Connection Paused</span>
              <p className="hire-d-error-desc">{activeError}</p>
            </div>
            {onRetry && (
              <button
                type="button"
                className="hire-d-retry-btn"
                onClick={() => {
                  setManualError(null);
                  defaultLoaderCoordinator.start();
                  onRetry();
                }}
              >
                Retry Connection
              </button>
            )}
          </div>
        ) : (
          <div className="hire-d-loader-caption">
            <span className="hire-d-loader-heading">{message}</span>
            <span className="hire-d-loader-dots">
              <span>.</span>
              <span>.</span>
              <span>.</span>
            </span>
          </div>
        )}

        {/* Interactive Scenario Inspection Bar (Visible on /loader and /loading) */}
        {isPreviewRoute && (
          <div className="hire-d-preview-controls">
            <span className="preview-label">Animation Kinematics Inspector:</span>
            <div className="preview-btns">
              <button
                type="button"
                className={`preview-btn ${activeProgress <= 35 && !isFailed ? 'active' : ''}`}
                onClick={() => {
                  setManualError(null);
                  setManualProgress(35);
                }}
              >
                Phase 1 (35%)
              </button>
              <button
                type="button"
                className={`preview-btn ${activeProgress > 70 && activeProgress <= 80 && !isFailed ? 'active' : ''}`}
                onClick={() => {
                  setManualError(null);
                  setManualProgress(75);
                }}
              >
                Phase 2 (75%)
              </button>
              <button
                type="button"
                className={`preview-btn ${activeProgress === 95 && !isFailed ? 'active' : ''}`}
                onClick={() => {
                  setManualError(null);
                  setManualProgress(95);
                }}
              >
                Near Exit (95%)
              </button>
              <button
                type="button"
                className={`preview-btn ${activeProgress >= 100 && !isFailed ? 'active' : ''}`}
                onClick={() => {
                  setManualError(null);
                  setManualProgress(100);
                }}
              >
                Phase 3 (100% Exit)
              </button>
              <button
                type="button"
                className={`preview-btn error-btn ${isFailed ? 'active' : ''}`}
                onClick={() => {
                  setManualError('Simulated Gateway Timeout (Code: 504)');
                }}
              >
                Simulate Error
              </button>
              <button
                type="button"
                className="preview-btn replay-btn"
                onClick={() => {
                  setManualError(null);
                  setManualProgress(null);
                  hasTriggeredCompleteRef.current = false;
                  defaultLoaderCoordinator.start();
                }}
              >
                ↺ Auto Run Cycle
              </button>
            </div>
            <div className="preview-metrics">
              <span>Progress: <strong>{activeProgress.toFixed(1)}%</strong></span>
              <span>Car Track: <strong>{carTravelPercent.toFixed(1)}%</strong></span>
              <span>Road Bar: <strong>{roadFillPercent.toFixed(1)}%</strong></span>
              <span>Status: <strong>{isFailed ? 'HALTED (ERROR)' : isExiting ? 'EXITING (PHASE 3)' : activeProgress > 70 ? 'ACCELERATING (PHASE 2)' : 'CRUISING (PHASE 1)'}</strong></span>
            </div>
          </div>
        )}
      </div>

      {/* Scoped CSS Stylesheet */}
      <style>{`
        /* ── Fullscreen Center Container (Blends seamlessly with page #F8FAFC) ── */
        .hire-d-loader-container {
          position: fixed;
          inset: 0;
          width: 100vw;
          height: 100vh;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          background-color: #F8FAFC;
          z-index: 9999;
          overflow: hidden;
          font-family: inherit;
        }

        .hire-d-loader-ambient-glow {
          position: absolute;
          width: 80vw;
          height: 40vh;
          border-radius: 50%;
          background: radial-gradient(ellipse at center, rgba(111, 39, 148, 0.06) 0%, rgba(157, 78, 221, 0.02) 50%, transparent 75%);
          filter: blur(50px);
          pointer-events: none;
          z-index: 0;
        }

        /* ── Content Column (90% Width, Vertically & Horizontally Centered) ── */
        .hire-d-loader-content {
          position: relative;
          z-index: 1;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          width: 90vw;
          max-width: 1200px;
          margin: 0 auto;
          animation: hireDLoaderFadeIn 0.3s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }

        @keyframes hireDLoaderFadeIn {
          from { opacity: 0; transform: translateY(8px); }
          to { opacity: 1; transform: translateY(0); }
        }

        /* ── Centered Brand Logo (Positioned close to the driving scene for tight visual unity) ── */
        .hire-d-loader-brand {
          display: flex;
          align-items: center;
          justify-content: center;
          margin-bottom: 2px;
          z-index: 5;
        }

        .hire-d-loader-logo {
          height: 44px;
          width: auto;
          object-fit: contain;
          filter: drop-shadow(0 2px 8px rgba(111, 39, 148, 0.16));
          transition: transform 0.2s ease;
        }

        /* ── Wide Road Stage: 90% Screen Width, Compact Height directly connected to Logo ── */
        .hire-d-road-stage {
          position: relative;
          width: 100%;
          height: clamp(96px, 15vh, 128px);
          display: flex;
          flex-direction: column;
          justify-content: flex-end;
          overflow: hidden;
          background: transparent;
          border: none !important;
          outline: none !important;
          box-shadow: none !important;
          margin: 0 0 12px;
        }

        /* ── Aerodynamic Wind Streaks (Expanded across 90% width) ── */
        .hire-d-wind-layer {
          position: absolute;
          inset: 0;
          pointer-events: none;
          z-index: 2;
          overflow: hidden;
        }

        .hire-d-wind-streak {
          position: absolute;
          height: 2px;
          background: linear-gradient(90deg, transparent, rgba(148, 163, 184, 0.75), transparent);
          border-radius: 1px;
          animation: wideWindFlow 1.8s cubic-bezier(0.4, 0, 0.2, 1) infinite;
        }

        .hire-d-wind-streak.wind-1 { top: 22%; width: 90px; animation-delay: 0s; }
        .hire-d-wind-streak.wind-2 { top: 38%; width: 130px; animation-delay: 0.5s; }
        .hire-d-wind-streak.wind-3 { top: 52%; width: 80px; animation-delay: 0.9s; }
        .hire-d-wind-streak.wind-4 { top: 15%; width: 110px; animation-delay: 1.3s; }

        @keyframes wideWindFlow {
          0% { transform: translateX(110vw); opacity: 0; }
          15% { opacity: 0.85; }
          75% { opacity: 0.85; }
          100% { transform: translateX(-150px); opacity: 0; }
        }

        /* ── Moving Vehicle Track Across 90% Width ── */
        .hire-d-vehicle-track {
          position: absolute;
          left: 0;
          bottom: clamp(32px, 5.5vh, 44px);
          width: 100%;
          height: 60px;
          z-index: 4;
          pointer-events: none;
        }

        /* Car Slider: Translated smoothly by carTravelPercent (0% to 118% off-stage) */
        .hire-d-car-slider {
          position: absolute;
          left: 0;
          bottom: 0;
          width: 100%;
          height: 56px;
          will-change: transform;
        }

        .hire-d-car-rig {
          position: absolute;
          left: 0;
          bottom: 0;
          width: 130px;
          height: 56px;
        }

        .hire-d-car-svg {
          width: 100%;
          height: 100%;
          animation: carSuspensionBounce 0.48s ease-in-out infinite alternate;
          filter: drop-shadow(0 8px 12px rgba(111, 39, 148, 0.22));
        }

        .hire-d-car-chassis-base {
          fill: #6F2794 !important;
        }

        @keyframes carSuspensionBounce {
          0% { transform: translateY(0px) rotate(0deg); }
          50% { transform: translateY(-1.2px) rotate(-0.25deg); }
          100% { transform: translateY(0.8px) rotate(0.3deg); }
        }

        /* ── Rotating Wheels: Speeds up dynamically across phases ── */
        .hire-d-wheel-rotator {
          animation: wheelFastSpin 0.52s linear infinite;
        }

        .phase-2 .hire-d-wheel-rotator {
          animation-duration: 0.32s;
        }

        .phase-3 .hire-d-wheel-rotator {
          animation-duration: 0.16s;
        }

        @keyframes wheelFastSpin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }

        /* ── Xenon Headlight Projection Cone ── */
        .hire-d-headlight-cone {
          position: absolute;
          right: -105px;
          bottom: 8px;
          width: 120px;
          height: 34px;
          background: linear-gradient(90deg, rgba(254, 240, 138, 0.6) 0%, rgba(254, 240, 138, 0.2) 45%, transparent 100%);
          clip-path: polygon(0 40%, 100% 0%, 100% 100%, 0 65%);
          filter: blur(2px);
          pointer-events: none;
          z-index: 1;
          opacity: 0.95;
        }

        /* ── Exhaust Smoke Puffs ── */
        .hire-d-smoke-emitter {
          position: absolute;
          left: 4px;
          bottom: 12px;
          width: 12px;
          height: 12px;
          z-index: 2;
        }

        .hire-d-smoke-puff {
          position: absolute;
          width: 12px;
          height: 12px;
          border-radius: 50%;
          background: radial-gradient(circle, rgba(148, 163, 184, 0.75) 0%, rgba(203, 213, 225, 0.3) 60%, transparent 100%);
          opacity: 0;
          animation: smokeBillow 1.1s ease-out infinite;
        }

        .hire-d-smoke-puff.puff-1 { animation-delay: 0s; }
        .hire-d-smoke-puff.puff-2 { animation-delay: 0.26s; }
        .hire-d-smoke-puff.puff-3 { animation-delay: 0.52s; }
        .hire-d-smoke-puff.puff-4 { animation-delay: 0.78s; }

        @keyframes smokeBillow {
          0% {
            opacity: 0.85;
            transform: translate(0, 0) scale(0.4);
          }
          40% {
            opacity: 0.6;
            transform: translate(-18px, -6px) scale(1.1);
          }
          80% {
            opacity: 0.25;
            transform: translate(-36px, -12px) scale(1.7);
          }
          100% {
            opacity: 0;
            transform: translate(-52px, -18px) scale(2.4);
          }
        }

        /* ── Asphalt Road Surface ── */
        .hire-d-road-surface {
          position: relative;
          width: 100%;
          height: clamp(34px, 6vh, 46px);
          background: linear-gradient(180deg, #1E293B 0%, #0F172A 100%);
          border-radius: 9999px;
          box-shadow: 0 4px 16px -2px rgba(15, 23, 42, 0.22);
          overflow: hidden;
          z-index: 3;
        }

        .hire-d-road-ambient-glow {
          position: absolute;
          inset: 0;
          background: radial-gradient(ellipse at 50% 0%, rgba(157, 78, 221, 0.25) 0%, transparent 70%);
          pointer-events: none;
        }

        /* Continuous Dashed Lane Dividers Scrolling Across 90% Width */
        .hire-d-road-lane-stripes {
          position: absolute;
          top: 50%;
          transform: translateY(-50%);
          left: 0;
          width: 200%;
          height: 3.5px;
          background-image: repeating-linear-gradient(
            90deg,
            #F8FAFC 0px,
            #F8FAFC 32px,
            transparent 32px,
            transparent 64px
          );
          opacity: 0.8;
          animation: laneScrollWide 0.85s linear infinite;
        }

        .phase-2 .hire-d-road-lane-stripes {
          animation-duration: 0.55s;
        }

        .phase-3 .hire-d-road-lane-stripes {
          animation-duration: 0.26s;
        }

        @keyframes laneScrollWide {
          from { transform: translateY(-50%) translateX(0); }
          to { transform: translateY(-50%) translateX(-64px); }
        }

        /* Glowing Purple Progress Bar Trail Synchronized with Car */
        .hire-d-road-progress-fill {
          position: absolute;
          bottom: 0;
          left: 0;
          height: 3.5px;
          background: linear-gradient(90deg, #6F2794, #9D4EDD, #C77DFF);
          box-shadow: 0 0 12px rgba(157, 78, 221, 0.85);
          will-change: width;
        }

        /* ── Simple Minimalist Caption ── */
        .hire-d-loader-caption {
          display: flex;
          align-items: baseline;
          justify-content: center;
          gap: 3px;
          margin-top: 6px;
        }

        .hire-d-loader-heading {
          font-size: 15px;
          font-weight: 700;
          color: #0F172A;
          letter-spacing: -0.01em;
        }

        .hire-d-loader-dots {
          display: inline-flex;
          font-size: 18px;
          font-weight: 800;
          color: #6F2794;
          line-height: 1;
        }

        .hire-d-loader-dots span {
          animation: dotsBlink 1.4s infinite;
          opacity: 0;
        }

        .hire-d-loader-dots span:nth-child(1) { animation-delay: 0s; }
        .hire-d-loader-dots span:nth-child(2) { animation-delay: 0.25s; }
        .hire-d-loader-dots span:nth-child(3) { animation-delay: 0.5s; }

        @keyframes dotsBlink {
          0%, 20% { opacity: 0; }
          40% { opacity: 1; }
          100% { opacity: 0; }
        }

        /* ── Error State Box ── */
        .hire-d-loader-error-box {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 10px;
          margin-top: 8px;
          text-align: center;
          animation: hireDLoaderFadeIn 0.3s ease-out;
        }

        .hire-d-error-badge {
          display: inline-block;
          font-size: 11px;
          font-weight: 700;
          text-transform: uppercase;
          letter-spacing: 0.05em;
          padding: 3px 10px;
          border-radius: 9999px;
          background-color: #FEF2F2;
          color: #DC2626;
          border: 1px solid #FECACA;
          margin-bottom: 4px;
        }

        .hire-d-error-desc {
          font-size: 13px;
          color: #64748B;
          max-width: 420px;
          margin: 0;
        }

        .hire-d-retry-btn {
          font-size: 13px;
          font-weight: 600;
          padding: 8px 18px;
          border-radius: 8px;
          background: #6F2794;
          color: #FFFFFF;
          border: none;
          box-shadow: 0 4px 12px rgba(111, 39, 148, 0.25);
          transition: all 0.2s ease;
        }

        .hire-d-retry-btn:hover {
          background: #5B1F7A;
          transform: translateY(-1px);
        }

        /* ── Halt on Failure ── */
        .has-error .hire-d-wheel-rotator,
        .has-error .hire-d-road-lane-stripes,
        .has-error .hire-d-wind-streak,
        .has-error .hire-d-car-svg {
          animation-play-state: paused !important;
        }

        /* ── Interactive Scenario Preview Controls ── */
        .hire-d-preview-controls {
          margin-top: 24px;
          padding: 12px 18px;
          background: #FFFFFF;
          border: 1px solid #E2E8F0;
          border-radius: 12px;
          box-shadow: 0 4px 16px rgba(15, 23, 42, 0.06);
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 8px;
          z-index: 10;
        }

        .preview-label {
          font-size: 12px;
          font-weight: 700;
          color: #475569;
          text-transform: uppercase;
          letter-spacing: 0.03em;
        }

        .preview-btns {
          display: flex;
          flex-wrap: wrap;
          gap: 6px;
          justify-content: center;
        }

        .preview-btn {
          font-size: 12px;
          font-weight: 600;
          padding: 5px 11px;
          border-radius: 6px;
          background: #F1F5F9;
          color: #334155;
          border: 1px solid #CBD5E1;
          transition: all 0.15s ease;
        }

        .preview-btn:hover {
          background: #E2E8F0;
        }

        .preview-btn.active {
          background: #6F2794;
          color: #FFFFFF;
          border-color: #6F2794;
        }

        .preview-btn.error-btn.active {
          background: #DC2626;
          border-color: #DC2626;
          color: #FFFFFF;
        }

        .preview-btn.replay-btn {
          background: #F3E8FA;
          color: #6F2794;
          border-color: #D8B4FE;
        }

        .preview-metrics {
          display: flex;
          gap: 16px;
          font-size: 11px;
          color: #64748B;
          margin-top: 2px;
        }

        .preview-metrics strong {
          color: #0F172A;
        }

        /* ── Accessibility: Reduced Motion ── */
        @media (prefers-reduced-motion: reduce) {
          .hire-d-car-svg,
          .hire-d-wheel-rotator,
          .hire-d-wind-streak,
          .hire-d-smoke-puff,
          .hire-d-road-lane-stripes,
          .hire-d-loader-dots span {
            animation: none !important;
          }
          .hire-d-car-slider,
          .hire-d-road-progress-fill {
            transition: none !important;
          }
        }
      `}</style>
    </div>
  );
};

export default PageLoader;
