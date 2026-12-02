import { OrderCodeConflictError, VehicleAlreadyRequestedError } from '@shared/errors/app.error';
import { computeReportingAt } from '@shared/utils/schedule-date.util';
import { Prisma, TripOutcome, TripStatus } from '@prisma/client';
import {
  CompanyTripRequestEntity,
  CreateOrderRepoInput,
  CustomChecklistItem,
  DraftVehicleData,
  OrderDriverInfo,
  OrderSource,
  OrderStatus,
  OrderTelemetryInfo,
  OrderTrackingDetails,
  OrderTrackingStep,
} from '../types/company-trip-requests.types';

export function num(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

export const tripAssignmentInclude = {
  company: { select: { companyName: true } },
  pickupRegion: { select: { id: true, name: true, code: true } },
  route: true,
  fare: { select: { amount: true, estimatedAmount: true } },
  vehicleRequirement: {
    include: {
      vehicle: {
        select: {
          makeAndModel: true,
          registrationNumber: true,
          transmission: true,
          fuelType: true,
        },
      },
      secondaryVehicle: {
        select: {
          id: true,
          makeAndModel: true,
          registrationNumber: true,
        },
      },
    },
  },
  contact: true,
  cancellation: true,
  rejection: { select: { rejectionReason: true } },
  trip: {
    include: {
      execution: true,
      closure: true,
      expenses: {
        orderBy: { createdAt: 'asc' },
      },
      driver: {
        select: {
          id: true,
          vehicleTypes: true,
          fuelTypes: true,
          gearTypes: true,
          user: { select: { fullName: true, phone: true } },
        },
      },
    },
  },
} as const;

export const orderTrackingInclude = {
  route: true,
  vehicleRequirement: {
    include: {
      vehicle: { select: { makeAndModel: true, registrationNumber: true } },
    },
  },
  trip: {
    include: {
      execution: true,
      closure: true,
      expenses: {
        orderBy: { createdAt: 'asc' },
      },
      driver: {
        select: {
          id: true,
          user: { select: { fullName: true, phone: true } },
        },
      },
    },
  },
} as const;

export type OrderWithTripAssignment = Prisma.OrderGetPayload<{
  include: typeof tripAssignmentInclude;
}>;

export type OrderWithTrackingRelations = Prisma.OrderGetPayload<{
  include: typeof orderTrackingInclude;
}>;

// map prisma order record to domain entity
export function mapOrderToDomain(record: OrderWithTripAssignment): CompanyTripRequestEntity {
  const { route, vehicleRequirement: vr, contact, cancellation, trip } = record;
  const driver = trip?.driver;

  return new CompanyTripRequestEntity({
    id: record.id,
    code: record.code,
    status: record.status as OrderStatus,
    source: record.source as OrderSource,
    companyId: record.companyId,
    companyName: record.company?.companyName ?? null,
    pickupRegionId: record.pickupRegionId ?? null,
    pickupRegion: record.pickupRegion ?? null,
    category: record.category ?? 'DELIVERY',
    secondaryVehicleId: vr?.secondaryVehicleId ?? null,
    secondaryVehicle: vr?.secondaryVehicle
      ? {
          id: vr.secondaryVehicle.id,
          makeAndModel: vr.secondaryVehicle.makeAndModel,
          registrationNumber: vr.secondaryVehicle.registrationNumber,
        }
      : null,
    workType: record.workType ?? null,
    otpRequired: record.otpRequired ?? true,
    yardRuleRequired: record.yardRuleRequired ?? true,
    customChecklistConfig: Array.isArray(record.customChecklistConfig)
      ? (record.customChecklistConfig as unknown as CustomChecklistItem[])
      : null,
    pickupAddress: route?.pickupAddress ?? null,
    pickupLatitude: num(route?.pickupLatitude),
    pickupLongitude: num(route?.pickupLongitude),
    dropAddress: route?.dropAddress ?? null,
    dropLatitude: num(route?.dropLatitude),
    dropLongitude: num(route?.dropLongitude),
    scheduledAt: route?.scheduledAt ?? null,
    scheduledStartAt: route?.scheduledStartAt ?? route?.scheduledAt ?? null,
    scheduledEndAt: route?.scheduledEndAt ?? null,
    reportingAt: route?.reportingAt ?? (route?.scheduledAt ? computeReportingAt(route.scheduledAt) : null),
    vehicleId: vr?.vehicleId ?? null,
    vehicleMakeAndModel: vr?.vehicle?.makeAndModel ?? null,
    vehicleRegistrationNumber: vr?.vehicle?.registrationNumber ?? null,
    vehicleNeeded: vr?.vehicleNeeded ?? null,
    transmission: vr?.vehicle?.transmission ?? null,
    fuelType: vr?.vehicle?.fuelType ?? null,
    automatic: vr?.automatic ?? false,
    isElectric: vr?.isElectric ?? false,
    draftVehicleData: (vr?.draftVehicleData as DraftVehicleData | null) ?? null,
    contactName: contact?.contactName ?? null,
    contactPhone: contact?.contactPhone ?? null,
    additionalPhones: contact?.additionalPhones ?? [],
    contactEmail: contact?.contactEmail ?? null,
    notes: record.notes,
    distanceKm: num(route?.distanceKm),
    etaMinutes: route?.etaMinutes ?? null,
    tripAmount: num(record.fare?.amount),
    estimatedAmount: num(record.fare?.estimatedAmount),
    expenses: Array.isArray(trip?.expenses)
      ? trip.expenses.map((exp) => ({
          id: exp.id,
          type: exp.type,
          amount: num(exp.amount) ?? 0,
          description: exp.description ?? null,
          status: exp.status,
          approvedAmount: num(exp.approvedAmount),
          rejectionReason: exp.rejectionReason ?? null,
          reviewedAt: exp.reviewedAt ? exp.reviewedAt.toISOString() : null,
          createdAt: exp.createdAt.toISOString(),
        }))
      : [],
    assignment: trip
      ? {
          tripId: trip.id,
          tripCode: trip.code,
          status: trip.status,
          driver: {
            id: driver!.id,
            fullName: driver!.user?.fullName ?? '',
            phone: driver!.user?.phone ?? '',
            vehicleTypes: driver!.vehicleTypes,
            fuelTypes: driver!.fuelTypes,
            gearTypes: driver!.gearTypes,
          },
        }
      : null,
    cancellationFee: num(cancellation?.cancellationFee),
    cancellationReason: cancellation?.cancellationReason ?? null,
    rejectionReason: record.rejection?.rejectionReason ?? null,
    cancelledAt: cancellation?.cancelledAt ?? null,
    cancelledBy: cancellation?.cancelledBy ?? null,
    isCreditHeld: record.isCreditHeld ?? false,
    creditHeldReason: record.creditHeldReason ?? null,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
  });
}

// build order create input
export function buildOrderCreateData(data: CreateOrderRepoInput): Prisma.OrderUncheckedCreateInput {
  return {
    code: data.code,
    status: data.status as Prisma.OrderCreateInput['status'],
    source: data.source as Prisma.OrderCreateInput['source'],
    companyId: data.companyId,
    ...(data.pickupRegionId !== undefined && { pickupRegionId: data.pickupRegionId }),
    ...(data.category !== undefined && {
      category: data.category as Prisma.OrderCreateInput['category'],
    }),
    ...(data.workType !== undefined && { workType: data.workType }),
    ...(data.otpRequired !== undefined && { otpRequired: data.otpRequired }),
    ...(data.yardRuleRequired !== undefined && { yardRuleRequired: data.yardRuleRequired }),
    ...(data.customChecklistConfig !== undefined && {
      customChecklistConfig: data.customChecklistConfig
        ? (data.customChecklistConfig as unknown as Prisma.InputJsonValue)
        : Prisma.DbNull,
    }),
    notes: data.notes ?? null,
    ...(data.isCreditHeld !== undefined ? { isCreditHeld: data.isCreditHeld } : {}),
    ...(data.creditHeldReason !== undefined ? { creditHeldReason: data.creditHeldReason } : {}),
    route: {
      create: {
        pickupAddress: data.pickupAddress ?? null,
        pickupShortName: data.pickupShortName ?? null,
        pickupLatitude: data.pickupLatitude ?? null,
        pickupLongitude: data.pickupLongitude ?? null,
        dropAddress: data.dropAddress ?? null,
        dropShortName: data.dropShortName ?? null,
        dropLatitude: data.dropLatitude ?? null,
        dropLongitude: data.dropLongitude ?? null,
        scheduledAt: data.scheduledAt ?? null,
        distanceKm: data.distanceKm ?? null,
        etaMinutes: data.etaMinutes ?? null,
      },
    },
    vehicleRequirement: {
      create: {
        vehicleId: data.vehicleId ?? null,
        secondaryVehicleId: data.secondaryVehicleId ?? null,
        vehicleNeeded: data.vehicleNeeded ?? null,
        automatic: data.automatic ?? false,
        isElectric: data.isElectric ?? false,
        ...(data.draftVehicleData !== undefined && {
          draftVehicleData: data.draftVehicleData
            ? (data.draftVehicleData as unknown as Prisma.InputJsonValue)
            : Prisma.DbNull,
        }),
      },
    },
    contact: {
      create: {
        contactName: data.contactName ?? null,
        contactPhone: data.contactPhone ?? null,
        additionalPhones: data.additionalPhones ?? [],
        contactEmail: data.contactEmail ?? null,
      },
    },
    ...(data.estimatedAmount !== undefined &&
      data.estimatedAmount !== null && {
        fare: {
          create: {
            estimatedAmount: data.estimatedAmount,
          },
        },
      }),
  };
}

// translate unique constraint violations on order creation
export function rethrowOrderCreateConflict(error: unknown): never {
  const target = error instanceof Prisma.PrismaClientKnownRequestError ? String(error.meta?.target) : '';
  if (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002' &&
    (target.includes('orders_active_vehicle_schedule_key') ||
      (target.includes('company_id') && target.includes('vehicle_id') && target.includes('scheduled_at')))
  ) {
    throw new VehicleAlreadyRequestedError();
  }
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002' && target.includes('code')) {
    throw new OrderCodeConflictError();
  }
  throw error;
}

