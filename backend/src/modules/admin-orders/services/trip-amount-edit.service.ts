import { Prisma } from '@prisma/client';
import { INotificationService } from '@/modules/notifications/index.js';
import {
  ITripActivityLogger,
  noopTripActivityLogger,
} from '@/shared/ports/trip-activity-logger.port.js';
import { ConflictError, ForbiddenError, NotFoundError } from '@/shared/errors/app.error.js';
import { logger } from '@/shared/utils/logger.util.js';
import { resolveRegionScope } from '@/shared/utils/region-scope.util.js';
import {
  EditTripAmountDto,
  EditTripAmountResultDto,
  IAdminOrdersRepository,
  OrderActorContext,
  TripEditAuditEntry,
} from '../types/admin-orders.types.js';

export const TRIP_AMOUNT_BILLED_LOCK_MESSAGE =
  'Trip amount is locked because this trip is already included in a submitted statement or invoice';

// edit client trip amount (FR-1102) while preserving driver payout separation (FR-1204)
export class TripAmountEditService {
  constructor(
    private readonly repo: IAdminOrdersRepository,
    private readonly notificationService: INotificationService,
    private readonly activityLogger: ITripActivityLogger = noopTripActivityLogger,
  ) {}

  public async editTripAmount(
    tripId: string,
    dto: EditTripAmountDto,
    editorAdminId: string,
    actor?: OrderActorContext,
  ): Promise<EditTripAmountResultDto> {
    if (!this.repo.findTripForAmountEdit || !this.repo.applyTripAmountEdit) {
      throw new Error('Trip amount edit repository methods are not configured');
    }

    const existing = await this.repo.findTripForAmountEdit(tripId);
    if (!existing) {
      throw new NotFoundError('Trip', tripId);
    }

    if (actor?.regionIds) {
      const scope = resolveRegionScope(actor);
      if (scope.empty) {
        throw new ForbiddenError('You do not have access to this trip region.');
      }
      if (scope.regionIds && (!existing.pickupRegionId || !scope.regionIds.includes(existing.pickupRegionId))) {
        throw new ForbiddenError('You do not have access to this trip region.');
      }
    }

    if (existing.isBilledInStatement || existing.isB2cInvoiced) {
      throw new ConflictError(TRIP_AMOUNT_BILLED_LOCK_MESSAGE);
    }

    const previousAmount = existing.commercial?.tripAmount ?? 0;
    const walletCreditAmount = existing.commercial?.walletCreditAmount ?? 0;
    const reason = dto.reason.trim();
    const auditEntry: TripEditAuditEntry = {
      action: 'TRIP_AMOUNT_UPDATED',
      editedByAdminId: editorAdminId,
      editedAt: new Date().toISOString(),
      reason,
      changes: {
        tripAmount: { from: previousAmount, to: dto.tripAmount },
      },
    };
    const nextAuditLog = [...existing.editAuditLog, auditEntry];

    let loggedInTx = false;
    const writeActivityLog = async (tx?: Prisma.TransactionClient) => {
      const input = {
        tripId: existing.id,
        eventType: 'TRIP_EDITED' as const,
        actorType: 'ADMIN' as const,
        actorUserId: editorAdminId,
        actorRole: actor?.role ?? null,
        summary: `Trip amount updated from ₹${previousAmount} to ₹${dto.tripAmount}`,
        reason,
        metadata: {
          amountEdited: true,
          previousAmount,
          newAmount: dto.tripAmount,
          changes: {
            tripAmount: { from: previousAmount, to: dto.tripAmount },
          },
        },
        ...(tx ? { tx } : {}),
      };
      if (tx) {
        await this.activityLogger.record(input);
      } else {
        await this.activityLogger.recordSafe(input);
      }
    };

    const result = await this.repo.applyTripAmountEdit({
      tripId: existing.id,
      code: existing.code,
      status: existing.status,
      companyId: existing.companyId,
      previousAmount,
      newAmount: dto.tripAmount,
      walletCreditAmount,
      reason,
      editorAdminId,
      auditLog: nextAuditLog,
      ...(this.activityLogger !== noopTripActivityLogger
        ? {
            onBeforeCommit: async (tx) => {
              loggedInTx = true;
              await writeActivityLog(tx);
            },
          }
        : {}),
    });

    if (!loggedInTx) {
      await writeActivityLog();
    }

    await this.notifyFinanceAndAdmin(existing.id, existing.code, previousAmount, dto.tripAmount, editorAdminId);

    if (existing.companyId && typeof this.notificationService.sendToCompany === 'function') {
      void this.notificationService.sendToCompany({
        companyId: existing.companyId,
        title: 'Trip Fare Updated',
        body: `Trip ${existing.code} fare was updated from ₹${previousAmount} to ₹${dto.tripAmount}.`,
        type: 'TRIP_AMOUNT_UPDATED',
        data: {
          tripId: existing.id,
          tripCode: existing.code,
          previousAmount: String(previousAmount),
          newAmount: String(dto.tripAmount),
        },
      });
    }

    return result;
  }

  private async notifyFinanceAndAdmin(
    tripId: string,
    tripCode: string,
    previousAmount: number,
    newAmount: number,
    editorAdminId: string,
  ): Promise<void> {
    if (!this.repo.findReviewerAdminUserIds || typeof this.notificationService.sendToAdmin !== 'function') {
      return;
    }

    try {
      const adminIds = await this.repo.findReviewerAdminUserIds(editorAdminId);
      await Promise.allSettled(
        adminIds.map((userId) =>
          this.notificationService.sendToAdmin({
            userId,
            title: 'Trip Amount Updated',
            body: `Trip ${tripCode} fare updated from ₹${previousAmount} to ₹${newAmount}.`,
            type: 'TRIP_AMOUNT_UPDATED',
            data: {
              tripId,
              tripCode,
              previousAmount: String(previousAmount),
              newAmount: String(newAmount),
            },
          }),
        ),
      );
    } catch (err) {
      logger.warn({ err, tripId }, 'Failed to notify admins about trip amount update');
    }
  }
}
