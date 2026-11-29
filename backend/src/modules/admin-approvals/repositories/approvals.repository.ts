import { Prisma, PrismaClient } from '@prisma/client';
import {
  buildCompanyCreditSummary,
  MAX_CREDIT_AMOUNT,
  notifyCreditLimitReachedOrExceeded,
  recordCompanyCreditLedger,
} from '@shared/credit/revolving-credit.helper.js';
import { postTripEarning } from '@modules/financial-ledger/repositories/ledger-posting.repository.js';
import { BadRequestError, ConflictError, NotFoundError } from '@shared/errors/app.error.js';
import { enrichApprovalRecords } from './approvals-enrichment.helper.js';
import {
  ApprovalRequestRecord,
  ApprovalRequestType,
  ApprovalStatus,
  IApprovalsRepository,
  ListApprovalsQuery,
} from '../types/approvals.types.js';

interface ClientBandPayload {
  minDistanceKm: number;
  maxDistanceKm?: number | null;
  ratePerKm: number;
  baseFare?: number;
}

interface DriverBandPayload {
  minDistanceKm: number;
  maxDistanceKm?: number | null;
  standardRate: number;
  afterEightRate: number;
}

export class PrismaApprovalsRepository implements IApprovalsRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async statementHasRegionAccess(statementId: string, regionIds: string[]): Promise<boolean> {
    const statement = await this.prisma.statement.findFirst({
      where: { id: statementId, company: { regions: { some: { regionId: { in: regionIds } } } } },
      select: { id: true },
    });
    return Boolean(statement);
  }

  async findById(id: string): Promise<ApprovalRequestRecord | null> {
    const record = await this.prisma.approvalRequest.findUnique({
      where: { id },
    });
    if (!record) return null;
    const [enriched] = await enrichApprovalRecords(this.prisma, [record]);
    return enriched;
  }

  async findAndCount(query: ListApprovalsQuery): Promise<{ items: ApprovalRequestRecord[]; total: number }> {
    const where: Prisma.ApprovalRequestWhereInput = {
      ...(query.status ? { status: query.status } : {}),
      ...(query.requestType ? { requestType: query.requestType } : {}),
      ...(query.targetType ? { targetType: query.targetType } : {}),
    };

    if (query.statementRegionIds) {
      const statements = query.statementRegionIds.length && (!query.targetType || query.targetType === 'STATEMENT')
        ? await this.prisma.statement.findMany({
            where: { company: { regions: { some: { regionId: { in: query.statementRegionIds } } } } },
            select: { id: true },
          })
        : [];
      where.OR = [
        { targetType: { not: 'STATEMENT' } },
        { targetType: 'STATEMENT', targetId: { in: statements.map(({ id }) => id) } },
      ];
    }

    if (query.companyFinanceScope) {
      const { regionIds, credit, charts } = query.companyFinanceScope;
      const companies = regionIds?.length && (credit || charts)
        ? await this.prisma.company.findMany({
            where: { regions: { some: { regionId: { in: regionIds } } } }, select: { id: true },
          })
        : [];
      const ids = companies.map(({ id }) => id);
      where.AND = [{
        OR: [
          { requestType: { notIn: ['COMPANY_CREDIT_LIMIT', 'CLIENT_PRICE_CHART'] }, targetType: { not: 'DRIVER_PAYOUT_CHART' } },
          ...(charts ? [{ requestType: ApprovalRequestType.DRIVER_SALARY_CHANGE, targetType: 'DRIVER_PAYOUT_CHART' }] : []),
          ...(credit ? [{ requestType: ApprovalRequestType.COMPANY_CREDIT_LIMIT, ...(regionIds ? { targetId: { in: ids } } : {}) }] : []),
          ...(charts ? [{ requestType: ApprovalRequestType.CLIENT_PRICE_CHART, ...(regionIds ? { targetId: { in: ['GLOBAL', ...ids] } } : {}) }] : []),
        ],
      }];
    }

    const [items, total] = await this.prisma.$transaction([
      this.prisma.approvalRequest.findMany({
        where,
        skip: (query.page - 1) * query.limit,
        take: query.limit,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.approvalRequest.count({ where }),
    ]);

    const enrichedItems = await enrichApprovalRecords(this.prisma, items);
    return { items: enrichedItems, total };
  }

  async create(input: {
    requestType: ApprovalRequestType;
    targetType: string;
    targetId: string;
    requestedById: string;
    payloadJson: Prisma.InputJsonValue;
  }): Promise<ApprovalRequestRecord> {
    const created = await this.prisma.approvalRequest.create({
      data: {
        requestType: input.requestType,
        targetType: input.targetType,
        targetId: input.targetId,
        requestedById: input.requestedById,
        payloadJson: input.payloadJson,
        status: ApprovalStatus.PENDING,
      },
    });
    const [enriched] = await enrichApprovalRecords(this.prisma, [created]);
    return enriched;
  }

  private async applyApprovedSideEffect(
    tx: Prisma.TransactionClient,
    record: ApprovalRequestRecord,
    reviewedById: string,
    now: Date,
  ): Promise<void> {
    const payload = (record.payloadJson ?? {}) as Record<string, unknown>;

    if (record.requestType === ApprovalRequestType.COMPANY_CREDIT_LIMIT) {
      const creditLimit = Number(payload.creditLimit);
      if (!Number.isFinite(creditLimit) || creditLimit < 0 || creditLimit > MAX_CREDIT_AMOUNT) {
        throw new BadRequestError('Approval payload has invalid creditLimit');
      }
      const limit = new Prisma.Decimal(creditLimit);
      const existing = await tx.companyCreditLimit.findUnique({ where: { companyId: record.targetId } });
      const saved = await tx.companyCreditLimit.upsert({
        where: { companyId: record.targetId },
        update: {
          creditLimit: limit,
          updatedById: reviewedById,
        },
        create: {
          companyId: record.targetId,
          creditLimit: limit,
          usedCredit: new Prisma.Decimal(0),
          reservedCredit: new Prisma.Decimal(0),
          updatedById: reviewedById,
        },
      });
      const zero = new Prisma.Decimal(0);
      await recordCompanyCreditLedger(tx, {
        companyId: record.targetId,
        type: 'LIMIT_UPDATED',
        amount: limit,
        before: existing
          ? { creditLimit: existing.creditLimit, usedCredit: existing.usedCredit, reservedCredit: existing.reservedCredit }
          : { creditLimit: zero, usedCredit: zero, reservedCredit: zero },
        after: { creditLimit: limit, usedCredit: saved.usedCredit, reservedCredit: saved.reservedCredit },
        referenceId: record.id,
        reason: 'Credit limit change approved',
        actorAdminId: reviewedById,
      });
      await notifyCreditLimitReachedOrExceeded(tx, record.targetId, buildCompanyCreditSummary(saved));
      return;
    }

    if (record.requestType === ApprovalRequestType.CLIENT_PRICE_CHART) {
      const name = String(payload.name ?? '').trim();
      const bands = Array.isArray(payload.bands) ? (payload.bands as ClientBandPayload[]) : [];
      if (!name || bands.length === 0) {
        throw new BadRequestError('Approval payload has invalid client price chart data');
      }
      const companyId = record.targetId === 'GLOBAL' ? null : record.targetId;
      const effectiveFrom = payload.effectiveFrom ? new Date(String(payload.effectiveFrom)) : now;
      const pricingMode = (['EXCESS_KM', 'PROGRESSIVE', 'TOTAL_KM'] as const).find(
        (mode) => mode === payload.pricingMode
      ) ?? 'EXCESS_KM';

      // deactivate previous active chart version
      await tx.clientPriceChart.updateMany({
        where: companyId
          ? { companyId, isActive: true }
          : { companyId: null, isDefault: true, isActive: true },
        data: { isActive: false },
      });

      await tx.clientPriceChart.create({
        data: {
          name,
          companyId,
          isDefault: !companyId,
          isActive: true,
          pricingMode,
          effectiveFrom,
          bands: {
            create: bands.map((b) => ({
              minDistanceKm: new Prisma.Decimal(b.minDistanceKm),
              maxDistanceKm: b.maxDistanceKm != null ? new Prisma.Decimal(b.maxDistanceKm) : null,
              ratePerKm: new Prisma.Decimal(b.ratePerKm),
              baseFare: new Prisma.Decimal(b.baseFare ?? 0),
            })),
          },
        },
      });
      return;
    }

    if (record.requestType === ApprovalRequestType.DRIVER_SALARY_CHANGE) {
      if (record.targetType === 'DRIVER_PAYOUT_CHART') {
        const name = String(payload.name ?? '').trim();
        const bands = Array.isArray(payload.bands) ? (payload.bands as DriverBandPayload[]) : [];
        if (!name || bands.length === 0) {
          throw new BadRequestError('Approval payload has invalid driver payout chart data');
        }
        const effectiveFrom = payload.effectiveFrom ? new Date(String(payload.effectiveFrom)) : now;

        await tx.driverPayoutChart.updateMany({
          where: { isActive: true },
          data: { isActive: false },
        });

        await tx.driverPayoutChart.create({
          data: {
            name,
            isActive: true,
            effectiveFrom,
            bands: {
              create: bands.map((b) => ({
                minDistanceKm: new Prisma.Decimal(b.minDistanceKm),
                maxDistanceKm: b.maxDistanceKm != null ? new Prisma.Decimal(b.maxDistanceKm) : null,
                standardRate: new Prisma.Decimal(b.standardRate),
                afterEightRate: new Prisma.Decimal(b.afterEightRate),
              })),
            },
          },
        });
        return;
      }

      if (record.targetType === 'DRIVER') {
        const updateData: Prisma.DriverUpdateInput = {};
        if (payload.monthlySalary !== undefined) {
          updateData.monthlySalary =
            payload.monthlySalary === null ? null : new Prisma.Decimal(Number(payload.monthlySalary));
        }
        if (payload.salaryPayoutPercent !== undefined) {
          updateData.salaryPayoutPercent = new Prisma.Decimal(Number(payload.salaryPayoutPercent));
        }
        if (Object.keys(updateData).length === 0) {
          throw new BadRequestError('Approval payload contains no driver salary fields');
        }
        await tx.driver.update({
          where: { id: record.targetId },
          data: updateData,
        });
      }
      return;
    }

    if (record.requestType === ApprovalRequestType.OUTSOURCED_PAYOUT) {
      const trip = await tx.trip.findUnique({
        where: { id: record.targetId },
        select: {
          id: true,
          driverId: true,
          payoutSnapshot: true,
          commercial: true,
        },
      });
      if (!trip) {
        throw new NotFoundError('Trip', record.targetId);
      }

      const rawAmount =
        payload.outsourcedAmount ??
        trip.payoutSnapshot?.outsourcedAmount ??
        trip.payoutSnapshot?.calculatedAmount ??
        trip.commercial?.walletCreditAmount ??
        0;
      const creditAmount = new Prisma.Decimal(String(rawAmount));

      await tx.tripPayoutSnapshot.upsert({
        where: { tripId: trip.id },
        update: {
          isHeldForReview: false,
          holdReason: null,
          releasedById: reviewedById,
          releasedAt: now,
          outsourcedAmount: creditAmount,
          calculatedAmount: creditAmount,
          baseRate: creditAmount,
        },
        create: {
          tripId: trip.id,
          driverType: 'OUTSOURCED',
          distanceKm: new Prisma.Decimal(0),
          baseRate: creditAmount,
          applicablePercent: new Prisma.Decimal(100),
          isAfterEightPm: false,
          calculatedAmount: creditAmount,
          outsourcedAmount: creditAmount,
          isHeldForReview: false,
          holdReason: null,
          releasedById: reviewedById,
          releasedAt: now,
        },
      });

      await tx.tripCommercial.upsert({
        where: { tripId: trip.id },
        update: {
          walletCreditAmount: creditAmount,
          payoutStatus: 'CREDITED',
          payoutHoldStatus: 'APPROVED',
          payoutCreditedAt: now,
        },
        create: {
          tripId: trip.id,
          walletCreditAmount: creditAmount,
          payoutStatus: 'CREDITED',
          payoutHoldStatus: 'APPROVED',
          appliedDriverType: 'OUTSOURCED',
          payoutCreditedAt: now,
        },
      });

      if (creditAmount.greaterThan(0)) {
        await postTripEarning(tx, { id: trip.id, driverId: trip.driverId }, creditAmount, now);
      }
      return;
    }

    if (record.requestType === ApprovalRequestType.GENERAL && record.targetType === 'B2C_PACKAGE') {
      const action = String(payload.action ?? '');
      if (action === 'CREATE') {
        await tx.b2CPackage.create({
          data: {
            name: String(payload.name),
            description: payload.description !== undefined ? String(payload.description) : undefined,
            fixedPrice: new Prisma.Decimal(Number(payload.fixedPrice)),
            includedKm: new Prisma.Decimal(Number(payload.includedKm)),
            extraKmRate: new Prisma.Decimal(Number(payload.extraKmRate)),
            includedWaitingMinutes:
              payload.includedWaitingMinutes != null ? Number(payload.includedWaitingMinutes) : null,
            excessWaitingRatePerMin:
              payload.excessWaitingRatePerMin != null
                ? new Prisma.Decimal(Number(payload.excessWaitingRatePerMin))
                : null,
          },
        });
        return;
      }

      if (action === 'UPDATE') {
        const data: Prisma.B2CPackageUpdateInput = {};
        if (payload.name !== undefined) data.name = String(payload.name);
        if (payload.description !== undefined) data.description = String(payload.description);
        if (payload.fixedPrice !== undefined) data.fixedPrice = new Prisma.Decimal(Number(payload.fixedPrice));
        if (payload.includedKm !== undefined) data.includedKm = new Prisma.Decimal(Number(payload.includedKm));
        if (payload.extraKmRate !== undefined) data.extraKmRate = new Prisma.Decimal(Number(payload.extraKmRate));
        if (payload.includedWaitingMinutes !== undefined) {
          data.includedWaitingMinutes =
            payload.includedWaitingMinutes != null ? Number(payload.includedWaitingMinutes) : null;
        }
        if (payload.excessWaitingRatePerMin !== undefined) {
          data.excessWaitingRatePerMin =
            payload.excessWaitingRatePerMin != null
              ? new Prisma.Decimal(Number(payload.excessWaitingRatePerMin))
              : null;
        }
        if (payload.isActive !== undefined) data.isActive = Boolean(payload.isActive);
        await tx.b2CPackage.update({ where: { id: record.targetId }, data });
      }
      return;
    }
  }

  async decide(
    id: string,
    reviewedById: string,
    status: ApprovalStatus,
    rejectionReason?: string
  ): Promise<ApprovalRequestRecord> {
    const now = new Date();
    return this.prisma.$transaction(async (tx) => {
      const record = await tx.approvalRequest.findUnique({ where: { id } });
      if (!record) {
        throw new NotFoundError('Approval request not found');
      }
      if (record.targetType === 'STATEMENT') {
        throw new BadRequestError('Statement approvals must use the statement verification workflow.');
      }
      if (record.status !== ApprovalStatus.PENDING) {
        throw new ConflictError(`Approval request is already resolved with status ${record.status}`);
      }

      const claimed = await tx.approvalRequest.updateMany({
        where: { id, status: ApprovalStatus.PENDING },
        data: {
          status,
          reviewedById,
          rejectionReason: status === ApprovalStatus.REJECTED ? rejectionReason ?? null : null,
          reviewedAt: now,
        },
      });
      if (claimed.count !== 1) {
        throw new ConflictError('Approval request was already decided concurrently');
      }

      if (status === ApprovalStatus.APPROVED) {
        await this.applyApprovedSideEffect(tx, record, reviewedById, now);
      }

      return tx.approvalRequest.findUniqueOrThrow({ where: { id } });
    }).then(async (updated) => {
      const [enriched] = await enrichApprovalRecords(this.prisma, [updated]);
      return enriched;
    });
  }

  async findPendingUnescalated(): Promise<ApprovalRequestRecord[]> {
    const items = await this.prisma.approvalRequest.findMany({
      where: {
        status: ApprovalStatus.PENDING,
        slaEscalatedAt: null,
      },
      orderBy: { createdAt: 'asc' },
    });
    return enrichApprovalRecords(this.prisma, items);
  }

  async markEscalatedAtomic(id: string, escalatedAt: Date): Promise<boolean> {
    const res = await this.prisma.approvalRequest.updateMany({
      where: {
        id,
        status: ApprovalStatus.PENDING,
        slaEscalatedAt: null,
      },
      data: { slaEscalatedAt: escalatedAt },
    });
    return res.count === 1;
  }

  // notify regional LEAD_HEAD first, falling back to active SUPER_ADMINs
  async findEscalationRecipients(regionId: string | null, excludeAdminId?: string): Promise<string[]> {
    const leadHeads = await this.prisma.admin.findMany({
      where: {
        role: 'LEAD_HEAD',
        user: { status: 'ACTIVE' },
        ...(excludeAdminId ? { userId: { not: excludeAdminId } } : {}),
        ...(regionId ? { regions: { some: { regionId } } } : {}),
      },
      select: { userId: true },
    });

    if (leadHeads.length > 0) {
      return leadHeads.map((a) => a.userId);
    }

    const superAdmins = await this.prisma.admin.findMany({
      where: {
        role: 'SUPER_ADMIN',
        user: { status: 'ACTIVE' },
        ...(excludeAdminId ? { userId: { not: excludeAdminId } } : {}),
      },
      select: { userId: true },
    });

    return superAdmins.map((a) => a.userId);
  }
}
