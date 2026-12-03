/**
 * ==============================================================================
 * Admin Recovery Repository (ADM-026 through ADM-030)
 * File: src/modules/admin-recovery/repositories/admin-recovery.repository.ts
 *
 * Implements database queries and atomic transactions for Breakdown, Interruption & Recovery Lifecycle.
 * ==============================================================================
 */

import { PrismaClient, Prisma } from '@prisma/client';
import { BadRequestError, ConflictError, ForbiddenError } from '@shared/errors/app.error';
import { releaseReservedCredit } from '@shared/credit/revolving-credit.helper';
import { estimateTransit } from '@shared/utils/distance.util';
import { ACTIVE_TRIP_STATUSES } from '@shared/utils/dashboard-trip-delay.util';
import { lockDriverTripSchedule } from '@shared/repositories/driver-trip-schedule.repository';
import {
  AdminTripRecoveryEntity,
  IAdminRecoveryRepository,
  InterruptTripRepoInput,
  FailTripRepoInput,
  CancelTripRepoInput,
  RecoverTripRepoInput,
  RescueDriverSummaryDto,
  TripRecoveryStatus,
  RecoveryDetails,
} from '../types/admin-recovery.types';

const tripRecoveryInclude = {
  driver: {
    select: {
      id: true,
      driverCode: true,
      user: {
        select: {
          fullName: true,
          phone: true,
        },
      },
    },
  },
  route: true,
  execution: true,
  closure: true,
  order: {
    select: {
      id: true,
      code: true,
      companyId: true,
      status: true,
      pickupRegionId: true,
      contact: {
        select: {
          contactName: true,
          contactPhone: true,
        },
      },
    },
  },
} satisfies Prisma.TripInclude;

type TripRecoveryRow = Prisma.TripGetPayload<{ include: typeof tripRecoveryInclude }>;

export class PrismaAdminRecoveryRepository implements IAdminRecoveryRepository {
  constructor(private readonly prisma: PrismaClient) {}

  /**
   * Finds a trip by ID with linked driver and order
   */
  async findTripById(tripId: string): Promise<AdminTripRecoveryEntity | null> {
    const trip = await this.prisma.trip.findUnique({
      where: { id: tripId },
      include: tripRecoveryInclude,
    });

    if (!trip) {
      return null;
    }

    return this.mapPrismaToEntity(trip);
  }

  /**
   * Finds driver by ID for rescue assignment checks
   */
  async findDriverById(driverId: string): Promise<RescueDriverSummaryDto | null> {
    const driver = await this.prisma.driver.findUnique({
      where: { id: driverId },
      select: {
        id: true,
        driverCode: true,
        status: true,
        user: {
          select: {
            fullName: true,
            phone: true,
          },
        },
      },
    });

    if (!driver) {
      return null;
    }

    return {
      id: driver.id,
      fullName: driver.user?.fullName ?? '',
      phone: driver.user?.phone ?? '',
      driverCode: driver.driverCode,
      status: driver.status,
      vehicleNumber: null,
    };
  }

  /**
   * Checks whether the driver is currently engaged in an active trip
   */
  async isDriverCurrentlyAssigned(driverId: string): Promise<boolean> {
    const activeCount = await this.prisma.trip.count({
      where: {
        driverId,
        status: { in: ACTIVE_TRIP_STATUSES },
      },
    });

    return activeCount > 0;
  }

