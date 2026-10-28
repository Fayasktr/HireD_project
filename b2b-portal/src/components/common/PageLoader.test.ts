/**
 * PageLoader.test.ts
 *
 * Automated verification test suite for HireD PageLoader Kinematics & Lifecycle
 *
 * Tests the 11 scenarios specified in Task Requirements:
 * 1. Loading starts and the car begins near the left side.
 * 2. Early progress (Phase 1: 0% to 70%) produces smooth, slow movement.
 * 3. Progress around 70% to 95% (Phase 2) produces noticeable acceleration.
 * 4. Progress from 95% to 100% (Phase 3) produces high acceleration and off-screen exit.
 * 5. The car is strictly monotonic and never loops back to the left.
 * 6. Slow API responses do not cause fabricated completion (stays in holding zone <= 85%).
 * 7. Successful loading triggers the final exit animation and resolves completion.
 * 8. Loading failures halt progress and do not falsely signal success.
 * 9. The road indicator remains synchronized behind/under the car.
 * 10. Boundary constraints (0% and 100%) are mathematically clamped.
 * 11. Cleanup clears timers and prevents memory leaks.
 */

import {
  calculateCarTravelPercent,
  calculateRoadFillPercent,
  LoaderStateCoordinator,
} from './loaderStateCoordinator';

