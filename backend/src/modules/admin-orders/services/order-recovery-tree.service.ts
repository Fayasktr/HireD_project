import { NotFoundError } from '@shared/errors/app.error';
import { TripOutcome, TripStatus } from '@prisma/client';
import { ADMIN_ORDERS_ERRORS } from '../constants/admin-orders.constants';
import {
  IAdminOrdersRepository,
  OrderRecoveryTreeDbTripRecord,
  OrderRecoveryTreeResponseDto,
  RecoveryResolutionStatus,
  RecoveryTimelineEventDto,
  RecoveryTreeConcernDto,
  RecoveryTreeInterruptionDto,
  RecoveryTreeNodeDto,
} from '../types/admin-orders.types';

function safeIso(d: unknown): string {
  if (d instanceof Date) return d.toISOString();
  if (typeof d === 'string' && d.length > 0) {
    const parsed = new Date(d);
    if (!isNaN(parsed.getTime())) return parsed.toISOString();
  }
  return new Date().toISOString();
}

function toCoordinates(lat: number | null | undefined, lng: number | null | undefined) {
  return lat !== null && lng !== null && lat !== undefined && lng !== undefined
    ? { latitude: Number(lat), longitude: Number(lng) }
    : null;
}

function isInterruptedTrip(trip: OrderRecoveryTreeDbTripRecord): boolean {
  return (
    trip.status === TripStatus.INTERRUPTED ||
    trip.outcome === TripOutcome.INTERRUPTED ||
    Boolean(trip.interruptedAt) ||
    Boolean(trip.interruptionReason)
  );
}

function buildInterruptionDto(trip: OrderRecoveryTreeDbTripRecord): RecoveryTreeInterruptionDto | null {
  if (!isInterruptedTrip(trip)) return null;
  return {
    interruptedAt: trip.interruptedAt ? safeIso(trip.interruptedAt) : (trip.endedAt ? safeIso(trip.endedAt) : null),
    reason: trip.interruptionReason ?? null,
    requiresRescueDriver: Boolean(trip.requiresRescueDriver),
    strandedCoordinates: toCoordinates(trip.strandedLatitude, trip.strandedLongitude),
    dispositionCode: trip.dispositionCode ?? null,
    cargoStatus: trip.cargoStatus ?? null,
  };
}

export class OrderRecoveryTreeService {
  constructor(private readonly repo: Pick<IAdminOrdersRepository, 'findOrderRecoveryTree'>) {}