// map tracking record to tracking details
export function mapOrderToTracking(record: OrderWithTrackingRelations): OrderTrackingDetails {
  const { trip, route } = record;
  const execution = trip?.execution;
  const closure = trip?.closure;
  const driver = trip?.driver;

  const isDispatched = !!trip;
  const isInTransit = !!trip && (trip.status === TripStatus.ONGOING || !!execution?.startedAt || trip.status === TripStatus.CLOSED);
  const isDelivered = trip?.status === TripStatus.CLOSED || closure?.outcome === TripOutcome.COMPLETED || record.status === OrderStatus.COMPLETED;

  let currentStep = 'ORDER_PLACED';
  if (record.status === OrderStatus.CANCELLED) currentStep = OrderStatus.CANCELLED;
  else if (record.status === OrderStatus.REJECTED) currentStep = OrderStatus.REJECTED;
  else if (isDelivered) currentStep = 'DELIVERED';
  else if (isInTransit) currentStep = 'IN_TRANSIT';
  else if (isDispatched) currentStep = 'DRIVER_DISPATCHED';

  const steps: OrderTrackingStep[] = [
    { name: 'ORDER_PLACED', completed: true, timestamp: record.createdAt.toISOString() },
    { name: 'DRIVER_DISPATCHED', completed: isDispatched, timestamp: trip?.createdAt ? trip.createdAt.toISOString() : null },
    { name: 'IN_TRANSIT', completed: isInTransit, timestamp: execution?.startedAt ? execution.startedAt.toISOString() : null },
    {
      name: 'DELIVERED',
      completed: isDelivered,
      timestamp: execution?.completedAt
        ? execution.completedAt.toISOString()
        : execution?.endedAt
          ? execution.endedAt.toISOString()
          : null,
    },
  ];

  let driverInfo: OrderDriverInfo | null = null;
  if (driver) {
    const rawPhone = driver.user?.phone ?? '';
    const maskedPhone = rawPhone.length > 5 ? `${rawPhone.slice(0, 3)}***${rawPhone.slice(-3)}` : rawPhone;
    driverInfo = {
      name: driver.user?.fullName ?? '',
      phone: maskedPhone,
      vehicleModel: record.vehicleRequirement?.vehicle?.makeAndModel ?? null,
      vehicleNumber: record.vehicleRequirement?.vehicle?.registrationNumber ?? null,
    };
  }

  let telemetryInfo: OrderTelemetryInfo | null = null;
  if (trip && isInTransit) {
    telemetryInfo = {
      currentLatitude: execution?.startLatitude ? Number(execution.startLatitude) : route?.pickupLatitude ? Number(route.pickupLatitude) : null,
      currentLongitude: execution?.startLongitude ? Number(execution.startLongitude) : route?.pickupLongitude ? Number(route.pickupLongitude) : null,
      etaMinutesRemaining: route?.etaMinutes ?? 15,
      distanceRemainingKm: route?.distanceKm ? Number(route.distanceKm) : null,
    };
  }

  return {
    orderId: record.id,
    orderCode: record.code,
    orderStatus: record.status,
    currentStep,
    steps,
    driver: driverInfo,
    telemetry: telemetryInfo,
  };
}

