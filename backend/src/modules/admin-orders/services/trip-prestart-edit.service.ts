import { Prisma } from '@prisma/client';
import { INotificationService } from '@modules/notifications/index.js';
import {
  ITripActivityLogger,
  noopTripActivityLogger,
} from '@shared/ports/trip-activity-logger.port.js';
import { ConflictError, ForbiddenError, NotFoundError } from '@shared/errors/app.error.js';
import { logger } from '@shared/utils/logger.util.js';
import { resolveRegionScope } from '@shared/utils/region-scope.util.js';
import {
  EditPreStartTripDto,
  IAdminOrdersRepository,
  OrderActorContext,
  PreStartTripRecord,
  TripEditAuditEntry,
} from '../types/admin-orders.types.js';
import { OrderDispatchService } from './order-dispatch.service.js';

export const PRESTART_EDIT_LOCKED_MESSAGE = 'Completed or cancelled trips cannot be edited';

export const EDITABLE_TRIP_STATUSES = new Set([
  'ASSIGNED',
  'DRIVER_REACHED_PICKUP',
  'ONGOING',
  'DRIVER_REACHED_DESTINATION',
  'ISSUE_IN_BETWEEN_TRIP',
]);

// trip editing for pre-start and active trips with full audit logging and driver notifications
export class TripPreStartEditService {
  constructor(
    private readonly repo: IAdminOrdersRepository,
    private readonly dispatch: OrderDispatchService,
    private readonly notificationService: INotificationService,
    private readonly activityLogger: ITripActivityLogger = noopTripActivityLogger,
  ) {}

  public async editPreStartTrip(
    tripId: string,
    dto: EditPreStartTripDto,
    editorAdminId: string,
    actor?: OrderActorContext,
  ): Promise<PreStartTripRecord> {
    if (!this.repo.findPreStartTripById || !this.repo.applyPreStartTripEdit) {
      throw new Error('Pre-start trip edit repository methods are not configured');
    }

    const existing = await this.repo.findPreStartTripById(tripId);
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
      if (dto.pickupRegionId) {
        resolveRegionScope(actor, dto.pickupRegionId);
      }
    }

    if (!EDITABLE_TRIP_STATUSES.has(existing.status)) {
      throw new ConflictError(PRESTART_EDIT_LOCKED_MESSAGE);
    }

    const isActiveTrip = existing.status !== 'ASSIGNED';

    // validate replacement driver if changed
    if (dto.driverId && dto.driverId !== existing.driverId) {
      await this.dispatch.validateCandidateDriver(
        dto.driverId,
        dto.scheduledAt ?? existing.scheduledAt,
        {
          isReplacement: true,
          excludeTripId: existing.id,
          pickupLatitude: dto.pickupLatitude ?? existing.route?.pickupLatitude,
          pickupLongitude: dto.pickupLongitude ?? existing.route?.pickupLongitude,
          opsOverrideConfirm: dto.opsOverrideConfirm,
        },
      );
    }

    const changes = this.collectDiff(existing, dto);
    const changedKeys = Object.keys(changes);
    const driverMessage = dto.driverMessage?.trim() || null;
    const auditReason = dto.reason ?? dto.notes ?? driverMessage ?? null;
    const auditEntry: TripEditAuditEntry = {
      action: isActiveTrip ? 'TRIP_ACTIVE_EDITED' : 'TRIP_PRESTART_EDITED',
      editedByAdminId: editorAdminId,
      editedAt: new Date().toISOString(),
      reason: auditReason,
      changes,
    };
    const nextAuditLog = [...existing.editAuditLog, auditEntry];

