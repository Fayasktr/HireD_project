import { PrismaClient } from '@prisma/client';
import {
  OrderAttemptTreeDbRecord,
  OrderRecoveryTreeDbRecord,
  OrderRecoveryTreeDbTripRecord,
} from '../types/admin-orders.types.js';
import {
  driverUserSelect,
  flattenDriverIdentity,
  flattenOrderChildren,
  flattenTripChildren,
  orderChildrenInclude,
  tripChildrenInclude,
} from './order-nested.helpers.js';

export async function findOrderAttemptTree(
  prisma: PrismaClient,
  orderId: string,
): Promise<OrderAttemptTreeDbRecord | null> {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: {
      ...orderChildrenInclude,
      company: { select: { id: true, companyName: true } },
      trip: {
        include: {
          ...tripChildrenInclude,
          driver: { select: driverUserSelect },
          concerns: { orderBy: { createdAt: 'asc' } },
        },
      },
    },
  });

  if (!order) return null;

  const flat = flattenOrderChildren(order);
  const tripFlat = order.trip ? flattenTripChildren(order.trip) : null;
  const driverFlat = order.trip ? flattenDriverIdentity(order.trip.driver) : null;

  return {
    id: order.id,
    code: order.code,
    status: order.status,
    createdAt: order.createdAt,
    scheduledAt: flat.scheduledAt,
    pickupAddress: flat.pickupAddress,
    dropAddress: flat.dropAddress,
    pickupLatitude: flat.pickupLatitude,
    pickupLongitude: flat.pickupLongitude,
    dropLatitude: flat.dropLatitude,
    dropLongitude: flat.dropLongitude,
    vehicleId: flat.vehicleId,
    vehicle: flat.vehicle
      ? {
          id: flat.vehicle.id ?? '',
          registrationNumber: flat.vehicle.registrationNumber ?? '',
          makeAndModel: flat.vehicle.makeAndModel ?? '',
        }
      : null,
    company: order.company
      ? { id: order.company.id, companyName: order.company.companyName }
      : null,
    trip: order.trip
      ? {
          id: order.trip.id,
          code: order.trip.code,
          status: order.trip.status,
          outcome: tripFlat?.outcome ?? null,
          driverId: order.trip.driverId,
          driver: {
            id: driverFlat!.id,
            driverCode: driverFlat!.driverCode,
            fullName: driverFlat!.fullName,
            phone: driverFlat!.phone,
            vehicleNumber: flat.vehicle?.registrationNumber ?? null,
          },
          scheduledAt: order.trip.scheduledAt,
          startedAt: tripFlat?.startedAt ?? null,
          completedAt: tripFlat?.completedAt ?? null,
          endedAt: tripFlat?.endedAt ?? null,
          startLatitude: tripFlat?.startLatitude ?? null,
          startLongitude: tripFlat?.startLongitude ?? null,
          endLatitude: tripFlat?.endLatitude ?? null,
          endLongitude: tripFlat?.endLongitude ?? null,
          notes: order.trip.notes,
          closureNote: tripFlat?.closureNote ?? null,
          concerns: order.trip.concerns.map((c) => ({
            id: c.id,
            type: c.type,
            reason: c.reason,
            description: c.description,
            status: c.status,
            createdAt: c.createdAt,
            latitude: c.latitude !== null ? Number(c.latitude) : null,
            longitude: c.longitude !== null ? Number(c.longitude) : null,
          })),
        }
      : null,
  };
}

export async function findOrderRecoveryTree(
  prisma: PrismaClient,
  orderId: string,
): Promise<OrderRecoveryTreeDbRecord | null> {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: {
      ...orderChildrenInclude,
      company: { select: { id: true, companyName: true } },
    },
  });

  if (!order) return null;

  const flat = flattenOrderChildren(order);
  const orderVehicleRegistration = flat.vehicle?.registrationNumber ?? null;

  const rootTripRaw = await prisma.trip.findFirst({
    where: { orderId: order.id },
    include: {
      ...tripChildrenInclude,
      driver: { select: driverUserSelect },
      concerns: { orderBy: { createdAt: 'asc' } },
    },
  });

  const mapTripRecord = (
    raw: NonNullable<typeof rootTripRaw>,
    vehicleNumberDisplay: string | null = null,
  ): OrderRecoveryTreeDbTripRecord => {
    const tripFlat = flattenTripChildren(raw);
    const driverFlat = flattenDriverIdentity(raw.driver)!;
    return {
      id: raw.id,
      code: raw.code,
      status: raw.status,
      outcome: tripFlat.outcome ?? null,
      driverId: raw.driverId,
      parentTripId: null,
      scheduledAt: raw.scheduledAt,
      startedAt: tripFlat.startedAt,
      completedAt: tripFlat.completedAt,
      endedAt: tripFlat.endedAt,
      startLatitude: tripFlat.startLatitude,
      startLongitude: tripFlat.startLongitude,
      endLatitude: tripFlat.endLatitude,
      endLongitude: tripFlat.endLongitude,
      strandedLatitude: null,
      strandedLongitude: null,
      requiresRescueDriver: false,
      interruptionReason: null,
      interruptedAt: null,
      dispositionCode: null,
      cargoStatus: null,
      notes: raw.notes,
      closureNote: tripFlat.closureNote,
      driver: {
        id: driverFlat.id,
        driverCode: driverFlat.driverCode,
        fullName: driverFlat.fullName,
        phone: driverFlat.phone,
        vehicleNumber: vehicleNumberDisplay,
      },
      concerns: raw.concerns.map((c) => ({
        id: c.id,
        type: c.type,
        reason: c.reason,
        description: c.description,
        status: c.status,
        createdAt: c.createdAt,
        latitude: c.latitude !== null ? Number(c.latitude) : null,
        longitude: c.longitude !== null ? Number(c.longitude) : null,
      })),
    };
  };

  const baseOrder = {
    id: order.id,
    code: order.code,
    status: order.status,
    createdAt: order.createdAt,
    scheduledAt: flat.scheduledAt,
    pickupAddress: flat.pickupAddress,
    dropAddress: flat.dropAddress,
    pickupLatitude: flat.pickupLatitude,
    pickupLongitude: flat.pickupLongitude,
    dropLatitude: flat.dropLatitude,
    dropLongitude: flat.dropLongitude,
    company: order.company
      ? { id: order.company.id, companyName: order.company.companyName }
      : null,
    vehicle: flat.vehicle
      ? {
          id: flat.vehicle.id ?? '',
          registrationNumber: flat.vehicle.registrationNumber ?? '',
          makeAndModel: flat.vehicle.makeAndModel ?? '',
        }
      : null,
  };

  if (!rootTripRaw) {
    return { ...baseOrder, rootTrip: null, allTrips: [] };
  }

  const rootTrip = mapTripRecord(rootTripRaw, orderVehicleRegistration);
  return { ...baseOrder, rootTrip, allTrips: [rootTrip] };
}