  // build recursive recovery tree and operational timeline
  public async getOrderRecoveryTree(orderId: string, regionIds?: string[]): Promise<OrderRecoveryTreeResponseDto> {
    const record = regionIds
      ? await this.repo.findOrderRecoveryTree(orderId, regionIds)
      : await this.repo.findOrderRecoveryTree(orderId);
    if (!record) {
      throw new NotFoundError(ADMIN_ORDERS_ERRORS.ORDER_NOT_FOUND);
    }

    const pickupCoords = toCoordinates(record.pickupLatitude, record.pickupLongitude);

    if (!record.rootTrip || record.allTrips.length === 0) {
      return {
        orderId: record.id,
        orderCode: record.code,
        orderStatus: record.status,
        companyName: record.company?.companyName ?? null,
        pickupAddress: record.pickupAddress ?? null,
        dropAddress: record.dropAddress ?? null,
        totalTrips: 0,
        totalInterruptions: 0,
        hasActiveRescue: false,
        isRecovered: false,
        resolutionStatus: 'UNINTERRUPTED',
        finalDeliveryTripCode: null,
        visualProgression: 'No trips dispatched for this order',
        summary: 'No trips dispatched for this order',
        rootTrip: null,
        timeline: [
          {
            type: 'ORDER_CREATED',
            timestamp: safeIso(record.createdAt),
            tripCode: null,
            description: `Order ${record.code} registered in system`,
            metadata: { orderCode: record.code, status: record.status },
            coordinates: pickupCoords,
          },
        ],
      };
    }

    const childrenMap = new Map<string, OrderRecoveryTreeDbTripRecord[]>();
    for (const trip of record.allTrips) {
      if (trip.parentTripId) {
        const list = childrenMap.get(trip.parentTripId) || [];
        list.push(trip);
        childrenMap.set(trip.parentTripId, list);
      }
    }

    const buildNode = (
      trip: OrderRecoveryTreeDbTripRecord,
      visited: Set<string> = new Set<string>()
    ): RecoveryTreeNodeDto => {
      const nextVisited = new Set(visited);
      nextVisited.add(trip.id);

      const children = (childrenMap.get(trip.id) || [])
        .filter((child) => !nextVisited.has(child.id))
        .sort((a, b) => new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime());

      const concerns: RecoveryTreeConcernDto[] = (trip.concerns || []).map((c) => ({
        id: c.id,
        type: c.type,
        reason: c.reason,
        description: c.description,
        status: c.status,
        createdAt: safeIso(c.createdAt),
        coordinates: toCoordinates(c.latitude, c.longitude),
      }));

      return {
        tripId: trip.id,
        tripCode: trip.code,
        status: trip.status,
        outcome: trip.outcome ?? null,
        isRescueTrip: Boolean(trip.parentTripId),
        parentTripId: trip.parentTripId ?? null,
        driver: {
          id: trip.driver.id,
          driverCode: trip.driver.driverCode,
          fullName: trip.driver.fullName,
          phone: trip.driver.phone,
          vehicleNumber: trip.driver.vehicleNumber ?? null,
        },
        scheduledAt: safeIso(trip.scheduledAt),
        startedAt: trip.startedAt ? safeIso(trip.startedAt) : null,
        endedAt: trip.endedAt ? safeIso(trip.endedAt) : (trip.completedAt ? safeIso(trip.completedAt) : null),
        interruption: buildInterruptionDto(trip),
        concerns,
        childRescueTrips: children.map((child) => buildNode(child, nextVisited)),
      };
    };

    const rootTreeNode = buildNode(record.rootTrip);
    const totalTrips = record.allTrips.length;
    const totalInterruptions = record.allTrips.filter(isInterruptedTrip).length;

    const completedTrips = record.allTrips
      .filter((t) => t.status === 'CLOSED' || t.outcome === 'COMPLETED')
      .sort((a, b) => new Date(b.completedAt ?? b.endedAt ?? b.scheduledAt).getTime() - new Date(a.completedAt ?? a.endedAt ?? a.scheduledAt).getTime());

    const finalDeliveryTripCode = completedTrips[0]?.code ?? null;

    const hasActiveRescue =
      completedTrips.length === 0 &&
      (record.allTrips.some((t) => Boolean(t.parentTripId) && (t.status === 'ASSIGNED' || t.status === 'ONGOING')) ||
        record.allTrips.some(
          (t) =>
            t.status === 'INTERRUPTED' &&
            Boolean(t.requiresRescueDriver) &&
            !record.allTrips.some(
              (c) =>
                c.parentTripId === t.id &&
                (c.status === 'CLOSED' || c.outcome === 'COMPLETED' || c.status === 'ASSIGNED' || c.status === 'ONGOING')
            )
        ));

    const failedTrips = record.allTrips.filter((t) => t.status === 'FAILED' || t.outcome === 'FAILED');
    const cancelledTrips = record.allTrips.filter((t) => t.status === 'CANCELLED' || t.outcome === 'CANCELLED');

    let resolutionStatus: RecoveryResolutionStatus;
    let isRecovered = false;
    if (completedTrips.length > 0) {
      resolutionStatus = totalInterruptions > 0 ? 'RECOVERED' : 'UNINTERRUPTED';
      isRecovered = totalInterruptions > 0;
    } else if (hasActiveRescue) {
      resolutionStatus = 'IN_RESCUE';
    } else if (failedTrips.length > 0) {
      resolutionStatus = 'FAILED';
    } else if (cancelledTrips.length > 0) {
      resolutionStatus = 'CANCELLED';
    } else if (totalInterruptions > 0) {
      resolutionStatus = 'IN_RESCUE';
    } else {
      resolutionStatus = 'UNINTERRUPTED';
    }

    const timeline: RecoveryTimelineEventDto[] = [
      {
        type: 'ORDER_CREATED',
        timestamp: safeIso(record.createdAt),
        tripCode: null,
        description: `Order ${record.code} registered in system`,
        metadata: { orderCode: record.code, status: record.status },
        coordinates: pickupCoords,
      },
    ];

    for (const trip of record.allTrips) {
      timeline.push({
        type: 'TRIP_DISPATCHED',
        timestamp: safeIso(trip.scheduledAt),
        tripCode: trip.code,
        description: trip.parentTripId
          ? `Rescue trip ${trip.code} dispatched to driver ${trip.driver.fullName} (${trip.driver.driverCode})`
          : `Initial trip ${trip.code} dispatched to driver ${trip.driver.fullName} (${trip.driver.driverCode})`,
        metadata: {
          tripCode: trip.code,
          driverId: trip.driver.id,
          driverName: trip.driver.fullName,
          driverCode: trip.driver.driverCode,
          isRescueTrip: Boolean(trip.parentTripId),
        },
        coordinates: pickupCoords,
      });

      if (trip.startedAt) {
        timeline.push({
          type: 'TRIP_STARTED',
          timestamp: safeIso(trip.startedAt),
          tripCode: trip.code,
          description: `Trip ${trip.code} started by driver ${trip.driver.fullName}`,
          metadata: { tripCode: trip.code },
          coordinates: toCoordinates(trip.startLatitude, trip.startLongitude),
        });
      }

      for (const concern of trip.concerns ?? []) {
        timeline.push({
          type: 'CONCERN_RAISED',
          timestamp: safeIso(concern.createdAt),
          tripCode: trip.code,
          description: `Concern reported on trip ${trip.code}: ${concern.reason} - ${concern.description}`,
          metadata: {
            concernId: concern.id,
            type: concern.type,
            reason: concern.reason,
            status: concern.status,
          },
          coordinates: toCoordinates(concern.latitude, concern.longitude),
        });
      }

      if (isInterruptedTrip(trip)) {
        timeline.push({
          type: 'TRIP_INTERRUPTED',
          timestamp: trip.interruptedAt ? safeIso(trip.interruptedAt) : (trip.endedAt ? safeIso(trip.endedAt) : safeIso(trip.scheduledAt)),
          tripCode: trip.code,
          description: `Trip ${trip.code} interrupted: ${trip.interruptionReason || 'Operational breakdown'}`,
          metadata: {
            tripCode: trip.code,
            reason: trip.interruptionReason,
            requiresRescueDriver: Boolean(trip.requiresRescueDriver),
            dispositionCode: trip.dispositionCode,
            cargoStatus: trip.cargoStatus,
          },
          coordinates: toCoordinates(trip.strandedLatitude, trip.strandedLongitude),
        });
      }

      if (trip.status === 'CLOSED' || trip.outcome === 'COMPLETED' || trip.completedAt) {
        timeline.push({
          type: 'TRIP_COMPLETED',
          timestamp: trip.completedAt ? safeIso(trip.completedAt) : (trip.endedAt ? safeIso(trip.endedAt) : safeIso(trip.scheduledAt)),
          tripCode: trip.code,
          description: `Trip ${trip.code} successfully completed delivery`,
          metadata: { tripCode: trip.code, outcome: trip.outcome ?? 'COMPLETED' },
          coordinates: toCoordinates(trip.endLatitude, trip.endLongitude),
        });
      }

      if (trip.status === 'FAILED' || trip.outcome === 'FAILED') {
        timeline.push({
          type: 'TRIP_FAILED',
          timestamp: trip.endedAt ? safeIso(trip.endedAt) : (trip.interruptedAt ? safeIso(trip.interruptedAt) : safeIso(trip.scheduledAt)),
          tripCode: trip.code,
          description: `Trip ${trip.code} failed: ${trip.closureNote || trip.interruptionReason || 'Unrecoverable cargo or transport failure'}`,
          metadata: {
            tripCode: trip.code,
            dispositionCode: trip.dispositionCode,
            cargoStatus: trip.cargoStatus,
          },
          coordinates: toCoordinates(trip.strandedLatitude, trip.strandedLongitude),
        });
      }

      if (trip.status === 'CANCELLED' || trip.outcome === 'CANCELLED') {
        timeline.push({
          type: 'TRIP_CANCELLED',
          timestamp: trip.endedAt ? safeIso(trip.endedAt) : safeIso(trip.scheduledAt),
          tripCode: trip.code,
          description: `Trip ${trip.code} cancelled (${trip.status})`,
          metadata: { tripCode: trip.code, dispositionCode: trip.dispositionCode },
          coordinates: null,
        });
      }
    }

    timeline.sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());