// build order nested update payload
export function buildOrderUpdateData(data: Partial<CreateOrderRepoInput>): Prisma.OrderUpdateInput {
  const coreData: Prisma.OrderUpdateInput = {
    ...(data.code !== undefined && { code: data.code }),
    ...(data.status !== undefined && { status: data.status }),
    ...(data.pickupRegionId !== undefined && { pickupRegionId: data.pickupRegionId }),
    ...(data.category !== undefined && {
      category: data.category as Prisma.OrderUpdateInput['category'],
    }),
    ...(data.workType !== undefined && { workType: data.workType }),
    ...(data.otpRequired !== undefined && { otpRequired: data.otpRequired }),
    ...(data.yardRuleRequired !== undefined && { yardRuleRequired: data.yardRuleRequired }),
    ...(data.customChecklistConfig !== undefined && {
      customChecklistConfig: data.customChecklistConfig
        ? (data.customChecklistConfig as unknown as Prisma.InputJsonValue)
        : Prisma.DbNull,
    }),
    ...(data.notes !== undefined && { notes: data.notes }),
    ...(data.isCreditHeld !== undefined && { isCreditHeld: data.isCreditHeld }),
    ...(data.creditHeldReason !== undefined && { creditHeldReason: data.creditHeldReason }),
  };

  const hasRouteUpdate =
    data.pickupAddress !== undefined ||
    data.pickupShortName !== undefined ||
    data.pickupLatitude !== undefined ||
    data.pickupLongitude !== undefined ||
    data.dropAddress !== undefined ||
    data.dropShortName !== undefined ||
    data.dropLatitude !== undefined ||
    data.dropLongitude !== undefined ||
    data.scheduledAt !== undefined ||
    data.distanceKm !== undefined ||
    data.etaMinutes !== undefined;

  if (hasRouteUpdate) {
    coreData.route = {
      upsert: {
        create: {
          pickupAddress: data.pickupAddress ?? null,
          pickupShortName: data.pickupShortName ?? null,
          pickupLatitude: data.pickupLatitude ?? null,
          pickupLongitude: data.pickupLongitude ?? null,
          dropAddress: data.dropAddress ?? null,
          dropShortName: data.dropShortName ?? null,
          dropLatitude: data.dropLatitude ?? null,
          dropLongitude: data.dropLongitude ?? null,
          scheduledAt: data.scheduledAt ?? null,
          distanceKm: data.distanceKm ?? null,
          etaMinutes: data.etaMinutes ?? null,
        },
        update: {
          ...(data.pickupAddress !== undefined && { pickupAddress: data.pickupAddress }),
          ...(data.pickupShortName !== undefined && { pickupShortName: data.pickupShortName }),
          ...(data.pickupLatitude !== undefined && { pickupLatitude: data.pickupLatitude }),
          ...(data.pickupLongitude !== undefined && { pickupLongitude: data.pickupLongitude }),
          ...(data.dropAddress !== undefined && { dropAddress: data.dropAddress }),
          ...(data.dropShortName !== undefined && { dropShortName: data.dropShortName }),
          ...(data.dropLatitude !== undefined && { dropLatitude: data.dropLatitude }),
          ...(data.dropLongitude !== undefined && { dropLongitude: data.dropLongitude }),
          ...(data.scheduledAt !== undefined && { scheduledAt: data.scheduledAt }),
          ...(data.distanceKm !== undefined && { distanceKm: data.distanceKm }),
          ...(data.etaMinutes !== undefined && { etaMinutes: data.etaMinutes }),
        },
      },
    };
  }

  if (
    data.vehicleId !== undefined ||
    data.secondaryVehicleId !== undefined ||
    data.vehicleNeeded !== undefined ||
    data.automatic !== undefined ||
    data.isElectric !== undefined ||
    data.draftVehicleData !== undefined
  ) {
    const draftJson =
      data.draftVehicleData !== undefined
        ? data.draftVehicleData
          ? (data.draftVehicleData as unknown as Prisma.InputJsonValue)
          : Prisma.DbNull
        : undefined;
    coreData.vehicleRequirement = {
      upsert: {
        create: {
          vehicleId: data.vehicleId ?? null,
          secondaryVehicleId: data.secondaryVehicleId ?? null,
          vehicleNeeded: data.vehicleNeeded ?? null,
          automatic: data.automatic ?? false,
          isElectric: data.isElectric ?? false,
          ...(draftJson !== undefined && { draftVehicleData: draftJson }),
        },
        update: {
          ...(data.vehicleId !== undefined && { vehicleId: data.vehicleId }),
          ...(data.secondaryVehicleId !== undefined && { secondaryVehicleId: data.secondaryVehicleId }),
          ...(data.vehicleNeeded !== undefined && { vehicleNeeded: data.vehicleNeeded }),
          ...(data.automatic !== undefined && { automatic: data.automatic }),
          ...(data.isElectric !== undefined && { isElectric: data.isElectric }),
          ...(draftJson !== undefined && { draftVehicleData: draftJson }),
        },
      },
    };
  }

  if (
    data.contactName !== undefined ||
    data.contactPhone !== undefined ||
    data.additionalPhones !== undefined ||
    data.contactEmail !== undefined
  ) {
    coreData.contact = {
      upsert: {
        create: {
          contactName: data.contactName ?? null,
          contactPhone: data.contactPhone ?? null,
          additionalPhones: data.additionalPhones ?? [],
          contactEmail: data.contactEmail ?? null,
        },
        update: {
          ...(data.contactName !== undefined && { contactName: data.contactName }),
          ...(data.contactPhone !== undefined && { contactPhone: data.contactPhone }),
          ...(data.additionalPhones !== undefined && { additionalPhones: data.additionalPhones }),
          ...(data.contactEmail !== undefined && { contactEmail: data.contactEmail }),
        },
      },
    };
  }

  if (data.estimatedAmount !== undefined) {
    coreData.fare = {
      upsert: {
        create: { estimatedAmount: data.estimatedAmount },
        update: { estimatedAmount: data.estimatedAmount },
      },
    };
  }

  return coreData;
}
