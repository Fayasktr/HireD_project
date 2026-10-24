/**
 * ==============================================================================
 * Prisma Admin Statements Repository Implementation (EPIC-16: ADM-035 to ADM-039)
 * File: src/modules/admin-statements/repositories/admin-statements.repository.ts
 * Implements IAdminStatementsRepository using Prisma ORM with relational transactions
 * ==============================================================================
 */

import { PrismaClient, Prisma } from '@prisma/client';
import {
  IAdminStatementsRepository,
  StatementEntity,
  StatementLineItemEntity,
  StatementDetailWithRelations,
  EligibleTripEntity,
  CompanyBillingInfoEntity,
  CreateStatementDraftInput,
  UpdateStatementStatusInput,
  SettleBankPaymentInput,
  ListStatementsQueryDto,
} from '../types/admin-statements.types.js';

export class PrismaAdminStatementsRepository implements IAdminStatementsRepository {
  constructor(private readonly prisma: PrismaClient) {}

  public async findByCompanyAndMonth(companyId: string, month: string): Promise<StatementEntity | null> {
    const record = await this.prisma.statement.findUnique({
      where: {
        companyId_month: {
          companyId,
          month,
        },
      },
    });

    if (!record) return null;
    return this.mapToStatementEntity(record);
  }

  public async findById(id: string): Promise<StatementDetailWithRelations | null> {
    const record = await this.prisma.statement.findUnique({
      where: { id },
      include: {
        company: true,
        creatorAdmin: true,
        verifierAdmin: true,
        settledByAdmin: true,
        lineItems: {
          orderBy: { completedAt: 'asc' },
        },
      },
    });

    if (!record) return null;
    return this.mapToDetailWithRelations(record);
  }

  public async findByUtrNumber(utrNumber: string): Promise<StatementEntity | null> {
    const record = await this.prisma.statement.findFirst({
      where: {
        utrNumber: {
          equals: utrNumber,
          mode: 'insensitive',
        },
      },
    });

    if (!record) return null;
    return this.mapToStatementEntity(record);
  }

  public async findCompanyById(companyId: string): Promise<CompanyBillingInfoEntity | null> {
    const company = await this.prisma.company.findUnique({
      where: { id: companyId },
    });

    if (!company) return null;

    return {
      id: company.id,
      companyName: company.companyName,
      contactPerson: company.contactPerson,
      contactEmail: company.contactEmail,
      contactPhone: company.contactPhone,
      driverSplitPercent: company.driverSplitPercent ? company.driverSplitPercent.toString() : '80.00',
      companySplitPercent: company.companySplitPercent ? company.companySplitPercent.toString() : '20.00',
    };
  }

  public async findEligibleTripsForBilling(
    companyId: string,
    companyName: string,
    startDate: Date,
    endDate: Date
  ): Promise<EligibleTripEntity[]> {
    const trips = await this.prisma.trip.findMany({
      where: {
        status: 'CLOSED',
        OR: [
          { order: { companyId } },
          { company: companyName },
        ],
        completedAt: {
          gte: startDate,
          lte: endDate,
        },
        statementLineItems: {
          none: {},
        },
      },
      include: {
        driver: true,
        order: {
          include: {
            company: true,
          },
        },
      },
      orderBy: {
        completedAt: 'asc',
      },
    });

    return trips.map((trip) => {
      const driver = trip.driver;
      const order = trip.order;
      const company = order?.company;

      const driverSplitPercent =
        trip.driverSplitPercent?.toString() ||
        company?.driverSplitPercent?.toString() ||
        '80.00';

      const companySplitPercent =
        trip.companySplitPercent?.toString() ||
        company?.companySplitPercent?.toString() ||
        '20.00';

      let tripAmount = '0.00';
      if (trip.tripAmount) {
        tripAmount = Number(trip.tripAmount).toFixed(2);
      } else if (trip.walletCreditAmount && trip.companyShareAmount) {
        tripAmount = (Number(trip.walletCreditAmount) + Number(trip.companyShareAmount)).toFixed(2);
      } else if (trip.walletCreditAmount) {
        const splitRatio = Number(driverSplitPercent) / 100;
        const computed = splitRatio > 0 ? Number(trip.walletCreditAmount) / splitRatio : Number(trip.walletCreditAmount);
        tripAmount = computed.toFixed(2);
      }

      return {
        id: trip.id,
        code: trip.code,
        driverId: driver?.id || trip.driverId || '',
        driverName: driver?.fullName || 'Unknown Driver',
        driverCode: driver?.driverCode || 'DRV-UNKNOWN',
        tripAmount,
        driverSplitPercent,
        companySplitPercent,
        companyShareAmount: trip.companyShareAmount?.toString() || '0.00',
        walletCreditAmount: trip.walletCreditAmount?.toString() || '0.00',
        completedAt: trip.completedAt || new Date(),
      };
    });
  }