    const visualProgression = [...record.allTrips]
      .sort((a, b) => new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime())
      .map((t) => `${t.parentTripId ? '[RESCUE] ' : ''}${t.code} (${t.outcome || t.status})`)
      .join(' -> ');

    const summary =
      resolutionStatus === 'UNINTERRUPTED'
        ? `Order executed without interruption by trip ${record.rootTrip.code} (${record.rootTrip.status}).`
        : resolutionStatus === 'RECOVERED'
          ? `Order successfully recovered after ${totalInterruptions} interruption(s). Final delivery completed by rescue trip ${finalDeliveryTripCode}.`
          : resolutionStatus === 'IN_RESCUE'
            ? `Order is currently undergoing active recovery (${totalInterruptions} interruption(s)). Active rescue operations in progress.`
            : resolutionStatus === 'FAILED'
              ? `Order recovery failed after ${totalInterruptions} interruption(s). Delivery could not be fulfilled.`
              : `Order delivery was cancelled during recovery lifecycle (${totalInterruptions} interruption(s)).`;

    return {
      orderId: record.id,
      orderCode: record.code,
      orderStatus: record.status,
      companyName: record.company?.companyName ?? null,
      pickupAddress: record.pickupAddress ?? null,
      dropAddress: record.dropAddress ?? null,
      totalTrips,
      totalInterruptions,
      hasActiveRescue,
      isRecovered,
      resolutionStatus,
      finalDeliveryTripCode,
      visualProgression,
      summary,
      rootTrip: rootTreeNode,
      timeline,
    };
  }
}
