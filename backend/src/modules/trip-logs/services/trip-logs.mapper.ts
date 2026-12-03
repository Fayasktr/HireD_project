import type { TripActivityEventType } from '@shared/ports/trip-activity-logger.port';
import type {
  TripActivityCategory,
  TripActivityLogItemDto,
  TripActivityLogRow,
  TripLegacyAuditSource,
} from '../types/trip-logs.types';

const EVENT_CATEGORY_MAP: Record<TripActivityEventType, TripActivityCategory> = {
  TRIP_CREATED: 'DISPATCH',
  DRIVER_ASSIGNED: 'ASSIGNMENT',
  DRIVER_REASSIGNED: 'ASSIGNMENT',
  TRIP_EDITED: 'EDIT',
  TRIP_STARTED: 'EXECUTION',
  TRIP_LEG_STARTED: 'EXECUTION',
  TRIP_LEG_CLOSED: 'EXECUTION',
  TRIP_CLOSED: 'EXECUTION',
  TRIP_CANCELLED: 'ISSUE',
  ADMIN_CLOSED: 'EXECUTION',
  CONCERN_RAISED: 'ISSUE',
  CONCERN_APPROVED: 'ISSUE',
  CONCERN_REJECTED: 'ISSUE',
  VEHICLE_REPLACED: 'ISSUE',
  ODOMETER_EXPLANATION_SUBMITTED: 'EXECUTION',
  ODOMETER_DISCREPANCY_RESOLVED: 'EDIT',
  BACKDATED_APPROVED: 'APPROVAL',
  BACKDATED_REJECTED: 'APPROVAL',
  OUTSOURCED_SHARE_UPDATED: 'FINANCIAL',
  PAYOUT_UPDATED: 'FINANCIAL',
};

const SENSITIVE_PRICE_KEYS = new Set([
  'outsourcedAmount',
  'previousAmount',
  'newAmount',
  'tripAmount',
  'amount',
  'driverShareAmount',
  'companyShareAmount',
  'walletCreditAmount',
]);

export function mapEventToCategory(eventType: TripActivityEventType): TripActivityCategory {
  return EVENT_CATEGORY_MAP[eventType];
}

export function getEventTypesForCategory(category: TripActivityCategory): TripActivityEventType[] {
  return (Object.entries(EVENT_CATEGORY_MAP) as Array<[TripActivityEventType, TripActivityCategory]>)
    .filter(([, cat]) => cat === category)
    .map(([evt]) => evt);
}

function redactObjectPrices(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(redactObjectPrices);
  }
  if (value && typeof value === 'object') {
    const result: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      if (SENSITIVE_PRICE_KEYS.has(key)) {
        if (val && typeof val === 'object' && !Array.isArray(val) && ('from' in val || 'to' in val)) {
          result[key] = { from: '[Restricted]', to: '[Restricted]' };
        } else {
          result[key] = '[Restricted]';
        }
      } else {
        result[key] = redactObjectPrices(val);
      }
    }
    return result;
  }
  return value;
}

export function applyPriceMasking(
  item: TripActivityLogItemDto,
  canViewPrices: boolean,
): TripActivityLogItemDto {
  if (canViewPrices) return item;

  const changes = item.metadata?.changes as Record<string, unknown> | undefined;
  const isFinancialEvent =
    item.eventType === 'OUTSOURCED_SHARE_UPDATED' ||
    item.eventType === 'PAYOUT_UPDATED' ||
    Boolean(item.metadata?.amountEdited) ||
    Boolean(changes && 'tripAmount' in changes);

  const maskedSummary = isFinancialEvent
    ? item.summary.replace(/₹\s?[\d,]+(?:\.\d{1,2})?/g, '₹[Restricted]')
    : item.summary;

  return {
    ...item,
    summary: maskedSummary,
    metadata: redactObjectPrices(item.metadata) as Record<string, unknown>,
  };
}

export function mapRowToDto(row: TripActivityLogRow): TripActivityLogItemDto {
  const actorName = row.actorName ?? row.actorUser?.fullName ?? null;
  const actorRole = row.actorRole ?? row.actorUser?.admin?.role ?? null;

  return {
    id: row.id,
    tripId: row.tripId,
    tripCode: row.trip.code,
    company: row.trip.company,
    pickupRegionId: row.trip.pickupRegionId,
    eventType: row.eventType,
    category: mapEventToCategory(row.eventType),
    actor: {
      type: row.actorType,
      userId: row.actorUserId,
      name: actorName,
      role: actorRole,
    },
    fromDriver: row.fromDriver
      ? {
          id: row.fromDriver.id,
          driverCode: row.fromDriver.driverCode,
          fullName: row.fromDriver.user.fullName,
          phone: row.fromDriver.user.phone,
        }
      : null,
    toDriver: row.toDriver
      ? {
          id: row.toDriver.id,
          driverCode: row.toDriver.driverCode,
          fullName: row.toDriver.user.fullName,
          phone: row.toDriver.user.phone,
        }
      : null,
    summary: row.summary,
    reason: row.reason,
    metadata:
      row.metadata && typeof row.metadata === 'object' && !Array.isArray(row.metadata)
        ? (row.metadata as Record<string, unknown>)
        : {},
    isSynthesized: false,
    createdAt: row.createdAt.toISOString(),
  };
}