  public async createDraftWithLineItems(
    input: CreateStatementDraftInput
  ): Promise<StatementDetailWithRelations> {
    const created = await this.prisma.$transaction(async (tx) => {
      return tx.statement.create({
        data: {
          statementNumber: input.statementNumber,
          companyId: input.companyId,
          month: input.month,
          status: 'DRAFT',
          totalTripAmount: input.totalTripAmount,
          totalDriverShare: input.totalDriverShare,
          totalCompanyShare: input.totalCompanyShare,
          tripsCount: input.tripsCount,
          creatorAdminId: input.creatorAdminId,
          notes: input.notes,
          lineItems: {
            create: input.lineItems.map((item) => ({
              tripId: item.tripId,
              tripCode: item.tripCode,
              driverId: item.driverId,
              driverName: item.driverName,
              driverCode: item.driverCode,
              tripAmount: item.tripAmount,
              driverSplitPercent: item.driverSplitPercent,
              companySplitPercent: item.companySplitPercent,
              driverShare: item.driverShare,
              companyShare: item.companyShare,
              completedAt: item.completedAt,
            })),
          },
        },
        include: {
          company: true,
          creatorAdmin: true,
          verifierAdmin: true,
          settledByAdmin: true,
          lineItems: {
            orderBy: { completedAt: 'asc' },
          },
        },
      });
    });

    return this.mapToDetailWithRelations(created);
  }

  public async updateStatus(
    id: string,
    input: UpdateStatementStatusInput
  ): Promise<StatementDetailWithRelations> {
    const data: Prisma.StatementUpdateInput = {
      status: input.status,
    };

    if (input.firstVerifiedAt !== undefined) {
      data.firstVerifiedAt = input.firstVerifiedAt;
    }

    if (input.verifierAdminId !== undefined) {
      if (input.verifierAdminId === null) {
        data.verifierAdmin = { disconnect: true };
      } else {
        data.verifierAdmin = { connect: { id: input.verifierAdminId } };
      }
    }

    if (input.secondVerifiedAt !== undefined) {
      data.secondVerifiedAt = input.secondVerifiedAt;
    }

    if (input.publishedAt !== undefined) {
      data.publishedAt = input.publishedAt;
    }

    if (input.notes !== undefined) {
      data.notes = input.notes;
    }

    const updated = await this.prisma.statement.update({
      where: { id },
      data,
      include: {
        company: true,
        creatorAdmin: true,
        verifierAdmin: true,
        settledByAdmin: true,
        lineItems: {
          orderBy: { completedAt: 'asc' },
        },
      },
    });

    return this.mapToDetailWithRelations(updated);
  }

  public async settleBankPayment(
    id: string,
    input: SettleBankPaymentInput
  ): Promise<StatementDetailWithRelations> {
    const updated = await this.prisma.$transaction(async (tx) => {
      return tx.statement.update({
        where: { id },
        data: {
          status: 'PAID',
          utrNumber: input.utrNumber,
          paymentDate: input.paymentDate,
          bankName: input.bankName,
          amountPaid: input.amountPaid,
          settledAt: input.settledAt,
          settledByAdmin: {
            connect: { id: input.settledByAdminId },
          },
          ...(input.notes !== undefined ? { notes: input.notes } : {}),
        },
        include: {
          company: true,
          creatorAdmin: true,
          verifierAdmin: true,
          settledByAdmin: true,
          lineItems: {
            orderBy: { completedAt: 'asc' },
          },
        },
      });
    });

    return this.mapToDetailWithRelations(updated);
  }