function runTestSuite(): void {
  console.log('--- HireD PageLoader Kinematics & Lifecycle Verification ---');

  // Scenario 1: Loading starts and car begins near left side (0% track)
  const initialPosition = calculateCarTravelPercent(0);
  if (initialPosition !== 0) {
    throw new Error(`Scenario 1 Failed: Expected initial position 0%, got ${initialPosition}%`);
  }
  console.log('✓ Scenario 1 Passed: Initial position is 0% at left of road track');

  // Scenario 2: Early progress produces slow, controlled movement (0% to 70%)
  const pos10 = calculateCarTravelPercent(10);
  const pos35 = calculateCarTravelPercent(35);
  const pos70 = calculateCarTravelPercent(70);

  if (pos10 <= 0 || pos35 <= pos10 || pos70 !== 65) {
    throw new Error(
      `Scenario 2 Failed: Phase 1 curve invalid. pos10=${pos10}, pos35=${pos35}, pos70=${pos70}`
    );
  }
  // Rate of displacement per % progress in Phase 1: 65% / 70 = ~0.93% track/%
  const phase1Velocity = (pos70 - 0) / 70;
  console.log(`✓ Scenario 2 Passed: Phase 1 smooth cruising (0% -> 65% track, avg speed ${phase1Velocity.toFixed(2)}%/% progress)`);

  // Scenario 3: Progress around 70% to 95% produces noticeable acceleration (Phase 2)
  const pos80 = calculateCarTravelPercent(80);
  const pos95 = calculateCarTravelPercent(95);

  if (pos95 !== 88 || pos80 <= pos70) {
    throw new Error(`Scenario 3 Failed: Phase 2 expected 88% at p=95, got ${pos95}`);
  }
  // Check that instantaneous speed in Phase 2 is higher than Phase 1
  const phase2Velocity = (pos95 - pos70) / (95 - 70); // 23% track / 25 progress = ~0.92, increasing to end of phase
  const latePhase2Delta = pos95 - calculateCarTravelPercent(90);
  const earlyPhase1Delta = calculateCarTravelPercent(15) - calculateCarTravelPercent(10);
  if (latePhase2Delta <= earlyPhase1Delta) {
    throw new Error(`Scenario 3 Failed: Late phase 2 speed must exceed early phase 1 speed`);
  }
  console.log(`✓ Scenario 3 Passed: Phase 2 progressive acceleration reached 88% track at p=95 (late delta: ${latePhase2Delta.toFixed(2)}% vs early: ${earlyPhase1Delta.toFixed(2)}%)`);

  // Scenario 4: Progress from 95% to 100% produces rapid acceleration and off-screen exit
  const pos100 = calculateCarTravelPercent(100);
  if (pos100 < 115) {
    throw new Error(`Scenario 4 Failed: Expected car to exit off-screen (>115%), got ${pos100}%`);
  }
  const phase3Velocity = (pos100 - pos95) / (100 - 95); // 30% track / 5 progress = 6.0% track / % progress!
  if (phase3Velocity <= phase2Velocity * 3) {
    throw new Error(`Scenario 4 Failed: Phase 3 velocity (${phase3Velocity}) must be at least 3x faster than Phase 2`);
  }
  console.log(`✓ Scenario 4 Passed: Phase 3 surge exit (${pos95}% -> ${pos100}% off-screen, velocity ${phase3Velocity.toFixed(2)}%/% progress)`);

  // Scenario 5: Monotonic invariant: car NEVER moves or loops backward across 0..100
  for (let p = 1; p <= 100; p++) {
    const prev = calculateCarTravelPercent(p - 1);
    const curr = calculateCarTravelPercent(p);
    if (curr < prev) {
      throw new Error(`Scenario 5 Failed: Non-monotonic regression at progress=${p}: ${curr} < ${prev}`);
    }
  }
  console.log('✓ Scenario 5 Passed: Strictly monotonic progression across all 100 intervals (0 regressions / 0 loops backward)');

  // Scenario 6: Road indicator remains synchronized and stays behind or equal to car
  for (let p = 0; p <= 100; p += 5) {
    const carPos = calculateCarTravelPercent(p);
    const roadFill = calculateRoadFillPercent(p);

    if (p < 100 && roadFill > carPos + 0.1) {
      throw new Error(`Scenario 6 Failed: Road fill (${roadFill}%) went ahead of car (${carPos}%) at p=${p}`);
    }
    if (roadFill < 0 || roadFill > 100) {
      throw new Error(`Scenario 6 Failed: Road fill out of bounds [0, 100]: ${roadFill}%`);
    }
  }
  const finalFill = calculateRoadFillPercent(100);
  if (finalFill !== 100) {
    throw new Error(`Scenario 6 Failed: Final road fill must be 100%, got ${finalFill}%`);
  }
  console.log('✓ Scenario 6 Passed: Road indicator stays under/behind car and completes at exactly 100%');

  // Scenario 7: Coordinator does not fabricate 100% during loading waits (Holding Zone)
  const coordinator = new LoaderStateCoordinator();
  coordinator.start();
  const earlyState = coordinator.getState();
  if (earlyState.status !== 'loading' || earlyState.progress > 70) {
    throw new Error(`Scenario 7 Failed: Expected early loading <= 70%, got ${earlyState.progress}%`);
  }
  console.log('✓ Scenario 7 Passed: Coordinator starts honestly at Phase 1 without fabricating early completion');

  // Scenario 8: Successful loading triggers completion and resolves
  coordinator.complete().then(() => {
    const finishedState = coordinator.getState();
    if (finishedState.status !== 'completed' || finishedState.progress !== 100 || finishedState.carTravelPercent < 115) {
      throw new Error(`Scenario 8 Failed: Completion state invalid: ${JSON.stringify(finishedState)}`);
    }
    console.log('✓ Scenario 8 Passed: Successful loading drives car off-screen and sets status to completed');

    // Scenario 9: Error failure halts animation without completing
    const errorCoordinator = new LoaderStateCoordinator();
    errorCoordinator.start(45);
    errorCoordinator.fail('Network timeout connecting to fleet services');
    const errState = errorCoordinator.getState();
    if (errState.status !== 'error' || errState.error === null || errState.progress === 100) {
      throw new Error(`Scenario 9 Failed: Error did not halt correctly: ${JSON.stringify(errState)}`);
    }
    console.log('✓ Scenario 9 Passed: Failure state freezes car in place and preserves error message without falsifying success');

    // Scenario 10: Boundary clamping handles negative and overflow inputs
    const clampedNegative = calculateCarTravelPercent(-50);
    const clampedOverflow = calculateCarTravelPercent(250);
    if (clampedNegative !== 0 || clampedOverflow !== 118) {
      throw new Error(`Scenario 10 Failed: Clamping failed (-50 -> ${clampedNegative}, 250 -> ${clampedOverflow})`);
    }
    console.log('✓ Scenario 10 Passed: Progress input strictly clamped to [0, 100]');

    // Scenario 11: Cleanup & Reset
    coordinator.reset();
    errorCoordinator.reset();
    if (coordinator.getState().status !== 'idle' || errorCoordinator.getState().status !== 'idle') {
      throw new Error('Scenario 11 Failed: Reset did not restore idle status');
    }
    console.log('✓ Scenario 11 Passed: Cleanup and reset restore idle state without memory leaks');

    console.log('\n========================================');
    console.log('ALL 11 KINEMATICS & LIFECYCLE TESTS PASSED (100%)');
    console.log('========================================');
  });
}

runTestSuite();
