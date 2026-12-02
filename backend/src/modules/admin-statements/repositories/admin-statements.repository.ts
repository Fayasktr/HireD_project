import type { AdjustStatementDto } from '../validations/admin-statements.validation';
import { applyStatementAdjustment } from './statement-adjustments.repository';
import { rethrowLedgerConflict } from '../../financial-ledger/repositories/ledger-conflict';
import { postStatementCharge, postStatementPayment, statementInvoiceTotal } from '../../financial-ledger/repositories/statement-posting';
import { restoreUsedCreditOnPayment } from '@shared/credit/revolving-credit.helper';
/**
 * ==============================================================================
 * Prisma Admin Statements Repository Implementation (EPIC-16: ADM-035 to ADM-039)
 * File: src/modules/admin-statements/repositories/admin-statements.repository.ts
 * Implements IAdminStatementsRepository using Prisma ORM with relational transactions
 * ==============================================================================
 */

import { ConflictError, NotFoundError } from '../../../shared/errors/app.error';
import { PrismaClient, Prisma } from '@prisma/client';
import { ADMIN_STATEMENTS_ERRORS } from '../constants/admin-statements.constants';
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
} from '../types/admin-statements.types';

const statementDetailInclude = {
  company: {
    include: {
      user: {
        select: {
          email: true,
          phone: true,
        },
      },
    },
  },
  creatorAdmin: {
    include: {
      user: {
        select: {
          email: true,
        },
      },
    },
  },
  verifierAdmin: {
    include: {
      user: {
        select: {
          email: true,
        },
      },
    },
  },
  settledByAdmin: {
    include: {
      user: {
        select: {
          email: true,
        },
      },
    },
  },
  lineItems: {
    orderBy: { completedAt: 'asc' as const },
  },
} satisfies Prisma.StatementInclude;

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

  public async companyHasRegionAccess(companyId: string, regionIds: string[], requireAll = false): Promise<boolean> {
    if (regionIds.length === 0) return false;
    const match = await this.prisma.companyRegion.findFirst({
      where: {
        companyId,
        regionId: { in: regionIds },
        ...(requireAll ? { company: { regions: { every: { regionId: { in: regionIds } } } } } : {}),
      },
      select: { companyId: true },
    });
    return Boolean(match);
  }

  public async findById(id: string): Promise<StatementDetailWithRelations | null> {
    const record = await this.prisma.statement.findUnique({
      where: { id },
      include: statementDetailInclude,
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
      include: {
        user: {
          select: {
            email: true,
            phone: true,
          },
        },
      },
    });

    if (!company) return null;

    return {
      id: company.id,
      companyName: company.companyName,
      contactPerson: company.contactPerson,
      contactEmail: company.user?.email ?? '',
      contactPhone: company.user?.phone ?? '',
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
        entityType: 'B2B',
        AND: [
          {
            OR: [
              { isBackdated: false },
              { isBackdated: true, backdatedApprovedById: { not: null } },
            ],
          },
          {
            OR: [
              { order: { companyId } },
              { order: { companyId: null }, company: companyName },
            ],
          },
        ],
        execution: {
          completedAt: {
            gte: startDate,
            lte: endDate,
          },
        },
        statementLineItems: {
          none: {},
        },
      },
      include: {
        driver: {
          include: {
            user: {
              select: {
                fullName: true,
              },
            },
          },
        },
        expenses: true,
        commercial: true,
        execution: true,
        odometerVerification: { select: { odometerDistanceKm: true } },
      },
      orderBy: {
        execution: {
          completedAt: 'asc',
        },
      },
    });

    // fetch active client price chart for odometer-based billing fallback
    let clientPriceChartBands: EligibleTripEntity['clientPriceChartBands'];
    let clientPricingMode: EligibleTripEntity['clientPricingMode'];
    if ((this.prisma as any).clientPriceChart?.findFirst) {
      const companyChart = await this.prisma.clientPriceChart.findFirst({
        where: { companyId, isActive: true },
        orderBy: [{ effectiveFrom: 'desc' }, { createdAt: 'desc' }],
        include: { bands: { orderBy: { minDistanceKm: 'asc' } } },
      });
      const activeChart =
        companyChart ??
        (await this.prisma.clientPriceChart.findFirst({
          where: { companyId: null, isDefault: true, isActive: true },
          orderBy: [{ effectiveFrom: 'desc' }, { createdAt: 'desc' }],
          include: { bands: { orderBy: { minDistanceKm: 'asc' } } },
        }));
      if (activeChart?.bands?.length) {
        clientPricingMode = activeChart.pricingMode;
        clientPriceChartBands = activeChart.bands.map((b) => ({
          minDistanceKm: Number(b.minDistanceKm),
          maxDistanceKm: b.maxDistanceKm != null ? Number(b.maxDistanceKm) : null,
          ratePerKm: Number(b.ratePerKm),
          baseFare: Number(b.baseFare),
        }));
      }
    }

    return trips.map((trip) => {
      const driver = trip.driver;
      const commercial = trip.commercial;

      return {
        id: trip.id,
        code: trip.code,
        driverId: driver?.id || trip.driverId || '',
        driverName: driver?.user?.fullName || 'Unknown Driver',
        driverCode: driver?.driverCode || 'DRV-UNKNOWN',
        tripAmount: commercial?.tripAmount != null ? commercial.tripAmount.toString() : null,
        driverSplitPercent:
          commercial?.driverSplitPercent != null ? commercial.driverSplitPercent.toString() : null,
        companySplitPercent:
          commercial?.companySplitPercent != null ? commercial.companySplitPercent.toString() : null,
        companyShareAmount:
          commercial?.companyShareAmount != null ? commercial.companyShareAmount.toString() : null,
        walletCreditAmount:
          commercial?.walletCreditAmount != null ? commercial.walletCreditAmount.toString() : null,
        odometerDistanceKm:
          trip.odometerVerification?.odometerDistanceKm != null
            ? trip.odometerVerification.odometerDistanceKm.toString()
            : null,
        clientPricingMode,
        clientPriceChartBands,
        expenses: trip.expenses.map(e => ({ id: e.id, type: e.type, amount: e.amount.toString(), approvedAmount: e.approvedAmount?.toString() ?? null, status: e.status, description: e.description })),
        completedAt: trip.execution?.completedAt || new Date(),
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
          totalExpenses: input.totalExpenses,
          invoiceTotal: new Prisma.Decimal(input.totalTripAmount).plus(input.totalExpenses ?? 0),
          totalTripAmount: input.totalTripAmount,
          totalDriverShare: input.totalDriverShare,
          totalCompanyShare: input.totalCompanyShare,
          tripsCount: input.tripsCount,
          creatorAdminId: input.creatorAdminId,
          notes: input.notes,
          lineItems: {
            create: input.lineItems.map((item) => ({
              expenses: item.expenses ?? [],
              expenseAmount: item.expenseAmount,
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
        include: statementDetailInclude,
      });
    });

    return this.mapToDetailWithRelations(created);
  }

  public async updateStatus(
    id: string,
    input: UpdateStatementStatusInput
  ): Promise<StatementDetailWithRelations> {
    const { expectedStatus, expectedUpdatedAt, rejectionReviewerId, approvalRequestId, ...data } = input;
    const updated = await this.prisma.$transaction(async tx => {
      const result = await tx.statement.updateMany({
        where: { id, ...(expectedUpdatedAt ? { updatedAt: expectedUpdatedAt } : {}), ...(expectedStatus ? { status: expectedStatus } : {}) },
        data,
      });
      if (result.count !== 1) throw new ConflictError(ADMIN_STATEMENTS_ERRORS.STATEMENT_CHANGED_BEFORE_APPROVE);
      const record = await tx.statement.findUniqueOrThrow({ where: { id }, include: statementDetailInclude });
      if (expectedStatus === 'DRAFT' && record.status === 'PENDING_VERIFICATION' && record.firstApproverAdminId) {
        await tx.approvalRequest.create({
          data: {
            requestType: 'GENERAL',
            targetType: 'STATEMENT',
            targetId: id,
            requestedById: record.firstApproverAdminId,
            payloadJson: {
              statementNumber: record.statementNumber,
              companyId: record.companyId,
              companyName: record.company.companyName,
              month: record.month,
              tripsCount: record.tripsCount,
              totalAmount: record.totalTripAmount.plus(record.totalExpenses).toNumber(),
              firstApproverAdminId: record.firstApproverAdminId,
              notes: record.notes,
            },
          },
        });
      }

      const reviewerId = rejectionReviewerId ?? record.verifierAdminId;
      if (expectedStatus === 'PENDING_VERIFICATION' && reviewerId) {
        const resolved = await tx.approvalRequest.updateMany({
          where: {
            targetType: 'STATEMENT', targetId: id, status: 'PENDING',
            ...(approvalRequestId ? { id: approvalRequestId } : {}),
          },
          data: {
            status: rejectionReviewerId ? 'REJECTED' : 'APPROVED',
            reviewedById: reviewerId,
            reviewedAt: rejectionReviewerId ? new Date() : record.secondVerifiedAt,
            rejectionReason: rejectionReviewerId ? record.notes?.slice(0, 1000) : null,
          },
        });
        if (approvalRequestId && resolved.count !== 1) {
          throw new ConflictError(ADMIN_STATEMENTS_ERRORS.APPROVAL_CHANGED_BEFORE_VERIFY);
        }
      }
      if (record.status === 'PUBLISHED') await postStatementCharge(tx, record);
      return record;
    });
    return this.mapToDetailWithRelations(updated);
  }

  public async adjustStatement(id: string, actorId: string, input: AdjustStatementDto): Promise<StatementDetailWithRelations> {
    const result = await this.prisma.$transaction(async tx => {
      await applyStatementAdjustment(tx, id, actorId, input);
      return tx.statement.findUniqueOrThrow({ where: { id }, include: statementDetailInclude });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }).catch(rethrowLedgerConflict);
    return this.mapToDetailWithRelations(result);
  }

  public async settleBankPayment(
    id: string,
    input: SettleBankPaymentInput
  ): Promise<StatementDetailWithRelations> {
    const updated = await this.prisma.$transaction(async (tx) => {
      const statement = await tx.statement.findUnique({ where: { id } });
      if (!statement) throw new NotFoundError('Statement', id);
      if (statement.status !== 'PUBLISHED') throw new ConflictError(ADMIN_STATEMENTS_ERRORS.UNAVAILABLE_FOR_SETTLEMENT);
      const invoiceTotal = statementInvoiceTotal(statement).minus(statement.creditNoteTotal ?? 0);
      const payment = new Prisma.Decimal(input.amountPaid);
      const paid = (statement.amountPaid ?? new Prisma.Decimal(0)).plus(payment);
      if (payment.lte(0) || paid.gt(invoiceTotal)) throw new ConflictError(ADMIN_STATEMENTS_ERRORS.SETTLEMENT_EXCEEDS_BALANCE);
      if (await tx.financialTransaction.findUnique({ where: { idempotencyKey: `bank-payment:${input.utrNumber}` } })) {
        throw new ConflictError(ADMIN_STATEMENTS_ERRORS.UTR_RECORDED);
      }
      const claim = await tx.statement.updateMany({
        where: { id, status: 'PUBLISHED', updatedAt: statement.updatedAt },
        data: {
          status: paid.equals(invoiceTotal) ? 'PAID' : 'PUBLISHED', utrNumber: input.utrNumber, paymentDate: input.paymentDate,
          bankName: input.bankName, amountPaid: paid, settledAt: input.settledAt,
          settledByAdminId: input.settledByAdminId,
          ...(input.notes !== undefined ? { notes: input.notes } : {}),
        },
      });
      if (claim.count !== 1) throw new ConflictError(ADMIN_STATEMENTS_ERRORS.STATEMENT_CHANGED_BEFORE_SETTLE);
      const record = await tx.statement.findUniqueOrThrow({ where: { id }, include: statementDetailInclude });
      const receiptNotes = [input.bankName, input.paymentDate.toISOString(), input.receiptNotes].filter(Boolean).join(' | ');
      await postStatementPayment(
        tx, { ...record, amountPaid: payment }, `bank-payment:${input.utrNumber}`, receiptNotes.slice(0, 1000)
      );
      if ((tx as any).companyCreditLimit?.findUnique) {
        const unpaidFreight = statement.totalTripAmount.minus(statement.amountPaid ?? 0).minus(statement.creditNoteTotal ?? 0);
        if (unpaidFreight.gt(0)) {
          await restoreUsedCreditOnPayment(tx, record.companyId, Prisma.Decimal.min(payment, unpaidFreight));
        }
      }
      return record;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }).catch(rethrowLedgerConflict);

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

    if (query.regionIds) {
      where.company = {
        regions: {
          some: { regionId: { in: query.regionIds } },
          ...(query.requireAllCompanyRegions ? { every: { regionId: { in: query.regionIds } } } : {}),
        },
      };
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
        include: statementDetailInclude,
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
      firstApproverAdminId: s.firstApproverAdminId,
      invoiceTotal: s.invoiceTotal?.toString() ?? null,
      creditNoteTotal: s.creditNoteTotal?.toString() ?? '0',
      refundTotal: s.refundTotal?.toString() ?? '0',
      totalExpenses: s.totalExpenses?.toString() ?? '0.00',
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
      expenses: li.expenses ?? [],
      expenseAmount: li.expenseAmount?.toString() ?? '0.00',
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
        contactEmail: s.company.user?.email ?? '',
        contactPhone: s.company.user?.phone ?? '',
      },
      creatorAdmin: s.creatorAdmin
        ? { id: s.creatorAdmin.userId, email: s.creatorAdmin.user?.email ?? '' }
        : null,
      verifierAdmin: s.verifierAdmin
        ? {
            id: s.verifierAdmin.userId,
            email: s.verifierAdmin.user?.email ?? '',
          }
        : null,
      settledByAdmin: s.settledByAdmin
        ? {
            id: s.settledByAdmin.userId,
            email: s.settledByAdmin.user?.email ?? '',
          }
        : null,
      lineItems: (s.lineItems || []).map((li: any) => this.mapToLineItemEntity(li)),
    };
  }
}
