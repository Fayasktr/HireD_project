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
  CompanyEntity,
  CompanyProps,
  CompanyDirectoryMetrics,
  CompanyDirectoryVehicle,
  CompanyDirectoryItemDto,
  CreateCompanyRepoInput,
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
      if (options.isActive !== undefined) {
        where.isActive = options.isActive;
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
      const record = await this.prisma.company.create({
        data: {
          companyName: data.companyName.trim(),
          contactPerson: data.contactPerson.trim(),
          address: data.address.trim(),
          notes: data.notes ? data.notes.trim() : null,
          driverSplitPercent: data.driverSplitPercent,
          companySplitPercent: data.companySplitPercent,
          isActive: data.isActive,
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
        include: companyWithUserInclude,
      });
      return this.toDomain(record);
    } catch (error) {
      this.throwContactDuplicateError(error);
      this.handleError(error, data.contactEmail);
    }
  }

  public async update(
    id: string,
    item: Partial<CompanyProps> | Partial<CompanyEntity>
  ): Promise<CompanyEntity> {
    try {
      const userUpdate: Prisma.UserUpdateWithoutCompanyInput = {};
      if (item.contactEmail !== undefined) {
        userUpdate.email = item.contactEmail.toLowerCase().trim();
      }
      if (item.contactPhone !== undefined) {
        userUpdate.phone = item.contactPhone.trim();
      }
      if (item.contactPerson !== undefined) {
        userUpdate.fullName = item.contactPerson.trim();
      }

      const record = await this.prisma.company.update({
        where: { id },
        data: {
          companyName: item.companyName !== undefined ? item.companyName.trim() : undefined,
          contactPerson: item.contactPerson !== undefined ? item.contactPerson.trim() : undefined,
          address: item.address !== undefined ? item.address.trim() : undefined,
          notes: item.notes !== undefined ? (item.notes ? item.notes.trim() : null) : undefined,
          driverSplitPercent: item.driverSplitPercent !== undefined ? item.driverSplitPercent : undefined,
          companySplitPercent: item.companySplitPercent !== undefined ? item.companySplitPercent : undefined,
          isActive: item.isActive !== undefined ? item.isActive : undefined,
          ...(Object.keys(userUpdate).length > 0 ? { user: { update: userUpdate } } : {}),
        },
        include: companyWithUserInclude,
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

  public async updateStatus(id: string, isActive: boolean): Promise<CompanyEntity> {
    try {
      const record = await this.prisma.company.update({
        where: { id },
        data: { isActive },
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
