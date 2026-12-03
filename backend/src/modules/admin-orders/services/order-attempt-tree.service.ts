import { NotFoundError } from '@shared/errors/app.error';
import { ADMIN_ORDERS_ERRORS } from '../constants/admin-orders.constants';
import {
  IAdminOrdersRepository,
  OrderAttemptEventDto,
  OrderAttemptTreeResponseDto,
  OrderExecutionAttemptNodeDto,
} from '../types/admin-orders.types';

const VEHICLE_REPLACED_REGEX = /\[([^\]]+)\]\s*Vehicle replaced from (.+?) to ([^(]+) \(([^)]+)\)\.\s*Reason:\s*(.+?)\.\s*Stranded coordinates:\s*\(([-\d.]+),\s*([-\d.]+)\)/i;
const DRIVER_REASSIGNED_REGEX = /\[([^\]]+)\]\s*(?:Driver\s+reassigned|Reassigned)\s+from\s+driver\s+([^\s]+)\s+to\s+([^\s.]+)\.?\s*(?:Reason:\s*(.+))?/i;
const INTERRUPTED_REGEX = /\[([^\]]+)\]\s*(?:Trip\s+interrupted|INTERRUPTED|Interrupted):\s*(.+)/i;

function safeIsoDate(input: unknown, fallback: Date | string): string {
  if (input !== null && input !== undefined && input !== '') {
    const d = new Date(input as any);
    if (!isNaN(d.getTime())) return d.toISOString();
  }
  return new Date(fallback).toISOString();
}

function parseCoordinates(latStr?: string, lngStr?: string): { latitude: number; longitude: number } | null {
  if (!latStr || !lngStr) return null;
  const lat = parseFloat(latStr);
  const lng = parseFloat(lngStr);
  return isNaN(lat) || isNaN(lng) ? null : { latitude: lat, longitude: lng };
}

function toCoordinates(lat: number | null | undefined, lng: number | null | undefined) {
  return lat !== null && lng !== null && lat !== undefined && lng !== undefined
    ? { latitude: Number(lat), longitude: Number(lng) }
    : null;
}

export class OrderAttemptTreeService {
  constructor(private readonly repo: IAdminOrdersRepository) {}

