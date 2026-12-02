import { beforeEach, describe, expect, it, vi } from 'vitest';
import { prisma } from '@/shared/database/prisma.js';
import { assertCompanyFinance, canViewCompanyFinance } from '@/shared/middleware/company-finance-access.middleware.js';

vi.mock('@/shared/database/prisma.js', () => ({
  prisma: { companyRegion: { findFirst: vi.fn() } },
}));

describe('Company finance access', () => {
  beforeEach(() => vi.clearAllMocks());

  it('allows HR charts and explicitly granted Operations charts while restricting credit to Finance', async () => {
    await expect(assertCompanyFinance({ role: 'HR' }, 'charts')).resolves.toBeUndefined();
    await expect(assertCompanyFinance({ role: 'HR' }, 'finance')).rejects.toThrow();
    await expect(assertCompanyFinance({ role: 'OPERATIONS_EXECUTIVE' }, 'charts')).rejects.toThrow();
    await expect(assertCompanyFinance({ role: 'OPERATIONS_EXECUTIVE', canViewPrices: true }, 'charts')).resolves.toBeUndefined();
  });

  it('requires a shared region for a targeted company and denies an empty scope', async () => {
    const actor = { role: 'ACCOUNTS', regionIds: ['assigned'] };
    await expect(assertCompanyFinance({ role: 'ACCOUNTS' }, 'finance', 'company')).rejects.toThrow();
    expect(prisma.companyRegion.findFirst).not.toHaveBeenCalled();

    vi.mocked(prisma.companyRegion.findFirst).mockResolvedValueOnce(null);
    await expect(assertCompanyFinance(actor, 'finance', 'company')).rejects.toThrow();
    expect(prisma.companyRegion.findFirst).toHaveBeenCalledWith({
      where: { companyId: 'company', regionId: { in: ['assigned'] } }, select: { companyId: true },
    });
    vi.mocked(prisma.companyRegion.findFirst).mockResolvedValueOnce({} as Awaited<ReturnType<typeof prisma.companyRegion.findFirst>>);
    await expect(assertCompanyFinance(actor, 'finance', 'company')).resolves.toBeUndefined();
  });

  it('only exposes company-directory financial values to authorized staff', () => {
    expect(canViewCompanyFinance({ role: 'ACCOUNTS', regionIds: ['assigned'] }, ['other'])).toBe(false);
    expect(canViewCompanyFinance({ role: 'ACCOUNTS', regionIds: ['assigned'] }, ['other', 'assigned'])).toBe(true);
    expect(canViewCompanyFinance({ role: 'OPERATIONS_EXECUTIVE', canViewPrices: true }, ['assigned'])).toBe(false);
    expect(canViewCompanyFinance({ role: 'SUPER_ADMIN' }, [])).toBe(true);
  });
});
