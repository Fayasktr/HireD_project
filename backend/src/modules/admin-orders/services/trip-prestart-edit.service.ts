import { INotificationService } from '@modules/notifications/index.js';
import {
  ITripActivityLogger,
  noopTripActivityLogger,
} from '@shared/ports/trip-activity-logger.port.js';
import { ConflictError, NotFoundError } from '@shared/errors/app.error.js';
import { logger } from '@shared/utils/logger.util.js';
import {
  EditPreStartTripDto,
  IAdminOrdersRepository,
  PreStartTripRecord,
  TripEditAuditEntry,
} from '../types/admin-orders.types.js';
import { OrderDispatchService } from './order-dispatch.service.js';

export const PRESTART_EDIT_LOCKED_MESSAGE = 'Trip in Progress — Edits Locked';

// pre-start trip editing with hard lock once driver starts trip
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
  ): Promise<PreStartTripRecord> {
    if (!this.repo.findPreStartTripById || !this.repo.applyPreStartTripEdit) {
      throw new Error('Pre-start trip edit repository methods are not configured');
    }

    const existing = await this.repo.findPreStartTripById(tripId);
    if (!existing) {
      throw new NotFoundError('Trip', tripId);
    }

    if (existing.status !== 'ASSIGNED') {
      throw new ConflictError(PRESTART_EDIT_LOCKED_MESSAGE);
    }

    // validate replacement driver if changed
    if (dto.driverId && dto.driverId !== existing.driverId) {
      await this.dispatch.validateCandidateDriver(
        dto.driverId,
        dto.scheduledAt ?? existing.scheduledAt,
        {
          isReplacement: true,
          excludeTripId: existing.id,
          opsOverrideConfirm: dto.opsOverrideConfirm,
        },
      );
    }

    const changes = this.collectDiff(existing, dto);
    const auditEntry: TripEditAuditEntry = {
      editedByAdminId: editorAdminId,
      editedAt: new Date().toISOString(),
      changes,
    };

    const updated = await this.repo.applyPreStartTripEdit(tripId, dto, [
      ...existing.editAuditLog,
      auditEntry,
    ]);

    await this.notifyConcernedParties(existing, updated, Object.keys(changes));

    const changedKeys = Object.keys(changes);
    if (changedKeys.length > 0) {
      await this.activityLogger.recordSafe({
        tripId: updated.id,
        eventType: 'TRIP_EDITED',
        actorType: 'ADMIN',
        actorUserId: editorAdminId,
        summary: `Trip details edited (${changedKeys.join(', ')})`,
        metadata: { changes },
      });
    }

    if (changes.driverId) {
      await this.activityLogger.recordSafe({
        tripId: updated.id,
        eventType: 'DRIVER_REASSIGNED',
        actorType: 'ADMIN',
        actorUserId: editorAdminId,
        fromDriverId: existing.driverId,
        toDriverId: updated.driverId,
        summary: 'Driver changed during pre-start trip edit',
      });
    }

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
    if (dto.notes !== undefined && dto.notes !== existing.notes) {
      changes.notes = { from: existing.notes, to: dto.notes };
    }
    return changes;
  }

  private async notifyConcernedParties(
    before: PreStartTripRecord,
    after: PreStartTripRecord,
    changedFields: string[],
  ): Promise<void> {
    const summary = changedFields.length > 0 ? changedFields.join(', ') : 'trip details';
    const tasks: Array<Promise<unknown>> = [
      this.notificationService.sendToDriver({
        driverId: after.driverId,
        title: 'Trip Updated Before Start',
        body: `Trip ${after.code} was updated (${summary}). Please review the latest details.`,
        type: 'TRIP_PRESTART_EDITED',
        data: { tripId: after.id, tripCode: after.code, changedFields: summary },
      }),
    ];

    if (before.driverId !== after.driverId) {
      tasks.push(
        this.notificationService.sendToDriver({
          driverId: before.driverId,
          title: 'Trip Reassigned',
          body: `Trip ${after.code} has been reassigned to another driver.`,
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
          body: `Pre-start update on trip ${after.code} (${summary}).`,
          type: 'TRIP_PRESTART_EDITED',
          data: { tripId: after.id, tripCode: after.code, changedFields: summary },
        }),
      );
    }

    const results = await Promise.allSettled(tasks);
    for (const res of results) {
      if (res.status === 'rejected') {
        logger.warn({ err: res.reason, tripId: after.id }, 'Failed to send pre-start trip edit notification');
      }
    }
  }
}
