import type { PrismaClient } from '@prisma/client';
import { prisma as defaultPrisma } from '@shared/database/prisma';

export type ScopedTarget = 'trip' | 'order' | 'driver' | 'company';

export interface IScopeLookupRepository {
  hasCompanyRegionAccess(companyId: string, regionIds: string[]): Promise<boolean>;
  hasTargetRegionAccess(target: ScopedTarget, id: string, regionIds: string[]): Promise<boolean>;
}

export class PrismaScopeLookupRepository implements IScopeLookupRepository {
  constructor(private readonly db: PrismaClient = defaultPrisma) {}

  async hasCompanyRegionAccess(companyId: string, regionIds: string[]): Promise<boolean> {
    if (regionIds.length === 0) return false;
    const match = await this.db.companyRegion.findFirst({
      where: { companyId, regionId: { in: regionIds } },
      select: { companyId: true },
    });
    return Boolean(match);
  }

  async hasTargetRegionAccess(target: ScopedTarget, id: string, regionIds: string[]): Promise<boolean> {
    const inScope = { in: regionIds };
    const select = { id: true };
    const accessible =
      target === 'trip'
        ? await this.db.trip.findFirst({
            where: {
              id,
              pickupRegionId: inScope,
              AND: [
                { OR: [{ orderId: null }, { order: { pickupRegionId: inScope } }] },
                { OR: [{ recoveryOrderId: null }, { recoveryOrder: { pickupRegionId: inScope } }] },
              ],
            },
            select,
          })
        : target === 'order'
          ? await this.db.order.findFirst({ where: { id, pickupRegionId: inScope }, select })
          : target === 'driver'
            ? await this.db.driver.findFirst({
                where: { id, OR: [{ regionId: inScope }, { assignedRegions: { some: { regionId: inScope } } }] },
                select,
              })
            : await this.db.company.findFirst({ where: { id, regions: { some: { regionId: inScope } } }, select });

    return Boolean(accessible);
  }
}

export const defaultScopeLookupRepository = new PrismaScopeLookupRepository();
