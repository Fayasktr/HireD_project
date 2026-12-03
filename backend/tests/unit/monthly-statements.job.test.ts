import { afterEach, describe, expect, it, vi } from 'vitest';
import { PrismaClient } from '@prisma/client';
import { generateMonthlyStatements, startMonthlyStatementsJob } from '../../src/jobs/monthly-statements.job';
import { AdminStatementsService } from '../../src/modules/admin-statements/services/admin-statements.service';
import { DuplicateError } from '../../src/shared/errors/app.error';

afterEach(() => { vi.restoreAllMocks(); vi.useRealTimers(); });
describe('Monthly statements generation', () => {
  it('uses the completed calendar month across a year boundary and continues after duplicates and failures', async () => {
    const generate = vi.spyOn(AdminStatementsService.prototype, 'generateStatementDraft')
      .mockRejectedValueOnce(new DuplicateError('Statement', 'month', '2025-12'))
      .mockRejectedValueOnce(new Error('temporary database failure'))
      .mockResolvedValueOnce({} as never);
    const findMany = vi.fn().mockResolvedValue([{ id: 'one' }, { id: 'two' }, { id: 'three' }]);
    const db = { company: { findMany } } as unknown as PrismaClient;
    await generateMonthlyStatements(db, new Date('2026-01-01T00:00:00Z'));
    expect(findMany).toHaveBeenCalledWith({
      where: { statements: { none: { month: '2025-12' } } },
      select: { id: true },
    });
    expect(generate).toHaveBeenCalledTimes(3);
    expect(generate).toHaveBeenLastCalledWith(null, { companyId: 'three', month: '2025-12' });
  });
  it('starts immediately, prevents overlap, and clears the hourly timer on shutdown', async () => {
    vi.useFakeTimers();
    let finish!: (value: never[]) => void;
    const findMany = vi.fn().mockImplementation(() => new Promise<never[]>(resolve => { finish = resolve; }));
    const stop = startMonthlyStatementsJob({ company: { findMany } } as unknown as PrismaClient);
    expect(findMany).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(60 * 60 * 1000);
    expect(findMany).toHaveBeenCalledTimes(1);
    finish([]);
    await vi.advanceTimersByTimeAsync(1);
    stop();
    expect(vi.getTimerCount()).toBe(0);
  });
});