    let loggedInTx = false;
    const recordActivities = async (tx?: Prisma.TransactionClient, target?: PreStartTripRecord) => {
      const updatedTrip = target ?? existing;
      if (changedKeys.length > 0 || auditReason) {
        const logInput = {
          tripId: updatedTrip.id,
          eventType: 'TRIP_EDITED' as const,
          actorType: 'ADMIN' as const,
          actorUserId: editorAdminId,
          actorRole: actor?.role ?? null,
          summary: isActiveTrip
            ? `Active trip details edited (${changedKeys.join(', ') || 'details'})`
            : `Trip details edited (${changedKeys.join(', ') || 'details'})`,
          reason: auditReason,
          metadata: {
            changes,
            tripStatus: existing.status,
            activeEdit: isActiveTrip,
            ...(driverMessage ? { driverMessage } : {}),
          },
          ...(tx ? { tx } : {}),
        };
        if (tx) {
          await this.activityLogger.record(logInput);
        } else {
          await this.activityLogger.recordSafe(logInput);
        }
      }

      if (changes.driverId) {
        const driverLogInput = {
          tripId: updatedTrip.id,
          eventType: 'DRIVER_REASSIGNED' as const,
          actorType: 'ADMIN' as const,
          actorUserId: editorAdminId,
          actorRole: actor?.role ?? null,
          fromDriverId: existing.driverId,
          toDriverId: updatedTrip.driverId,
          summary: isActiveTrip
            ? 'Driver reassigned during active trip edit'
            : 'Driver changed during pre-start trip edit',
          reason: auditReason,
          ...(tx ? { tx } : {}),
        };
        if (tx) {
          await this.activityLogger.record(driverLogInput);
        } else {
          await this.activityLogger.recordSafe(driverLogInput);
        }
      }
    };

    const updated =
      this.activityLogger !== noopTripActivityLogger
        ? await this.repo.applyPreStartTripEdit(tripId, dto, nextAuditLog, async (tx, committed) => {
            loggedInTx = true;
            await recordActivities(tx, committed);
          })
        : await this.repo.applyPreStartTripEdit(tripId, dto, nextAuditLog);

    if (!loggedInTx && (changedKeys.length > 0 || auditReason)) {
      await recordActivities(undefined, updated);
    }

    await this.notifyConcernedParties(
      existing,
      updated,
      changedKeys,
      editorAdminId,
      isActiveTrip,
      auditReason,
      driverMessage,
    );

