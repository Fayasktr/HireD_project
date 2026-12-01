/**
 * ==============================================================================
 * Companies Repository: Abstract Contracts & Prisma Implementation
 * File: companies.repository.ts
 * Maps Company profile + User credentials while preserving flat contact DTOs.
 * ==============================================================================
 */

import { PrismaClient, Prisma, UserStatus } from '@prisma/client';
import { BasePrismaRepository } from '../../../shared/database/base.repository.js';
import { DuplicateError } from '../../../shared/errors/app.error.js';
import {
  applyCreditAdjustment,
  buildCompanyCreditSummary,
  recordCompanyCreditLedger,
  CompanyCreditSummary,
} from '@shared/credit/revolving-credit.helper.js';
import {
  CompanyEntity,
  CompanyProps,
  CompanyDirectoryMetrics,
  CompanyDirectoryVehicle,
  CompanyDirectoryItemDto,
  CompanyStatusSummary,
  UpdateCompanyDetailsDto,
  CompanyCreditAdjustmentDto,
  CompanyCreditLedgerEntryDto,
  CreateCompanyRepoInput,
  FindCreditHistoryOptions,
  FindCompaniesQueryOptions,
  ICompaniesRepository,
} from '../types/companies.types.js';

const companyWithUserInclude = {
  user: {
    select: {
      email: true,
      phone: true,
      passwordHash: true,
      fullName: true,
    },
  },
  creditLimit: true,
  regions: {
    include: {
      region: {
        select: { id: true, name: true, code: true },
      },
    },
    orderBy: { assignedAt: 'asc' },
  },
  priceCharts: {
    where: { isActive: true },
    orderBy: [{ effectiveFrom: 'desc' }, { createdAt: 'desc' }],
    take: 1,
    include: {
      bands: { orderBy: { minDistanceKm: 'asc' } },
    },
  },
} satisfies Prisma.CompanyInclude;

type CompanyWithUser = Prisma.CompanyGetPayload<{ include: typeof companyWithUserInclude }>;

