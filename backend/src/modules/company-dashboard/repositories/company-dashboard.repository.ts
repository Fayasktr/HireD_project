import { OrderStatus, PrismaClient, TripStatus } from '@prisma/client';
import { prisma as defaultPrisma } from '../../../shared/database/prisma.js';
import { CompanyBadgeCounts } from '../types/company-dashboard.types.js';

export interface ICompanyDashboardRepository {
  getBadgeCounts(companyId: string): Promise<CompanyBadgeCounts>;
}

export class PrismaCompanyDashboardRepository implements ICompanyDashboardRepository {
  constructor(private readonly prisma: PrismaClient = defaultPrisma) {}

  async getBadgeCounts(companyId: string): Promise<CompanyBadgeCounts> {
    const [fleetCount, pendingRequestsCount, activeTripsCount, totalRequestsCount] = await Promise.all([
      this.prisma.companyVehicle.count({ where: { companyId, deletedAt: null } }),
      this.prisma.order.count({ where: { companyId, status: OrderStatus.RECEIVED } }),
      this.prisma.trip.count({
        where: {
          status: { in: [TripStatus.ASSIGNED, TripStatus.ONGOING] },
          order: { companyId },
        },
      }),
      this.prisma.order.count({ where: { companyId, status: { not: OrderStatus.DRAFT } } }),
    ]);

    return { fleetCount, pendingRequestsCount, activeTripsCount, totalRequestsCount };
  }
}