  public async list(query: ListStatementsQueryDto): Promise<{
    statements: StatementDetailWithRelations[];
    total: number;
  }> {
    const where: Prisma.StatementWhereInput = {};

    if (query.companyId) {
      where.companyId = query.companyId;
    }

    if (query.month) {
      where.month = query.month;
    }

    if (query.status) {
      where.status = query.status;
    }

    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;

    const [statements, total] = await Promise.all([
      this.prisma.statement.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          company: true,
          creatorAdmin: true,
          verifierAdmin: true,
          settledByAdmin: true,
          lineItems: {
            orderBy: { completedAt: 'asc' },
          },
        },
      }),
      this.prisma.statement.count({ where }),
    ]);

    return {
      statements: statements.map((s) => this.mapToDetailWithRelations(s)),
      total,
    };
  }

  public async findLineItemsByStatementId(
    statementId: string,
    pagination?: { skip?: number; take?: number }
  ): Promise<{ lineItems: StatementLineItemEntity[]; total: number }> {
    const skip = pagination?.skip ?? 0;
    const take = pagination?.take ?? 50;

    const [lineItems, total] = await Promise.all([
      this.prisma.statementLineItem.findMany({
        where: { statementId },
        skip,
        take,
        orderBy: { completedAt: 'asc' },
      }),
      this.prisma.statementLineItem.count({ where: { statementId } }),
    ]);

    return {
      lineItems: lineItems.map((li) => this.mapToLineItemEntity(li)),
      total,
    };
  }

  // ----------------------------------------------------------------------------
  // Private Mapping Helpers
  // ----------------------------------------------------------------------------

  private mapToStatementEntity(s: any): StatementEntity {
    return {
      id: s.id,
      statementNumber: s.statementNumber,
      companyId: s.companyId,
      month: s.month,
      status: s.status,
      totalTripAmount: s.totalTripAmount ? s.totalTripAmount.toString() : '0.00',
      totalDriverShare: s.totalDriverShare ? s.totalDriverShare.toString() : '0.00',
      totalCompanyShare: s.totalCompanyShare ? s.totalCompanyShare.toString() : '0.00',
      tripsCount: s.tripsCount,
      creatorAdminId: s.creatorAdminId,
      firstVerifiedAt: s.firstVerifiedAt,
      verifierAdminId: s.verifierAdminId,
      secondVerifiedAt: s.secondVerifiedAt,
      publishedAt: s.publishedAt,
      utrNumber: s.utrNumber ?? null,
      paymentDate: s.paymentDate ?? null,
      bankName: s.bankName ?? null,
      amountPaid: s.amountPaid ? s.amountPaid.toString() : null,
      settledAt: s.settledAt ?? null,
      settledByAdminId: s.settledByAdminId ?? null,
      notes: s.notes,
      createdAt: s.createdAt,
      updatedAt: s.updatedAt,
    };
  }

  private mapToLineItemEntity(li: any): StatementLineItemEntity {
    return {
      id: li.id,
      statementId: li.statementId,
      tripId: li.tripId,
      tripCode: li.tripCode,
      driverId: li.driverId,
      driverName: li.driverName,
      driverCode: li.driverCode,
      tripAmount: li.tripAmount ? li.tripAmount.toString() : '0.00',
      driverSplitPercent: li.driverSplitPercent ? li.driverSplitPercent.toString() : '80.00',
      companySplitPercent: li.companySplitPercent ? li.companySplitPercent.toString() : '20.00',
      driverShare: li.driverShare ? li.driverShare.toString() : '0.00',
      companyShare: li.companyShare ? li.companyShare.toString() : '0.00',
      completedAt: li.completedAt,
      createdAt: li.createdAt,
    };
  }

  private mapToDetailWithRelations(s: any): StatementDetailWithRelations {
    return {
      ...this.mapToStatementEntity(s),
      company: {
        id: s.company.id,
        companyName: s.company.companyName,
        contactPerson: s.company.contactPerson,
        contactEmail: s.company.contactEmail,
        contactPhone: s.company.contactPhone,
      },
      creatorAdmin: {
        id: s.creatorAdmin.id,
        email: s.creatorAdmin.email,
      },
      verifierAdmin: s.verifierAdmin
        ? {
            id: s.verifierAdmin.id,
            email: s.verifierAdmin.email,
          }
        : null,
      settledByAdmin: s.settledByAdmin
        ? {
            id: s.settledByAdmin.id,
            email: s.settledByAdmin.email,
          }
        : null,
      lineItems: (s.lineItems || []).map((li: any) => this.mapToLineItemEntity(li)),
    };
  }
}