export class PrismaCompaniesRepository
  extends BasePrismaRepository<CompanyEntity, string>
  implements ICompaniesRepository
{
  constructor(prisma: PrismaClient) {
    super(prisma, 'Company');
  }

  protected toDomain(raw: CompanyWithUser): CompanyEntity {
    return new CompanyEntity({
      id: raw.id,
      companyName: raw.companyName,
      contactPerson: raw.contactPerson,
      contactEmail: raw.user.email,
      contactPhone: raw.user.phone ?? '',
      address: raw.address,
      notes: raw.notes,
      passwordHash: raw.user.passwordHash,
      driverSplitPercent: Number(raw.driverSplitPercent),
      companySplitPercent: Number(raw.companySplitPercent),
      isActive: raw.isActive,
      isSuspended: raw.isSuspended,
      mustChangePassword: raw.mustChangePassword,
      credit: buildCompanyCreditSummary(raw.creditLimit),
      regions: (raw.regions ?? []).map((cr) => ({
        id: cr.region.id,
        name: cr.region.name,
        code: cr.region.code,
      })),
      priceChart: raw.priceCharts?.[0]
        ? {
            id: raw.priceCharts[0].id,
            name: raw.priceCharts[0].name,
            effectiveFrom: raw.priceCharts[0].effectiveFrom,
            bands: raw.priceCharts[0].bands.map((b) => ({
              id: b.id,
              minDistanceKm: Number(b.minDistanceKm),
              maxDistanceKm: b.maxDistanceKm != null ? Number(b.maxDistanceKm) : null,
              ratePerKm: Number(b.ratePerKm),
              baseFare: Number(b.baseFare),
            })),
          }
        : null,
      createdAt: raw.createdAt,
      updatedAt: raw.updatedAt,
    });
  }

  public async findById(id: string): Promise<CompanyEntity | null> {
    try {
      const record = await this.prisma.company.findUnique({
        where: { id },
        include: companyWithUserInclude,
      });
      return record ? this.toDomain(record) : null;
    } catch (error) {
      this.handleError(error, id);
    }
  }

  public async findByEmail(email: string): Promise<CompanyEntity | null> {
    try {
      const record = await this.prisma.company.findFirst({
        where: { user: { email: email.toLowerCase().trim() } },
        include: companyWithUserInclude,
      });
      return record ? this.toDomain(record) : null;
    } catch (error) {
      this.handleError(error, email);
    }
  }

  public async findByPhone(phone: string): Promise<CompanyEntity | null> {
    try {
      const record = await this.prisma.company.findFirst({
        where: { user: { phone: phone.trim() } },
        include: companyWithUserInclude,
      });
      return record ? this.toDomain(record) : null;
    } catch (error) {
      this.handleError(error, phone);
    }
  }

  public async findByName(companyName: string): Promise<CompanyEntity | null> {
    try {
      const record = await this.prisma.company.findFirst({
        where: { companyName: { equals: companyName.trim(), mode: 'insensitive' } },
        include: companyWithUserInclude,
      });
      return record ? this.toDomain(record) : null;
    } catch (error) {
      this.handleError(error, companyName);
    }
  }

  public async findAll(filter?: Record<string, unknown>): Promise<CompanyEntity[]> {
    try {
      const records = await this.prisma.company.findMany({
        where: filter as Prisma.CompanyWhereInput,
        include: companyWithUserInclude,
        orderBy: { createdAt: 'desc' },
      });
      return records.map((r) => this.toDomain(r));
    } catch (error) {
      this.handleError(error);
    }
  }

  public async findAndCountAll(
    options: FindCompaniesQueryOptions
  ): Promise<{ items: CompanyEntity[]; total: number }> {
    try {
      const where: Prisma.CompanyWhereInput = {};
      if (options.status === 'SUSPENDED') {
        where.isSuspended = true;
      } else if (options.status === 'ACTIVE') {
        where.isActive = true;
        where.isSuspended = false;
      } else if (options.status === 'PENDING') {
        where.isActive = false;
        where.isSuspended = false;
      }
      if (options.isSuspended !== undefined) {
        where.isSuspended = options.isSuspended;
      }
      if (options.isActive !== undefined) {
        where.isActive = options.isActive;
      }
      if (options.regionIds) {
        where.regions = { some: { regionId: { in: options.regionIds } } };
      } else if (options.regionId) {
        where.regions = { some: { regionId: options.regionId } };
      }
      if (options.search && options.search.trim().length > 0) {
        const term = options.search.trim();
        where.OR = [
          { companyName: { contains: term, mode: 'insensitive' } },
          { contactPerson: { contains: term, mode: 'insensitive' } },
          { user: { email: { contains: term, mode: 'insensitive' } } },
          { user: { phone: { contains: term, mode: 'insensitive' } } },
        ];
      }

      const [records, total] = await this.prisma.$transaction([
        this.prisma.company.findMany({
          where,
          skip: options.skip,
          take: options.take,
          orderBy: { createdAt: 'desc' },
          include: companyWithUserInclude,
        }),
        this.prisma.company.count({ where }),
      ]);

      return {
        items: records.map((r) => this.toDomain(r)),
        total,
      };
    } catch (error) {
      this.handleError(error);
    }
  }

  public async countStatusSummary(regionIds?: string[]): Promise<CompanyStatusSummary> {
    try {
      const baseWhere: Prisma.CompanyWhereInput = regionIds
        ? { regions: { some: { regionId: { in: regionIds } } } }
        : {};

      const [
        totalCompanies,
        activeCompanies,
        invitedCompanies,
        inactiveCompanies,
        suspendedCompanies,
      ] = await this.prisma.$transaction([
        this.prisma.company.count({ where: baseWhere }),
        this.prisma.company.count({ where: { ...baseWhere, isActive: true, isSuspended: false } }),
        this.prisma.company.count({
          where: { ...baseWhere, isActive: false, isSuspended: false, mustChangePassword: true },
        }),
        this.prisma.company.count({
          where: { ...baseWhere, isActive: false, isSuspended: false, mustChangePassword: false },
        }),
        this.prisma.company.count({ where: { ...baseWhere, isSuspended: true } }),
      ]);

      return {
        totalCompanies,
        activeCompanies,
        inactiveCompanies,
        invitedCompanies,
        pendingCompanies: invitedCompanies + inactiveCompanies,
        suspendedCompanies,
      };
    } catch (error) {
      this.handleError(error);
    }
  }

  public async findDetailsById(id: string): Promise<CompanyDirectoryItemDto | null> {
    const company = await this.findById(id);
    if (!company) return null;
    const items = [company];
    const metricsByCompanyId: Record<string, CompanyDirectoryMetrics> = Object.fromEntries(
      items.map((company) => [company.id, {
        totalOrders: 0,
        completedOrders: 0,
        rejectedOrders: 0,
        cancelledOrders: 0,
        totalTripAmount: 0,
        averageTripAmount: null,
      }])
    );
    const vehiclesByCompanyId: Record<string, CompanyDirectoryVehicle[]> = Object.fromEntries(
      items.map((company) => [company.id, []])
    );

    try {
      const companyIds = items.map((company) => company.id);
      const [groupedOrders, tripAmounts, vehicles] = await Promise.all([
        this.prisma.order.groupBy({
          by: ['companyId', 'status'],
          where: { companyId: { in: companyIds } },
          _count: { _all: true },
        }),
        this.prisma.$queryRaw<Array<{
          companyId: string;
          totalTripAmount: Prisma.Decimal;
          amountBearingTripCount: bigint;
        }>>`
          SELECT
            o.company_id AS "companyId",
            COALESCE(SUM(tc.trip_amount), 0)::numeric AS "totalTripAmount",
            COUNT(tc.trip_amount)::bigint AS "amountBearingTripCount"
          FROM trips t
          INNER JOIN orders o ON o.id = t.order_id
          INNER JOIN trip_commercials tc ON tc.trip_id = t.id
          WHERE o.company_id IN (${Prisma.join(companyIds.map((id) => Prisma.sql`${id}::uuid`))})
          GROUP BY o.company_id
        `,
        this.prisma.companyVehicle.findMany({
          where: { companyId: { in: companyIds }, deletedAt: null },
          select: { companyId: true, makeAndModel: true, registrationNumber: true },
          orderBy: { createdAt: 'asc' },
        }),
      ]);

      for (const group of groupedOrders) {
        if (!group.companyId) continue;
        const counts = metricsByCompanyId[group.companyId];
        if (!counts) continue;

        const count = group._count._all;
        counts.totalOrders += count;
        if (group.status === 'COMPLETED') counts.completedOrders += count;
        if (group.status === 'REJECTED') counts.rejectedOrders += count;
        if (group.status === 'CANCELLED') counts.cancelledOrders += count;
      }

      for (const summary of tripAmounts) {
        const counts = metricsByCompanyId[summary.companyId];
        const amountCount = Number(summary.amountBearingTripCount);
        if (!counts) continue;
        counts.totalTripAmount = Math.round(Number(summary.totalTripAmount) * 100) / 100;
        counts.averageTripAmount = amountCount > 0
          ? Math.round((counts.totalTripAmount / amountCount) * 100) / 100
          : null;
      }

      for (const vehicle of vehicles) {
        vehiclesByCompanyId[vehicle.companyId]?.push({
          name: vehicle.makeAndModel,
          number: vehicle.registrationNumber,
        });
      }
    } catch (error) {
      this.handleError(error);
    }

    const profile = company.toJSON();
    return {
      ...profile,
      ...metricsByCompanyId[id],
      billingAddress: profile.address,
      contactName: profile.contactPerson,
      contactNumber: profile.contactPhone,
      payoutSplit: {
        driverPercent: profile.driverSplitPercent,
        companyPercent: profile.companySplitPercent,
      },
      vehicles: vehiclesByCompanyId[id],
    };
  }

  public async existsByEmail(email: string): Promise<boolean> {
    try {
      const count = await this.prisma.user.count({
        where: {
          email: email.toLowerCase().trim(),
          company: { isNot: null },
        },
      });
      return count > 0;
    } catch (error) {
      this.handleError(error, email);
    }
  }

  public async create(data: CreateCompanyRepoInput): Promise<CompanyEntity> {
    try {
      const limit = new Prisma.Decimal(data.creditLimit ?? 0);
      const zero = new Prisma.Decimal(0);
      const record = await this.prisma.$transaction(async (tx) => {
        const created = await tx.company.create({
          data: {
            companyName: data.companyName.trim(),
            contactPerson: data.contactPerson.trim(),
            address: data.address.trim(),
            notes: data.notes ? data.notes.trim() : null,
            driverSplitPercent: data.driverSplitPercent,
            companySplitPercent: data.companySplitPercent,
            isActive: data.isActive,
            isSuspended: data.isSuspended ?? false,
            user: {
              create: {
                email: data.contactEmail.toLowerCase().trim(),
                phone: data.contactPhone.trim(),
                passwordHash: data.passwordHash,
                fullName: data.contactPerson.trim(),
                status: UserStatus.PENDING_VERIFICATION,
              },
            },
          },
        });

        await tx.companyCreditLimit.create({
          data: {
            companyId: created.id,
            creditLimit: limit,
            usedCredit: zero,
            reservedCredit: zero,
            updatedById: data.createdByAdminId ?? null,
          },
        });

        const empty = { creditLimit: zero, usedCredit: zero, reservedCredit: zero };
        if (data.regionIds && data.regionIds.length > 0) {
          await tx.companyRegion.createMany({
            data: data.regionIds.map((regionId) => ({ companyId: created.id, regionId })),
            skipDuplicates: true,
          });
        }

        if (data.clientPriceChart) {
          await tx.clientPriceChart.create({
            data: {
              companyId: created.id,
              name: data.clientPriceChart.name.trim(),
              isDefault: false,
              isActive: true,
              effectiveFrom: data.clientPriceChart.effectiveFrom
                ? new Date(data.clientPriceChart.effectiveFrom)
                : new Date(),
              bands: {
                create: data.clientPriceChart.bands.map((b) => ({
                  minDistanceKm: new Prisma.Decimal(b.minDistanceKm),
                  maxDistanceKm: b.maxDistanceKm != null ? new Prisma.Decimal(b.maxDistanceKm) : null,
                  ratePerKm: new Prisma.Decimal(b.ratePerKm),
                  baseFare: new Prisma.Decimal(b.baseFare ?? 0),
                })),
              },
            },
          });
        }

        await recordCompanyCreditLedger(tx, {
          companyId: created.id,
          type: 'INITIAL_LIMIT',
          amount: limit,
          before: empty,
          after: { ...empty, creditLimit: limit },
          reason: 'Credit limit set at company creation',
          actorAdminId: data.createdByAdminId,
        });

        return tx.company.findUniqueOrThrow({
          where: { id: created.id },
          include: companyWithUserInclude,
        });
      });
      return this.toDomain(record);
    } catch (error) {
      this.throwContactDuplicateError(error);
      this.handleError(error, data.contactEmail);
    }
  }

  public async applyCreditAdjustment(
    companyId: string,
    dto: CompanyCreditAdjustmentDto,
    actorAdminId?: string
  ): Promise<CompanyCreditSummary> {
    try {
      return await this.prisma.$transaction((tx) =>
        applyCreditAdjustment(tx, {
          companyId,
          type: dto.type,
          amount: dto.amount,
          reason: dto.reason,
          referenceId: dto.referenceId,
          actorAdminId,
        })
      );
    } catch (error) {
      this.handleError(error, companyId);
    }
  }

  public async findCreditHistory(
    companyId: string,
    options: FindCreditHistoryOptions
  ): Promise<{ items: CompanyCreditLedgerEntryDto[]; total: number }> {
    try {
      const where: Prisma.CompanyCreditLedgerWhereInput = {
        companyId,
        ...(options.type ? { type: options.type } : {}),
      };
      const [rows, total] = await this.prisma.$transaction([
        this.prisma.companyCreditLedger.findMany({
          where,
          skip: options.skip,
          take: options.take,
          orderBy: { createdAt: 'desc' },
        }),
        this.prisma.companyCreditLedger.count({ where }),
      ]);
      return {
        items: rows.map((row) => ({
          id: row.id,
          companyId: row.companyId,
          type: row.type,
          amount: row.amount.toNumber(),
          previousLimit: row.previousLimit.toNumber(),
          newLimit: row.newLimit.toNumber(),
          previousUsed: row.previousUsed.toNumber(),
          newUsed: row.newUsed.toNumber(),
          previousReserved: row.previousReserved.toNumber(),
          newReserved: row.newReserved.toNumber(),
          referenceId: row.referenceId,
          reason: row.reason,
          createdById: row.createdById,
          createdAt: row.createdAt,
        })),
        total,
      };
    } catch (error) {
      this.handleError(error, companyId);
    }
  }

  public async findActiveRegionIds(regionIds: string[]): Promise<string[]> {
    if (regionIds.length === 0) return [];
    const rows = await this.prisma.region.findMany({
      where: { id: { in: regionIds }, isActive: true },
      select: { id: true },
    });
    return rows.map((row) => row.id);
  }

  public async update(
    id: string,
    item: Partial<CompanyProps> | Partial<CompanyEntity> | UpdateCompanyDetailsDto
  ): Promise<CompanyEntity> {
    try {
      const userUpdate: Prisma.UserUpdateWithoutCompanyInput = {};
      const propsItem = item as Partial<CompanyProps>;
      if (propsItem.contactEmail !== undefined) {
        userUpdate.email = propsItem.contactEmail.toLowerCase().trim();
      }
      if (propsItem.contactPhone !== undefined) {
        userUpdate.phone = propsItem.contactPhone.trim();
      }
      if (propsItem.contactPerson !== undefined) {
        userUpdate.fullName = propsItem.contactPerson.trim();
      }

      const regionIds = (item as UpdateCompanyDetailsDto).regionIds;
      const record = await this.prisma.$transaction(async (tx) => {
        if (regionIds !== undefined) {
          await tx.companyRegion.deleteMany({ where: { companyId: id } });
          if (regionIds.length > 0) {
            await tx.companyRegion.createMany({
              data: regionIds.map((regionId) => ({ companyId: id, regionId })),
              skipDuplicates: true,
            });
          }
        }

        return tx.company.update({
          where: { id },
          data: {
            companyName: propsItem.companyName !== undefined ? propsItem.companyName.trim() : undefined,
            contactPerson: propsItem.contactPerson !== undefined ? propsItem.contactPerson.trim() : undefined,
            address: propsItem.address !== undefined ? propsItem.address.trim() : undefined,
            notes: propsItem.notes !== undefined ? (propsItem.notes ? propsItem.notes.trim() : null) : undefined,
            driverSplitPercent: propsItem.driverSplitPercent !== undefined ? propsItem.driverSplitPercent : undefined,
            companySplitPercent: propsItem.companySplitPercent !== undefined ? propsItem.companySplitPercent : undefined,
            isActive: propsItem.isActive !== undefined ? propsItem.isActive : undefined,
            isSuspended: propsItem.isSuspended !== undefined ? propsItem.isSuspended : undefined,
            ...(Object.keys(userUpdate).length > 0 ? { user: { update: userUpdate } } : {}),
          },
          include: companyWithUserInclude,
        });
      });
      return this.toDomain(record);
    } catch (error) {
      this.throwContactDuplicateError(error);
      this.handleError(error, id);
    }
  }

  private throwContactDuplicateError(error: unknown): void {
    if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== 'P2002') {
      return;
    }

    const target = String(error.meta?.target);
    if (target.includes('phone')) {
      throw new DuplicateError(
        'Company',
        'contactPhone',
        'unique constraint violated',
        'A company with this phone number already exists.'
      );
    }

    if (target.includes('email')) {
      throw new DuplicateError(
        'Company',
        'contactEmail',
        'unique constraint violated',
        'A company with this email address already exists.'
      );
    }
  }

  public async updateStatus(id: string, isActive: boolean, isSuspended?: boolean): Promise<CompanyEntity> {
    try {
      const record = await this.prisma.company.update({
        where: { id },
        data: {
          isActive,
          isSuspended: isSuspended ?? !isActive,
        },
        include: companyWithUserInclude,
      });
      return this.toDomain(record);
    } catch (error) {
      this.handleError(error, id);
    }
  }

  public async updateSplits(
    id: string,
    driverSplitPercent: number,
    companySplitPercent: number
  ): Promise<CompanyEntity> {
    try {
      const record = await this.prisma.company.update({
        where: { id },
        data: {
          driverSplitPercent,
          companySplitPercent,
        },
        include: companyWithUserInclude,
      });
      return this.toDomain(record);
    } catch (error) {
      this.handleError(error, id);
    }
  }

  public async delete(id: string): Promise<boolean> {
    try {
      // Cascades: Company.userId → User; deleting company leaves orphaned user
      // unless we delete via user. Prefer delete user which cascades to company.
      const company = await this.prisma.company.findUnique({
        where: { id },
        select: { userId: true },
      });
      if (!company) return false;
      await this.prisma.user.delete({ where: { id: company.userId } });
      return true;
    } catch (error) {
      try {
        this.handleError(error, id);
      } catch {
        return false;
      }
    }
  }

  public async exists(id: string): Promise<boolean> {
    try {
      const count = await this.prisma.company.count({ where: { id } });
      return count > 0;
    } catch (error) {
      this.handleError(error, id);
    }
  }
}