  // build chronological execution attempt tree for an order
  public async getOrderAttemptTree(orderId: string): Promise<OrderAttemptTreeResponseDto> {
    const record = await this.repo.findOrderAttemptTree(orderId);
    if (!record) {
      throw new NotFoundError(ADMIN_ORDERS_ERRORS.ORDER_NOT_FOUND);
    }

    const rawTrips = record.trips && record.trips.length > 0
      ? record.trips
      : (record.trip ? [record.trip] : []);

    if (rawTrips.length === 0) {
      return {
        orderId: record.id,
        orderCode: record.code,
        orderStatus: record.status,
        companyName: record.company?.companyName ?? null,
        pickupAddress: record.pickupAddress ?? null,
        dropAddress: record.dropAddress ?? null,
        totalAttempts: 0,
        progression: 'No execution attempts dispatched yet',
        attempts: [],
      };
    }

    const pickupCoords = toCoordinates(record.pickupLatitude, record.pickupLongitude);
    const attempts: OrderExecutionAttemptNodeDto[] = [];
    const attemptProgressionStrings: string[] = [];

    for (let i = 0; i < rawTrips.length; i++) {
      const rawTrip = rawTrips[i];
      const attemptNumber = i + 1;
      const events: OrderAttemptEventDto[] = [
        {
          type: 'ORDER_CREATED',
          timestamp: safeIsoDate(record.createdAt, new Date()),
          description: `Order ${record.code} registered in system`,
          metadata: { orderCode: record.code, status: record.status },
          coordinates: pickupCoords,
        },
        {
          type: 'TRIP_DISPATCHED',
          timestamp: safeIsoDate(rawTrip.scheduledAt, record.createdAt),
          description: `Trip ${rawTrip.code} dispatched to driver ${rawTrip.driver.fullName} (${rawTrip.driver.driverCode})`,
          metadata: {
            tripCode: rawTrip.code,
            driverId: rawTrip.driver.id,
            driverName: rawTrip.driver.fullName,
            driverCode: rawTrip.driver.driverCode,
          },
          coordinates: pickupCoords,
        },
      ];

      let hasVehicleReplaced = false;
      let hasDriverReassigned = false;
      let hasInterrupted = false;

      if (rawTrip.notes) {
        for (const line of rawTrip.notes.split('\n')) {
          const trimmed = line.trim();
          if (!trimmed) continue;

          const vrMatch = trimmed.match(VEHICLE_REPLACED_REGEX);
          if (vrMatch) {
            hasVehicleReplaced = true;
            events.push({
              type: 'VEHICLE_REPLACED',
              timestamp: safeIsoDate(vrMatch[1], rawTrip.scheduledAt),
              description: trimmed,
              metadata: {
                previousVehicle: vrMatch[2].trim(),
                newVehicleRegistration: vrMatch[3].trim(),
                newVehicleModel: vrMatch[4].trim(),
                reason: vrMatch[5].trim(),
              },
              coordinates: parseCoordinates(vrMatch[6], vrMatch[7]),
            });
            continue;
          }
          if (/vehicle replaced/i.test(trimmed)) {
            hasVehicleReplaced = true;
            const tsMatch = trimmed.match(/\[([^\]]+)\]/);
            const coordsMatch = trimmed.match(/coordinates:\s*\(([-\d.]+),\s*([-\d.]+)\)/i);
            events.push({
              type: 'VEHICLE_REPLACED',
              timestamp: safeIsoDate(tsMatch ? tsMatch[1] : null, rawTrip.scheduledAt),
              description: trimmed,
              metadata: { rawNote: trimmed },
              coordinates: coordsMatch ? parseCoordinates(coordsMatch[1], coordsMatch[2]) : null,
            });
            continue;
          }

          const drMatch = trimmed.match(DRIVER_REASSIGNED_REGEX);
          if (drMatch) {
            hasDriverReassigned = true;
            events.push({
              type: 'DRIVER_REASSIGNED',
              timestamp: safeIsoDate(drMatch[1], rawTrip.scheduledAt),
              description: trimmed,
              metadata: {
                previousDriverId: drMatch[2].trim(),
                newDriverId: drMatch[3].trim(),
                reason: drMatch[4] ? drMatch[4].trim() : '',
              },
              coordinates: null,
            });
            continue;
          }
          if (/reassigned from driver/i.test(trimmed)) {
            hasDriverReassigned = true;
            const tsMatch = trimmed.match(/\[([^\]]+)\]/);
            events.push({
              type: 'DRIVER_REASSIGNED',
              timestamp: safeIsoDate(tsMatch ? tsMatch[1] : null, rawTrip.scheduledAt),
              description: trimmed,
              metadata: { rawNote: trimmed },
              coordinates: null,
            });
            continue;
          }

          const intMatch = trimmed.match(INTERRUPTED_REGEX);
          if (intMatch) {
            hasInterrupted = true;
            events.push({
              type: 'INTERRUPTED',
              timestamp: safeIsoDate(intMatch[1], rawTrip.scheduledAt),
              description: trimmed,
              metadata: { reason: intMatch[2].trim() },
              coordinates: null,
            });
            continue;
          }
          if (/interrupted/i.test(trimmed)) {
            hasInterrupted = true;
            const tsMatch = trimmed.match(/\[([^\]]+)\]/);
            events.push({
              type: 'INTERRUPTED',
              timestamp: safeIsoDate(tsMatch ? tsMatch[1] : null, rawTrip.scheduledAt),
              description: trimmed,
              metadata: { rawNote: trimmed },
              coordinates: null,
            });
          }
        }
      }

      if (rawTrip.closureNote && /interrupt/i.test(rawTrip.closureNote) && !hasInterrupted) {
        hasInterrupted = true;
        events.push({
          type: 'INTERRUPTED',
          timestamp: new Date(rawTrip.endedAt ?? rawTrip.scheduledAt).toISOString(),
          description: `Trip interrupted: ${rawTrip.closureNote}`,
          metadata: { reason: rawTrip.closureNote },
          coordinates: null,
        });
      }

      if (rawTrip.startedAt) {
        events.push({
          type: 'TRIP_STARTED',
          timestamp: new Date(rawTrip.startedAt).toISOString(),
          description: `Trip ${rawTrip.code} started by driver ${rawTrip.driver.fullName}`,
          metadata: { tripCode: rawTrip.code },
          coordinates: toCoordinates(rawTrip.startLatitude, rawTrip.startLongitude),
        });
      }

      for (const concern of rawTrip.concerns ?? []) {
        events.push({
          type: 'CONCERN_RAISED',
          timestamp: new Date(concern.createdAt).toISOString(),
          description: `Concern reported: ${concern.reason} - ${concern.description}`,
          metadata: {
            concernId: concern.id,
            type: concern.type,
            reason: concern.reason,
            status: concern.status,
          },
          coordinates: toCoordinates(concern.latitude, concern.longitude),
        });
      }

      const completedTimestamp = rawTrip.completedAt ?? (rawTrip.outcome === 'COMPLETED' ? rawTrip.endedAt : null);
      if (completedTimestamp) {
        events.push({
          type: 'TRIP_COMPLETED',
          timestamp: new Date(completedTimestamp).toISOString(),
          description: `Trip ${rawTrip.code} successfully completed`,
          metadata: { tripCode: rawTrip.code, outcome: rawTrip.outcome ?? 'COMPLETED' },
          coordinates: toCoordinates(rawTrip.endLatitude, rawTrip.endLongitude),
        });
      }

      if (rawTrip.status === 'CANCELLED' || rawTrip.status === 'RELEASED' || rawTrip.outcome === 'CANCELLED') {
        events.push({
          type: 'TRIP_CANCELLED',
          timestamp: new Date(rawTrip.endedAt ?? rawTrip.scheduledAt).toISOString(),
          description: `Trip ${rawTrip.code} cancelled (${rawTrip.status})`,
          metadata: { tripCode: rawTrip.code, status: rawTrip.status, outcome: rawTrip.outcome },
          coordinates: null,
        });
      }

      events.sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());

      attempts.push({
        attemptNumber,
        tripId: rawTrip.id,
        tripCode: rawTrip.code,
        status: rawTrip.status,
        outcome: rawTrip.outcome ?? null,
        driver: {
          id: rawTrip.driver.id,
          driverCode: rawTrip.driver.driverCode,
          fullName: rawTrip.driver.fullName,
          phone: rawTrip.driver.phone,
          vehicleNumber: rawTrip.driver.vehicleNumber ?? null,
        },
        vehicle: record.vehicle
          ? {
              id: record.vehicle.id,
              registrationNumber: record.vehicle.registrationNumber,
              makeAndModel: record.vehicle.makeAndModel,
            }
          : null,
        scheduledAt: new Date(rawTrip.scheduledAt).toISOString(),
        startedAt: rawTrip.startedAt ? new Date(rawTrip.startedAt).toISOString() : null,
        endedAt: rawTrip.endedAt
          ? new Date(rawTrip.endedAt).toISOString()
          : (rawTrip.completedAt ? new Date(rawTrip.completedAt).toISOString() : null),
        events,
        concerns: (rawTrip.concerns ?? []).map((c) => ({
          id: c.id,
          type: c.type,
          reason: c.reason,
          description: c.description,
          status: c.status,
          createdAt: new Date(c.createdAt).toISOString(),
          coordinates: toCoordinates(c.latitude, c.longitude),
        })),
      });

      const finalStatus = rawTrip.outcome || rawTrip.status;
      if (hasVehicleReplaced) {
        attemptProgressionStrings.push(`Attempt ${attemptNumber}: ${rawTrip.code} (VEHICLE_REPLACED) -> ${rawTrip.code} (${finalStatus})`);
      } else if (hasDriverReassigned) {
        attemptProgressionStrings.push(`Attempt ${attemptNumber}: ${rawTrip.code} (DRIVER_REASSIGNED) -> ${rawTrip.code} (${finalStatus})`);
      } else if (hasInterrupted) {
        attemptProgressionStrings.push(`Attempt ${attemptNumber}: ${rawTrip.code} (INTERRUPTED) -> ${rawTrip.code} (${finalStatus})`);
      } else {
        attemptProgressionStrings.push(`Attempt ${attemptNumber}: ${rawTrip.code} (${finalStatus})`);
      }
    }

    return {
      orderId: record.id,
      orderCode: record.code,
      orderStatus: record.status,
      companyName: record.company?.companyName ?? null,
      pickupAddress: record.pickupAddress ?? null,
      dropAddress: record.dropAddress ?? null,
      totalAttempts: attempts.length,
      progression: attemptProgressionStrings.join(' -> '),
      attempts,
    };
  }
}