  /**
   * Executes atomic trip interruption and appends audit note.
   */
  async interruptTrip(
    tripId: string,
    input: InterruptTripRepoInput
  ): Promise<AdminTripRecoveryEntity> {
    return this.prisma.$transaction(async (tx) => {
      const existingTrip = await tx.trip.findUnique({
        where: { id: tripId },
        include: { route: true },
      });

      if (!existingTrip) {
        throw new Error(`Trip ${tripId} not found during atomic interruption transaction`);
      }
      if (input.regionIds && existingTrip.orderId) {
        const order = await tx.order.findFirst({
          where: { id: existingTrip.orderId, pickupRegionId: { in: input.regionIds } },
          select: { id: true },
        });
        if (!order) throw new ForbiddenError('You do not have access to this order region.');
      }

      const existingNotes = existingTrip.notes ? existingTrip.notes.trim() : '';
      const combinedNotes = existingNotes
        ? `${existingNotes}\n${input.auditEntry}`
        : input.auditEntry;

      const updated = await tx.trip.update({
        where: {
          id: tripId,
          recoveryOrderId: null,
          status: input.expectedStatus as Prisma.TripWhereInput['status'],
          ...(input.regionIds && { pickupRegionId: { in: input.regionIds } }),
          updatedAt: existingTrip.updatedAt,
        },
        data: {
          status: 'INTERRUPTED',
          recoveryDetails: {
            interruptionReason: input.reason,
            actorUserId: input.adminId,
            recordedAt: input.interruptedAt.toISOString(),
            notes: input.notes ?? null,
            interruptedAt: input.interruptedAt.toISOString(),
            requiresRescueDriver: input.requiresRescueDriver,
            strandedLatitude: input.latitude ?? null,
            strandedLongitude: input.longitude ?? null,
          },
          notes: combinedNotes.slice(-2000),
          closure: {
            upsert: {
              create: {
                outcome: 'INTERRUPTED',
                closureNote: input.reason,
                closureNotedAt: input.interruptedAt,
              },
              update: {
                outcome: 'INTERRUPTED',
                closureNote: input.reason,
                closureNotedAt: input.interruptedAt,
              },
            },
          },
        },
        include: tripRecoveryInclude,
      });

      return this.mapPrismaToEntity(updated, {
        interruptionReason: input.reason,
        interruptedAt: input.interruptedAt,
        requiresRescueDriver: input.requiresRescueDriver,
        strandedLatitude:
          input.latitude !== undefined && input.latitude !== null
            ? input.latitude
            : existingTrip.route
              ? Number(existingTrip.route.pickupLatitude)
              : null,
        strandedLongitude:
          input.longitude !== undefined && input.longitude !== null
            ? input.longitude
            : existingTrip.route
              ? Number(existingTrip.route.pickupLongitude)
              : null,
      });
    }).catch(rethrowRecoveryConflict);
  }

  /**
   * Executes atomic trip failure and appends audit note.
   */
  async failTrip(
    tripId: string,
    input: FailTripRepoInput
  ): Promise<AdminTripRecoveryEntity> {
    return this.prisma.$transaction(async (tx) => {
      const existingTrip = await tx.trip.findUnique({
        where: { id: tripId },
      });

      if (!existingTrip) {
        throw new Error(`Trip ${tripId} not found during atomic failure transaction`);
      }
      if (input.regionIds && existingTrip.orderId) {
        const order = await tx.order.findFirst({
          where: { id: existingTrip.orderId, pickupRegionId: { in: input.regionIds } },
          select: { id: true },
        });
        if (!order) throw new ForbiddenError('You do not have access to this order region.');
      }

      const existingNotes = existingTrip.notes ? existingTrip.notes.trim() : '';
      const combinedNotes = existingNotes
        ? `${existingNotes}\n${input.auditEntry}`
        : input.auditEntry;

      const updated = await tx.trip.update({
        where: {
          id: tripId,
          recoveryOrderId: null,
          status: input.expectedStatus as Prisma.TripWhereInput['status'],
          ...(input.regionIds && { pickupRegionId: { in: input.regionIds } }),
          updatedAt: existingTrip.updatedAt,
        },
        data: {
          status: 'FAILED',
          recoveryDetails: {
            ...(existingTrip.recoveryDetails as RecoveryDetails | null),
            cargoStatus: input.cargoStatus,
            failureReason: input.reason,
            failedBy: input.adminId,
            failedAt: input.failedAt.toISOString(),
            failureNotes: input.notes ?? null,
          },
          notes: combinedNotes.slice(-2000),
          execution: {
            upsert: {
              create: {
                endedAt: input.failedAt,
              },
              update: {
                endedAt: input.failedAt,
              },
            },
          },
          closure: {
            upsert: {
              create: {
                outcome: 'FAILED',
                closureNote: input.reason,
                closureNotedAt: input.failedAt,
              },
              update: {
                outcome: 'FAILED',
                closureNote: input.reason,
                closureNotedAt: input.failedAt,
              },
            },
          },
        },
        include: tripRecoveryInclude,
      });

      return this.mapPrismaToEntity(updated, {
        interruptionReason: input.reason,
        cargoStatus: input.cargoStatus,
      });
    }).catch(rethrowRecoveryConflict);
  }