    return updated;
  }

  private collectDiff(
    existing: PreStartTripRecord,
    dto: EditPreStartTripDto,
  ): Record<string, { from: unknown; to: unknown }> {
    const changes: Record<string, { from: unknown; to: unknown }> = {};
    if (dto.driverId !== undefined && dto.driverId !== existing.driverId) {
      changes.driverId = { from: existing.driverId, to: dto.driverId };
    }
    if (dto.scheduledAt !== undefined) {
      const nextIso = dto.scheduledAt.toISOString();
      const prevIso = existing.scheduledAt.toISOString();
      if (nextIso !== prevIso) changes.scheduledAt = { from: prevIso, to: nextIso };
    }
    if (dto.vehicleNeeded !== undefined && dto.vehicleNeeded !== existing.route?.vehicleNeeded) {
      changes.vehicleNeeded = { from: existing.route?.vehicleNeeded ?? null, to: dto.vehicleNeeded };
    }
    if (dto.pickupAddress !== undefined && dto.pickupAddress !== existing.route?.pickupAddress) {
      changes.pickupAddress = { from: existing.route?.pickupAddress ?? null, to: dto.pickupAddress };
    }
    if (dto.dropAddress !== undefined && dto.dropAddress !== existing.route?.dropAddress) {
      changes.dropAddress = { from: existing.route?.dropAddress ?? null, to: dto.dropAddress };
    }
    if (dto.pickupRegionId !== undefined && dto.pickupRegionId !== (existing.pickupRegionId ?? null)) {
      changes.pickupRegionId = { from: existing.pickupRegionId ?? null, to: dto.pickupRegionId };
    }
    if (dto.contactName !== undefined && dto.contactName !== (existing.contact?.contactName ?? existing.b2cDetail?.customerName ?? null)) {
      changes.contactName = {
        from: existing.contact?.contactName ?? existing.b2cDetail?.customerName ?? null,
        to: dto.contactName,
      };
    }
    if (dto.contactPhone !== undefined && dto.contactPhone !== (existing.contact?.contactPhone ?? existing.b2cDetail?.customerPhone ?? null)) {
      changes.contactPhone = {
        from: existing.contact?.contactPhone ?? existing.b2cDetail?.customerPhone ?? null,
        to: dto.contactPhone,
      };
    }
    if (
      dto.customerEmail !== undefined &&
      existing.b2cDetail &&
      dto.customerEmail !== (existing.b2cDetail.customerEmail ?? null)
    ) {
      changes.customerEmail = { from: existing.b2cDetail.customerEmail ?? null, to: dto.customerEmail };
    }
    if (
      dto.extraContactPhone !== undefined &&
      existing.b2cDetail &&
      dto.extraContactPhone !== (existing.b2cDetail.extraContactPhone ?? null)
    ) {
      changes.extraContactPhone = {
        from: existing.b2cDetail.extraContactPhone ?? null,
        to: dto.extraContactPhone,
      };
    }
    if (dto.notes !== undefined && dto.notes !== existing.notes) {
      changes.notes = { from: existing.notes, to: dto.notes };
    }
    if (dto.company !== undefined && dto.company !== existing.company) {
      changes.company = { from: existing.company ?? null, to: dto.company };
    }
    if (dto.otpRequired !== undefined && dto.otpRequired !== existing.otpRequired) {
      changes.otpRequired = { from: existing.otpRequired ?? true, to: dto.otpRequired };
    }
    if (dto.driverMessage?.trim()) {
      changes.driverMessage = { from: null, to: dto.driverMessage.trim() };
    }
    return changes;
  }

  private async notifyConcernedParties(
    before: PreStartTripRecord,
    after: PreStartTripRecord,
    changedFields: string[],
    editorAdminId: string,
    isActiveTrip: boolean,
    auditReason: string | null,
    driverMessage: string | null,
  ): Promise<void> {
    const summary = changedFields.length > 0 ? changedFields.join(', ') : 'trip details';
    const noteSuffix = driverMessage
      ? ` Message: ${driverMessage}`
      : auditReason
        ? ` Note: ${auditReason}`
        : '';
    const notificationType = isActiveTrip ? 'TRIP_ACTIVE_EDITED' : 'TRIP_PRESTART_EDITED';
    const driverData: Record<string, string> = {
      tripId: after.id,
      tripCode: after.code,
      tripStatus: after.status,
      changedFields: summary,
      ...(auditReason ? { reason: auditReason } : {}),
      ...(driverMessage ? { driverMessage } : {}),
    };

    const tasks: Array<Promise<unknown>> = [
      this.notificationService.sendToDriver({
        driverId: after.driverId,
        title: isActiveTrip ? 'Active Trip Updated' : 'Trip Updated Before Start',
        body: `Trip ${after.code} was updated (${summary}).${noteSuffix}`,
        type: notificationType,
        data: driverData,
      }),
    ];

    if (before.driverId !== after.driverId) {
      tasks.push(
        this.notificationService.sendToDriver({
          driverId: before.driverId,
          title: 'Trip Reassigned',
          body: `Trip ${after.code} has been reassigned to another driver.${noteSuffix}`,
          type: 'TRIP_REASSIGNED',
          data: { tripId: after.id, tripCode: after.code },
        }),
      );
    }

    if (after.companyId) {
      tasks.push(
        this.notificationService.sendToCompany({
          companyId: after.companyId,
          title: 'Trip Details Updated',
          body: `${isActiveTrip ? 'Active trip' : 'Pre-start'} update on trip ${after.code} (${summary}).`,
          type: notificationType,
          data: {
            tripId: after.id,
            tripCode: after.code,
            ...(after.orderId ? { orderId: after.orderId } : {}),
            changedFields: summary,
          },
        }),
      );
    }

    if (this.repo.findReviewerAdminUserIds && typeof this.notificationService.sendToAdmin === 'function') {
      try {
        const adminIds = await this.repo.findReviewerAdminUserIds(editorAdminId);
        for (const userId of adminIds) {
          tasks.push(
            this.notificationService.sendToAdmin({
              userId,
              title: isActiveTrip ? 'Active Trip Edited' : 'Trip Edited Before Start',
              body: `Trip ${after.code} was updated (${summary}).`,
              type: notificationType,
              data: { tripId: after.id, tripCode: after.code, changedFields: summary },
            }),
          );
        }
      } catch (err) {
        logger.warn({ err, tripId: after.id }, 'Failed to resolve admin recipients for trip edit alert');
      }
    }

    const results = await Promise.allSettled(tasks);
    for (const res of results) {
      if (res.status === 'rejected') {
        logger.warn({ err: res.reason, tripId: after.id }, 'Failed to send trip edit notification');
      }
    }
  }
}
