/**
 * ==============================================================================
 * Admin Recovery Repository (ADM-026 through ADM-030)
 * File: src/modules/admin-recovery/repositories/admin-recovery.repository.ts
 *
 * Implements database queries and atomic transactions for Breakdown, Interruption & Recovery Lifecycle.
 * Removed recovery columns (parentTripId, interruption*, stranded*, requiresRescueDriver,
 * dispositionCode, cargoStatus) are not read or written — entity fields return null/false stubs.
 * ==============================================================================
 */

import { PrismaClient, Prisma } from '@prisma/client';
import {
  AdminTripRecoveryEntity,
  IAdminRecoveryRepository,
  InterruptTripRepoInput,
  FailTripRepoInput,
  CancelTripRepoInput,
  RecoverTripRepoInput,
  RescueDriverSummaryDto,
  TripRecoveryStatus,
} from '../types/admin-recovery.types.js';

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
        status: { in: ['ASSIGNED', 'ONGOING'] },
      },
    });

    return activeCount > 0;
  }

  /**
   * Executes atomic trip interruption and appends audit note.
   * Does not write removed interruption/stranded/rescue columns.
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

      const existingNotes = existingTrip.notes ? existingTrip.notes.trim() : '';
      const combinedNotes = existingNotes
        ? `${existingNotes}\n${input.auditEntry}`
        : input.auditEntry;

      const updated = await tx.trip.update({
        where: { id: tripId },
        data: {
          status: 'INTERRUPTED',
          notes: combinedNotes,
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

      // Soft-map removed fields for API stability (not persisted)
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
    });
  }

  /**
   * Executes atomic trip failure and appends audit note.
   * cargoStatus / interruptionReason columns removed — echoed via soft-map only.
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

      const existingNotes = existingTrip.notes ? existingTrip.notes.trim() : '';
      const combinedNotes = existingNotes
        ? `${existingNotes}\n${input.auditEntry}`
        : input.auditEntry;

      const updated = await tx.trip.update({
        where: { id: tripId },
        data: {
          status: 'FAILED',
          notes: combinedNotes,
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
    });
  }

  /**
   * Executes atomic trip cancellation and appends audit note.
   * dispositionCode column removed — echoed via soft-map only.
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

      const existingNotes = existingTrip.notes ? existingTrip.notes.trim() : '';
      const combinedNotes = existingNotes
        ? `${existingNotes}\n${input.auditEntry}`
        : input.auditEntry;

      const updated = await tx.trip.update({
        where: { id: tripId },
        data: {
          status: 'CANCELLED',
          notes: combinedNotes,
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
    });
  }

  /**
   * Soft-disabled: parentTripId / rescue linkage columns removed from schema.
   * Does not create child trips or write removed columns.
   */
  async spawnRescueTrip(
    _parentTripId: string,
    _input: RecoverTripRepoInput
  ): Promise<{ rescueTrip: AdminTripRecoveryEntity; parentTrip: AdminTripRecoveryEntity }> {
    throw new Error(
      'Rescue recovery trip spawning is disabled: parentTripId and rescue linkage columns have been removed'
    );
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
      parentTripId?: string | null;
    }
  ): AdminTripRecoveryEntity {
    const route = raw.route;
    const execution = raw.execution;
    const closure = raw.closure;

    return {
      id: raw.id,
      code: raw.code,
      orderId: raw.orderId,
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
      // Removed recovery columns — null/false unless soft-mapped from request for response stability
      strandedLatitude: soft?.strandedLatitude ?? null,
      strandedLongitude: soft?.strandedLongitude ?? null,
      requiresRescueDriver: soft?.requiresRescueDriver ?? false,
      interruptionReason: soft?.interruptionReason ?? closure?.closureNote ?? null,
      interruptedAt: soft?.interruptedAt ?? null,
      dispositionCode: soft?.dispositionCode ?? null,
      cargoStatus: soft?.cargoStatus ?? null,
      parentTripId: soft?.parentTripId ?? null,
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