  /**
   * Executes atomic trip cancellation and appends audit note.
   */
  async cancelTrip(
    tripId: string,
    input: CancelTripRepoInput
  ): Promise<AdminTripRecoveryEntity> {
    return this.prisma.$transaction(async (tx) => {
      const existingTrip = await tx.trip.findUnique({
        where: { id: tripId },
      });

      if (!existingTrip) {
        throw new Error(`Trip ${tripId} not found during atomic cancellation transaction`);
      }
      if (input.regionIds && existingTrip.orderId) {
        const order = await tx.order.findFirst({
          where: { id: existingTrip.orderId, pickupRegionId: { in: input.regionIds } },
          select: { id: true },
        });
        if (!order) throw new ForbiddenError('You do not have access to this order region.');
      }

      const existingNotes = existingTrip.notes ? existingTrip.notes.trim() : '';
      const combinedNotes = existingNotes
        ? `${existingNotes}\n${input.auditEntry}`
        : input.auditEntry;

      const updated = await tx.trip.update({
        where: {
          id: tripId,
          recoveryOrderId: null,
          status: input.expectedStatus as Prisma.TripWhereInput['status'],
          ...(input.regionIds && { pickupRegionId: { in: input.regionIds } }),
          updatedAt: existingTrip.updatedAt,
        },
        data: {
          status: 'CANCELLED',
          recoveryDetails: {
            ...(existingTrip.recoveryDetails as RecoveryDetails | null),
            dispositionCode: input.dispositionCode,
            cancelledBy: input.adminId,
            cancelledAt: input.cancelledAt.toISOString(),
            cancellationNotes: input.notes ?? null,
          },
          notes: combinedNotes.slice(-2000),
          execution: {
            upsert: {
              create: {
                endedAt: input.cancelledAt,
              },
              update: {
                endedAt: input.cancelledAt,
              },
            },
          },
          closure: {
            upsert: {
              create: {
                outcome: 'CANCELLED',
                closureNote: input.dispositionCode,
                closureNotedAt: input.cancelledAt,
              },
              update: {
                outcome: 'CANCELLED',
                closureNote: input.dispositionCode,
                closureNotedAt: input.cancelledAt,
              },
            },
          },
        },
        include: tripRecoveryInclude,
      });

      return this.mapPrismaToEntity(updated, {
        dispositionCode: input.dispositionCode,
      });
    }).catch(rethrowRecoveryConflict);
  }

