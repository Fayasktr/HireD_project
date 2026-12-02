import { afterEach, describe, expect, it, vi } from 'vitest';
import { startApprovalEscalationJob } from '../../src/jobs/approval-escalation.job';

describe('startApprovalEscalationJob', () => {
  afterEach(() => vi.useRealTimers());

  it('runs both sweeps immediately, skips overlapping runs and stops on cleanup', async () => {
    vi.useFakeTimers();
    let finishDriverReview!: () => void;
    const driverReview = new Promise<void>((resolve) => { finishDriverReview = resolve; });
    const runApprovalSweep = vi.fn().mockResolvedValue({ checkedCount: 1, escalatedCount: 0 });
    const runDriverReviewSweep = vi.fn().mockReturnValueOnce(driverReview).mockResolvedValue(undefined);
    const stop = startApprovalEscalationJob(runApprovalSweep, runDriverReviewSweep);

    expect(runApprovalSweep).toHaveBeenCalledTimes(1);
    expect(runDriverReviewSweep).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(5 * 60_000);
    expect(runApprovalSweep).toHaveBeenCalledTimes(1);
    expect(runDriverReviewSweep).toHaveBeenCalledTimes(1);

    finishDriverReview();
    await vi.advanceTimersByTimeAsync(5 * 60_000);
    expect(runApprovalSweep).toHaveBeenCalledTimes(2);
    expect(runDriverReviewSweep).toHaveBeenCalledTimes(2);

    stop();
    await vi.advanceTimersByTimeAsync(5 * 60_000);
    expect(runApprovalSweep).toHaveBeenCalledTimes(2);
    expect(runDriverReviewSweep).toHaveBeenCalledTimes(2);
  });
});
