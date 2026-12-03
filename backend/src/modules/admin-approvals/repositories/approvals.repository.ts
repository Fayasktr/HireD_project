import { ClientPricingMode, Prisma, PrismaClient, type OutsourcedReviewStage } from '@prisma/client';
import {
  buildCompanyCreditSummary,
  MAX_CREDIT_AMOUNT,
  notifyCreditLimitReachedOrExceeded,
  recordCompanyCreditLedger,
} from '@shared/credit/revolving-credit.helper';
import { creditEligibleOutsourcedShare, lockOutsourcedTrip } from '@shared/payout/outsourced-share.repository';
import { canReviewApproval } from '../approval-review.policy';
import { regionalApprovalWhere } from '@shared/utils/approval-region-scope.util';
import { BadRequestError, ConflictError, ForbiddenError, NotFoundError } from '@shared/errors/app.error';
import { enrichApprovalRecords } from './approvals-enrichment.helper';
import { STAFF_ROLE_GROUPS } from '@shared/constants/staff-roles';
import { ADMIN_APPROVALS_ERRORS } from '../constants/admin-approvals.constants';
import {
  ApprovalRequestRecord,
  ApprovalReviewer,
  ApprovalRequestType,
  ApprovalStatus,
  IApprovalsRepository,
  ListApprovalsQuery,
} from '../types/approvals.types';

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

  async statementHasRegionAccess(statementId: string, regionIds: string[], requireAll = false): Promise<boolean> {
    const statement = await this.prisma.statement.findFirst({
      where: { id: statementId, company: { regions: {
        some: { regionId: { in: regionIds } },
        ...(requireAll ? { every: { regionId: { in: regionIds } } } : {}),
      } } },
      select: { id: true },
    });
    return Boolean(statement);
  }

  async targetHasRegionAccess(
    targetType: string, targetId: string, regionIds: string[], db: Prisma.TransactionClient = this.prisma
  ): Promise<boolean> {
    if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(targetId)) return false;
    const inScope = { in: regionIds };
    const select = { id: true };
    switch (targetType) {
      case 'COMPANY':
        return Boolean(await db.company.findFirst({ where: { id: targetId, regions: { some: { regionId: inScope } } }, select }));
      case 'DRIVER':
        return Boolean(await db.driver.findFirst({
          where: { id: targetId, OR: [{ regionId: inScope }, { assignedRegions: { some: { regionId: inScope } } }] }, select,
        }));
      case 'TRIP':
        return Boolean(await db.trip.findFirst({ where: { id: targetId, pickupRegionId: inScope }, select }));
      case 'STATEMENT':
        return Boolean(await db.statement.findFirst({ where: { id: targetId, company: { regions: { some: { regionId: inScope } } } }, select }));
      default: return false;
    }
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
            where: { company: { regions: {
              some: { regionId: { in: query.statementRegionIds } },
              ...(query.reviewer?.role === 'LEAD_HEAD'
                ? { every: { regionId: { in: query.statementRegionIds } } } : {}),
            } } },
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

    const filters = Array.isArray(where.AND) ? where.AND : [];
    const regionIds = query.reviewer?.regionIds;
    if (regionIds) filters.push(await regionalApprovalWhere(this.prisma, regionIds));
    if (query.reviewer && !(STAFF_ROLE_GROUPS.OUTSOURCED_PAYOUT_REVIEW as readonly string[]).includes(query.reviewer.role ?? '')) {
      filters.push({ OR: [
        { requestType: { not: 'OUTSOURCED_PAYOUT' } },
        { requestedById: query.reviewer.id },
      ] });
    }
    if (filters.length) where.AND = filters;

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
        throw new BadRequestError(
          'The requested credit limit amount is invalid or missing. Please review the request details and try again.'
        );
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
        throw new BadRequestError(
          'The client price chart details are incomplete or invalid. Please review the request and try again.'
        );
      }
      const companyId = record.targetId === 'GLOBAL' ? null : record.targetId;
      const effectiveFrom = payload.effectiveFrom ? new Date(String(payload.effectiveFrom)) : now;
      const pricingMode = Object.values(ClientPricingMode).find(
        (mode) => mode === payload.pricingMode
      ) ?? ClientPricingMode.EXCESS_KM;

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
          throw new BadRequestError(
            'The driver payout chart details are incomplete or invalid. Please review the request and try again.'
          );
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
          throw new BadRequestError('No valid driver salary changes were found in this request.');
        }
        await tx.driver.update({
          where: { id: record.targetId, ...(payload.monthlySalary === undefined ? { driverType: 'SALARIED' } : {}) },
          data: updateData,
        });
      }
      return;
    }

    if (record.requestType === ApprovalRequestType.OUTSOURCED_PAYOUT) {
      const trip = await tx.trip.findUnique({
        where: { id: record.targetId },
        select: {
          driver: { select: { driverType: true } }, status: true, payoutSnapshot: true,
          commercial: { select: { payoutStatus: true, payoutBatchId: true, payoutCreditedAt: true } },
        },
      });
      if (!trip) throw new NotFoundError('Trip', record.targetId);
      if (trip.driver.driverType !== 'OUTSOURCED' ||
          ['CANCELLED', 'REASSIGNED', 'MISSED', 'FAILED', 'INTERRUPTED'].includes(trip.status) ||
          trip.commercial?.payoutCreditedAt || trip.commercial?.payoutBatchId || trip.commercial?.payoutStatus === 'CREDITED') {
        throw new ConflictError('This trip is no longer eligible for an outsourced payout decision.');
      }
      if (typeof payload.outsourcedAmount !== 'number' && typeof payload.outsourcedAmount !== 'string') {
        throw new BadRequestError('Approval has an invalid outsourced amount.');
      }
      if (!/^\d{1,8}(\.\d{1,2})?$/.test(String(payload.outsourcedAmount)) || Number(payload.outsourcedAmount) <= 0) {
        throw new BadRequestError('Approval has an invalid outsourced amount.');
      }
      const amount = new Prisma.Decimal(payload.outsourcedAmount);
      const fields = { outsourcedAmount: amount, calculatedAmount: amount, baseRate: amount };
      await tx.tripPayoutSnapshot.upsert({
        where: { tripId: record.targetId },
        update: { ...fields, isHeldForReview: false, holdReason: null, releasedById: reviewedById, releasedAt: now },
        create: {
          tripId: record.targetId,
          driverType: 'OUTSOURCED',
          distanceKm: 0,
          applicablePercent: 100,
          ...fields,
          releasedById: reviewedById,
          releasedAt: now,
        },
      });
      const commercial = { walletCreditAmount: amount, appliedDriverType: 'OUTSOURCED' as const };
      await tx.tripCommercial.upsert({
        where: { tripId: record.targetId },
        update: commercial,
        create: { tripId: record.targetId, ...commercial },
      });
      await creditEligibleOutsourcedShare(tx, record.targetId, now);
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
    rejectionReason?: string,
    reviewer?: ApprovalReviewer,
    expectedStage?: OutsourcedReviewStage | null
  ): Promise<ApprovalRequestRecord> {
    const now = new Date();
    return this.prisma.$transaction(async (tx) => {
      const record = await tx.approvalRequest.findUnique({ where: { id } });
      if (!record) {
        throw new NotFoundError(ADMIN_APPROVALS_ERRORS.NOT_FOUND);
      }
      if (record.targetType === 'STATEMENT') {
        throw new BadRequestError(ADMIN_APPROVALS_ERRORS.STATEMENT_USE_WORKFLOW);
      }
      if (record.status !== ApprovalStatus.PENDING) {
        throw new ConflictError(ADMIN_APPROVALS_ERRORS.ALREADY_RESOLVED(record.status));
      }

      const outsourced = record.requestType === 'OUTSOURCED_PAYOUT';
      if (outsourced && record.targetType !== 'TRIP') throw new BadRequestError(ADMIN_APPROVALS_ERRORS.INVALID_OUTSOURCED_TARGET);
      if (outsourced) await lockOutsourcedTrip(tx, record.targetId);
      if (record.requestedById === reviewedById || record.confirmedById === reviewedById ||
          (outsourced && (!reviewer?.role || !record.outsourcedReviewStage || (reviewer.role === 'LEAD_HEAD' && !reviewer.regionIds)))) {
        throw new ForbiddenError(ADMIN_APPROVALS_ERRORS.DECIDE_STAGE_FORBIDDEN);
      }
      const global = record.targetId === 'GLOBAL' || record.targetType === 'B2C_PACKAGE';
      let scope = reviewer?.regionIds;
      if (reviewer?.role === 'LEAD_HEAD') {
        const current = await tx.admin.findFirst({
          where: { userId: reviewedById, role: 'LEAD_HEAD', user: { status: 'ACTIVE' } },
          select: { regions: { select: { regionId: true } } },
        });
        scope = current?.regions.map(({ regionId }) => regionId)
          .filter(regionId => reviewer.regionIds?.includes(regionId)) ?? [];
      }
      const companyRegions = reviewer?.role === 'LEAD_HEAD' && record.targetType === 'COMPANY' && !global
        ? await tx.companyRegion.findMany({ where: { companyId: record.targetId }, select: { regionId: true } })
        : [];
      if (reviewer?.role && !canReviewApproval(
        { ...record, companyRegionIds: companyRegions.map(({ regionId }) => regionId) },
        { ...reviewer, regionIds: scope },
      )) {
        throw new ForbiddenError(ADMIN_APPROVALS_ERRORS.DECIDE_STAGE_FORBIDDEN);
      }
      if (scope && !global && !(await this.targetHasRegionAccess(record.targetType, record.targetId, scope, tx))) {
        throw new ForbiddenError(ADMIN_APPROVALS_ERRORS.REGION_ACCESS_FORBIDDEN);
      }

      const amount = (record.payloadJson as { outsourcedAmount?: number | string } | null)?.outsourcedAmount;
      const advances = outsourced && status === 'APPROVED' && expectedStage === 'ADMIN_CONFIRMATION' &&
        record.outsourcedThreshold && Number(amount) > Number(record.outsourcedThreshold);
      const stageGuard = outsourced ? { outsourcedReviewStage: expectedStage ?? null } : {};
      if (advances) {
        const confirmed = await tx.approvalRequest.updateMany({
          where: { id, status: 'PENDING', ...stageGuard },
          data: { outsourcedReviewStage: 'LEAD_HEAD_SIGN_OFF', confirmedById: reviewedById, confirmedAt: now, slaEscalatedAt: null },
        });
        if (confirmed.count !== 1) throw new ConflictError(ADMIN_APPROVALS_ERRORS.STAGE_ALREADY_CHANGED);
        await tx.tripPayoutSnapshot.updateMany({
          where: { tripId: record.targetId },
          data: { holdReason: 'Awaiting Lead/Head sign-off' },
        });
        return tx.approvalRequest.findUniqueOrThrow({ where: { id } });
      }

      const claimed = await tx.approvalRequest.updateMany({
        where: { id, status: ApprovalStatus.PENDING, ...stageGuard },
        data: {
          status,
          reviewedById,
          rejectionReason: status === ApprovalStatus.REJECTED ? rejectionReason ?? null : null,
          reviewedAt: now,
        },
      });
      if (claimed.count !== 1) {
        throw new ConflictError(ADMIN_APPROVALS_ERRORS.ALREADY_DECIDED_CONCURRENTLY);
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

  async markEscalatedAtomic(id: string, escalatedAt: Date, stage?: OutsourcedReviewStage): Promise<boolean> {
    const res = await this.prisma.approvalRequest.updateMany({
      where: {
        id,
        status: ApprovalStatus.PENDING,
        slaEscalatedAt: null,
        ...(stage ? { outsourcedReviewStage: stage } : {}),
      },
      data: { slaEscalatedAt: escalatedAt },
    });
    return res.count === 1;
  }

  // notify regional LEAD_HEAD first, falling back to active SUPER_ADMINs
  async findEscalationRecipients(
    regionId: string | null, excludeAdminId?: string, signOff?: { confirmedById?: string | null },
  ): Promise<string[]> {
    const excludedLeads = [excludeAdminId, signOff?.confirmedById].filter((id): id is string => Boolean(id));
    const leadHeads = regionId ? await this.prisma.admin.findMany({
      where: {
        role: 'LEAD_HEAD',
        user: { status: 'ACTIVE' },
        userId: { notIn: excludedLeads },
        regions: { some: { regionId } },
      },
      select: { userId: true },
    }) : [];

    if (leadHeads.length > 0) {
      return leadHeads.map((a) => a.userId);
    }

    const superAdmins = await this.prisma.admin.findMany({
      where: {
        role: 'SUPER_ADMIN',
        user: { status: 'ACTIVE' },
        ...(!signOff && excludeAdminId ? { userId: { not: excludeAdminId } } : {}),
      },
      select: { userId: true },
    });

    return superAdmins.map((a) => a.userId);
  }
}