  async spawnRescueTrip(
    parentTripId: string,
    input: RecoverTripRepoInput,
  ): Promise<{ rescueTrip: AdminTripRecoveryEntity; parentTrip: AdminTripRecoveryEntity }> {
    return this.prisma.$transaction(async (tx) => {
      const source = await tx.trip.findUnique({
        where: { id: parentTripId },
        include: { route: true, contact: true, order: true, execution: true },
      });
      if (!source?.order || !source.route || source.entityType !== 'B2B') {
        throw new ConflictError('This trip is no longer the current B2B attempt.');
      }
      const order = source.order;
      if (input.regionIds && (
        !source.pickupRegionId || !input.regionIds.includes(source.pickupRegionId) ||
        !order.pickupRegionId || !input.regionIds.includes(order.pickupRegionId)
      )) {
        throw new ForbiddenError('You do not have access to this order and trip region.');
      }

      const driverRegion = source.pickupRegionId;
      await lockDriverTripSchedule(tx, input.rescueDriverId);
      const driver = await tx.driver.findFirst({
        where: {
          id: input.rescueDriverId,
          status: 'ACTIVE',
          ...(driverRegion && {
            OR: [{ regionId: driverRegion }, { assignedRegions: { some: { regionId: driverRegion } } }],
          }),
          trips: { none: { status: { in: ACTIVE_TRIP_STATUSES } } },
        },
        select: { id: true },
      });
      if (!driver || driver.id === source.driverId) {
        throw new BadRequestError('Choose an available replacement driver in the trip region.');
      }

      const parent = await tx.trip.update({
        where: { id: parentTripId, orderId: order.id, status: input.expectedStatus as Prisma.TripWhereInput['status'], updatedAt: source.updatedAt },
        data: {
          orderId: null,
          recoveryOrderId: order.id,
          notes: [source.notes, input.parentAuditEntry].filter(Boolean).join('\n').slice(-2000),
        },
        include: tripRecoveryInclude,
      });
      await tx.order.update({
        where: { id: order.id, status: { in: ['DRIVER_ASSIGNED', 'ONGOING'] }, updatedAt: order.updatedAt },
        data: { status: 'DRIVER_ASSIGNED' },
      });

      const { tripId: _routeTripId, ...route } = source.route;
      const { tripId: _contactTripId, ...contact } = source.contact ?? {};
      const recovery = source.recoveryDetails as RecoveryDetails | null;
      const fromIncident = source.status === 'INTERRUPTED' &&
        recovery?.strandedLatitude != null && recovery.strandedLongitude != null;
      const pickup = fromIncident
        ? {
            pickupAddress: 'Incident location',
            pickupShortName: 'Incident location',
            routeShortLabel: null,
            pickupLatitude: recovery.strandedLatitude!,
            pickupLongitude: recovery.strandedLongitude!,
            ...estimateTransit(
              { latitude: recovery.strandedLatitude!, longitude: recovery.strandedLongitude! },
              { latitude: Number(route.destinationLatitude), longitude: Number(route.destinationLongitude) },
            ),
          }
        : {};
      const rescueTrip = await tx.trip.create({
        data: {
          code: input.rescueTripCode,
          orderId: order.id,
          parentTripId,
          driverId: driver.id,
          pickupRegionId: source.pickupRegionId,
          entityType: source.entityType,
          category: source.category,
          otpRequired: source.otpRequired,
          scheduledAt: input.spawnedAt,
          company: source.company,
          notes: input.rescueNotes,
          customChecklistConfig: source.customChecklistConfig ?? Prisma.DbNull,
          contact: source.contact ? { create: contact as Prisma.TripContactCreateWithoutTripInput } : undefined,
          route: {
            create: { ...route, ...pickup },
          },
          execution: {
            create: {
              dropOtp: order.deliveryOtp ?? source.execution?.dropOtp,
              yardReceiverOtp: order.yardReceiverOtp ?? source.execution?.yardReceiverOtp,
            },
          },
          activityLogs: {
            create: {
              eventType: 'DRIVER_ASSIGNED',
              actorType: 'ADMIN',
              actorUserId: input.adminId,
              fromDriverId: source.driverId,
              toDriverId: driver.id,
              summary: 'Replacement attempt assigned',
              reason: input.rescueNotes.slice(0, 1000),
              metadata: { parentTripId },
            },
          },
        },
        include: tripRecoveryInclude,
      });
      return { parentTrip: this.mapPrismaToEntity(parent), rescueTrip: this.mapPrismaToEntity(rescueTrip) };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }).catch(rethrowRecoveryConflict);
  }

  async cancelOrderAfterAttempt(tripId: string, reason: string, adminId: string, regionIds?: string[]) {
    return this.prisma.$transaction(async (tx) => {
      const source = await tx.trip.findUnique({ where: { id: tripId }, include: { order: { include: { fare: true } } } });
      const order = source?.order;
      if (!source || !order || source.entityType !== 'B2B' || !['FAILED', 'CANCELLED'].includes(source.status)) {
        throw new ConflictError('Only the current failed or cancelled B2B attempt can cancel its order.');
      }
      if (regionIds && (
        !source.pickupRegionId || !regionIds.includes(source.pickupRegionId) ||
        !order.pickupRegionId || !regionIds.includes(order.pickupRegionId)
      )) {
        throw new ForbiddenError('You do not have access to this order and trip region.');
      }
      const updated = await tx.order.update({
        where: {
          id: order.id,
          updatedAt: order.updatedAt,
          status: { in: ['DRIVER_ASSIGNED', 'ONGOING'] },
          trip: { id: source.id, status: source.status },
        },
        data: {
          status: 'CANCELLED',
          cancellation: {
            create: { cancelledAt: new Date(), cancelledBy: adminId, cancellationReason: reason },
          },
        },
      });
      if (order.companyId && order.fare?.amount?.gt(0)) {
        await releaseReservedCredit(tx, order.companyId, order.fare.amount);
      }
      return { orderId: updated.id, orderCode: updated.code, companyId: updated.companyId };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }).catch(rethrowRecoveryConflict);
  }