// synthesize baseline timeline entries for historical trips created before trip_activity_logs existed
export function synthesizeLegacyTripLogs(
  trip: TripLegacyAuditSource,
  existingLogs: TripActivityLogItemDto[],
): TripActivityLogItemDto[] {
  const hasEvent = (type: TripActivityEventType) => existingLogs.some((l) => l.eventType === type);
  const synthesized: TripActivityLogItemDto[] = [];

  if (!hasEvent('TRIP_CREATED')) {
    synthesized.push({
      id: `synth-${trip.id}-created`,
      tripId: trip.id,
      tripCode: trip.code,
      company: trip.company,
      pickupRegionId: trip.pickupRegionId,
      eventType: 'TRIP_CREATED',
      category: 'DISPATCH',
      actor: {
        type: trip.creatorAdmin ? 'ADMIN' : 'SYSTEM',
        userId: trip.creatorAdmin?.userId ?? null,
        name: trip.creatorAdmin?.user.fullName ?? 'System / Dispatch',
        role: trip.creatorAdmin?.role ?? null,
      },
      fromDriver: null,
      toDriver: trip.driver
        ? {
            id: trip.driver.id,
            driverCode: trip.driver.driverCode,
            fullName: trip.driver.user.fullName,
            phone: trip.driver.user.phone,
          }
        : null,
      summary: trip.isBackdated ? `Backdated trip ${trip.code} created` : `Trip ${trip.code} created`,
      reason: null,
      metadata: { legacySynthesized: true },
      isSynthesized: true,
      createdAt: trip.createdAt.toISOString(),
    });
  }

  if (trip.execution?.startedAt && !hasEvent('TRIP_STARTED')) {
    synthesized.push({
      id: `synth-${trip.id}-started`,
      tripId: trip.id,
      tripCode: trip.code,
      company: trip.company,
      pickupRegionId: trip.pickupRegionId,
      eventType: 'TRIP_STARTED',
      category: 'EXECUTION',
      actor: {
        type: 'DRIVER',
        userId: null,
        name: trip.driver?.user.fullName ?? 'Driver',
        role: 'DRIVER',
      },
      fromDriver: null,
      toDriver: trip.driver
        ? {
            id: trip.driver.id,
            driverCode: trip.driver.driverCode,
            fullName: trip.driver.user.fullName,
            phone: trip.driver.user.phone,
          }
        : null,
      summary: 'Driver started trip',
      reason: null,
      metadata: {
        legacySynthesized: true,
        ...(trip.execution.startOdometerReading != null
          ? { startOdometerReading: Number(trip.execution.startOdometerReading) }
          : {}),
      },
      isSynthesized: true,
      createdAt: trip.execution.startedAt.toISOString(),
    });
  }

  const endedAt = trip.execution?.completedAt ?? trip.execution?.endedAt ?? trip.closure?.closureNotedAt;
  if (endedAt && !hasEvent('TRIP_CLOSED') && !hasEvent('ADMIN_CLOSED') && !hasEvent('TRIP_CANCELLED')) {
    const isCancelled = trip.status === 'CANCELLED' || trip.closure?.outcome === 'CANCELLED';
    const isAdminClosed = trip.closure?.closedBy === 'ADMIN';
    const eventType: TripActivityEventType = isCancelled
      ? 'TRIP_CANCELLED'
      : isAdminClosed
        ? 'ADMIN_CLOSED'
        : 'TRIP_CLOSED';
    synthesized.push({
      id: `synth-${trip.id}-closed`,
      tripId: trip.id,
      tripCode: trip.code,
      company: trip.company,
      pickupRegionId: trip.pickupRegionId,
      eventType,
      category: mapEventToCategory(eventType),
      actor: {
        type: isAdminClosed ? 'ADMIN' : 'DRIVER',
        userId: null,
        name: isAdminClosed ? 'Admin' : (trip.driver?.user.fullName ?? 'Driver'),
        role: isAdminClosed ? 'ADMIN' : 'DRIVER',
      },
      fromDriver: null,
      toDriver: null,
      summary: isCancelled ? 'Trip cancelled' : isAdminClosed ? 'Trip closed by admin' : 'Driver closed trip',
      reason: trip.closure?.closureNote ?? null,
      metadata: { legacySynthesized: true },
      isSynthesized: true,
      createdAt: endedAt.toISOString(),
    });
  }

  if (existingLogs.length === 0 && Array.isArray(trip.editAuditLog)) {
    trip.editAuditLog.forEach((entry, idx) => {
      if (!entry || typeof entry !== 'object') return;
      const rec = entry as Record<string, unknown>;
      const editedAt =
        typeof rec.editedAt === 'string'
          ? rec.editedAt
          : typeof rec.timestamp === 'string'
            ? rec.timestamp
            : trip.createdAt.toISOString();
      const eventType: TripActivityEventType =
        rec.action === 'OUTSOURCED_SHARE_ADJUSTED' ? 'OUTSOURCED_SHARE_UPDATED' : 'TRIP_EDITED';
      synthesized.push({
        id: `synth-${trip.id}-edit-${idx}`,
        tripId: trip.id,
        tripCode: trip.code,
        company: trip.company,
        pickupRegionId: trip.pickupRegionId,
        eventType,
        category: mapEventToCategory(eventType),
        actor: {
          type: 'ADMIN',
          userId: typeof rec.editedByAdminId === 'string' ? rec.editedByAdminId : null,
          name: 'Staff Member',
          role: null,
        },
        fromDriver: null,
        toDriver: null,
        summary:
          eventType === 'OUTSOURCED_SHARE_UPDATED'
            ? `Outsourced share updated${rec.newAmount ? ` to ₹${rec.newAmount}` : ''}`
            : 'Trip details updated',
        reason: typeof rec.reason === 'string' ? rec.reason : null,
        metadata: rec,
        isSynthesized: true,
        createdAt: editedAt,
      });
    });
  }

  return [...synthesized, ...existingLogs].sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
  );
}