  private mapPrismaToEntity(
    raw: TripRecoveryRow,
    soft?: {
      interruptionReason?: string | null;
      interruptedAt?: Date | null;
      requiresRescueDriver?: boolean;
      strandedLatitude?: number | null;
      strandedLongitude?: number | null;
      dispositionCode?: string | null;
      cargoStatus?: string | null;
    }
  ): AdminTripRecoveryEntity {
    const route = raw.route;
    const execution = raw.execution;
    const closure = raw.closure;
    const recovery = raw.recoveryDetails as RecoveryDetails | null;

    return {
      id: raw.id,
      code: raw.code,
      orderId: raw.orderId,
      pickupRegionId: raw.pickupRegionId,
      recoveryOrderId: raw.recoveryOrderId,
      driverId: raw.driverId,
      status: raw.status as TripRecoveryStatus,
      scheduledAt: raw.scheduledAt,
      startedAt: execution?.startedAt ?? null,
      endedAt: execution?.endedAt ?? null,
      pickupLatitude: route ? Number(route.pickupLatitude) : 0,
      pickupLongitude: route ? Number(route.pickupLongitude) : 0,
      destinationLatitude: route ? Number(route.destinationLatitude) : 0,
      destinationLongitude: route ? Number(route.destinationLongitude) : 0,
      pickupAddress: route?.pickupAddress ?? '',
      dropAddress: route?.dropAddress ?? '',
      strandedLatitude: soft?.strandedLatitude ?? recovery?.strandedLatitude ?? null,
      strandedLongitude: soft?.strandedLongitude ?? recovery?.strandedLongitude ?? null,
      requiresRescueDriver: soft?.requiresRescueDriver ?? recovery?.requiresRescueDriver ?? false,
      interruptionReason: soft?.interruptionReason ?? recovery?.interruptionReason ?? closure?.closureNote ?? null,
      interruptedAt: soft?.interruptedAt ?? (recovery?.interruptedAt ? new Date(recovery.interruptedAt) : null),
      dispositionCode: soft?.dispositionCode ?? recovery?.dispositionCode ?? null,
      cargoStatus: soft?.cargoStatus ?? recovery?.cargoStatus ?? null,
      parentTripId: raw.parentTripId,
      dropOtp: execution?.dropOtp ?? null,
      notes: raw.notes ?? null,
      closureNote: closure?.closureNote ?? null,
      createdAt: raw.createdAt,
      updatedAt: raw.updatedAt,
      driver: raw.driver
        ? {
            id: raw.driver.id,
            fullName: raw.driver.user?.fullName ?? '',
            phone: raw.driver.user?.phone ?? '',
            driverCode: raw.driver.driverCode,
            vehicleNumber: null,
          }
        : null,
      order: raw.order
        ? {
            id: raw.order.id,
            code: raw.order.code,
            companyId: raw.order.companyId,
            status: raw.order.status,
            contactName: raw.order.contact?.contactName ?? null,
            contactPhone: raw.order.contact?.contactPhone ?? null,
          }
        : null,
    };
  }
}

function rethrowRecoveryConflict(error: unknown): never {
  if (error instanceof Prisma.PrismaClientKnownRequestError && ['P2025', 'P2034', 'P2002'].includes(error.code)) {
    throw new ConflictError('The trip or order changed. Refresh and try again.');
  }
  throw error;
}
