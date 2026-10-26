/**
 * ==============================================================================
 * Admin Recovery Repository (ADM-026 through ADM-030)
 * File: src/modules/admin-recovery/repositories/admin-recovery.repository.ts
 *
 * Implements database queries and atomic transactions for Breakdown, Interruption & Recovery Lifecycle.
 * Adheres strictly to GEMINI.md Commandment 2 (Clean Architecture & Data Access Encapsulation).
 * ==============================================================================
 */

import { PrismaClient } from '@prisma/client';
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

export class PrismaAdminRecoveryRepository implements IAdminRecoveryRepository {
  constructor(private readonly prisma: PrismaClient) {}

  /**
   * Finds a trip by ID with linked driver and order
   */
  async findTripById(tripId: string): Promise<AdminTripRecoveryEntity | null> {
    const trip = await this.prisma.trip.findUnique({
      where: { id: tripId },
      include: {
        driver: {
          select: {
            id: true,
            fullName: true,
            phone: true,
            driverCode: true,
          },
        },
        order: {
          select: {
            id: true,
            code: true,
            companyId: true,
            status: true,
            contactName: true,
            contactPhone: true,
          },
        },
      },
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
        fullName: true,
        phone: true,
        driverCode: true,
        status: true,
      },
    });

    if (!driver) {
      return null;
    }
    return { ...driver, vehicleNumber: null };
  }

  /**
   * Checks whether the driver is currently engaged in an active trip
   */
  async isDriverCurrentlyAssigned(driverId: string): Promise<boolean> {
    const activeCount = await this.prisma.trip.count({
      where: {
        driverId,
        status: { in: ['ASSIGNED', 'ONGOING'] as any },
      },
    });

    return activeCount > 0;
  }

  /**
   * Executes atomic trip interruption and appends audit note
   */
  async interruptTrip(
    tripId: string,
    input: InterruptTripRepoInput
  ): Promise<AdminTripRecoveryEntity> {
    return this.prisma.$transaction(async (tx) => {
      const existingTrip = await tx.trip.findUnique({
        where: { id: tripId },
      });

      if (!existingTrip) {
        throw new Error(`Trip ${tripId} not found during atomic interruption transaction`);
      }

      const existingNotes = existingTrip.notes ? existingTrip.notes.trim() : '';
      const combinedNotes = existingNotes
        ? `${existingNotes}\n${input.auditEntry}`
        : input.auditEntry;

      const strandedLat =
        input.latitude !== undefined && input.latitude !== null
          ? input.latitude
          : existingTrip.pickupLatitude;

      const strandedLng =
        input.longitude !== undefined && input.longitude !== null
          ? input.longitude
          : existingTrip.pickupLongitude;

      const updated = await tx.trip.update({
        where: { id: tripId },
        data: {
          status: 'INTERRUPTED' as any,
          outcome: 'INTERRUPTED' as any,
          interruptedAt: input.interruptedAt,
          interruptionReason: input.reason,
          requiresRescueDriver: input.requiresRescueDriver,
          strandedLatitude: strandedLat,
          strandedLongitude: strandedLng,
          notes: combinedNotes,
        },
        include: {
          driver: {
            select: {
              id: true,
              fullName: true,
              phone: true,
              driverCode: true,
            },
          },
          order: {
            select: {
              id: true,
              code: true,
              companyId: true,
              status: true,
              contactName: true,
              contactPhone: true,
            },
          },
        },
      });

      return this.mapPrismaToEntity(updated);
    });
  }

  /**
   * Executes atomic trip failure, sets cargo status, and appends audit note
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
          status: 'FAILED' as any,
          outcome: 'FAILED' as any,
          cargoStatus: input.cargoStatus,
          interruptionReason: input.reason,
          endedAt: input.failedAt,
          notes: combinedNotes,
        },
        include: {
          driver: {
            select: {
              id: true,
              fullName: true,
              phone: true,
              driverCode: true,
            },
          },
          order: {
            select: {
              id: true,
              code: true,
              companyId: true,
              status: true,
              contactName: true,
              contactPhone: true,
            },
          },
        },
      });

      return this.mapPrismaToEntity(updated);
    });
  }

  /**
   * Executes atomic trip cancellation, sets operational disposition code, and appends audit note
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
          status: 'CANCELLED' as any,
          outcome: 'CANCELLED' as any,
          dispositionCode: input.dispositionCode,
          endedAt: input.cancelledAt,
          notes: combinedNotes,
        },
        include: {
          driver: {
            select: {
              id: true,
              fullName: true,
              phone: true,
              driverCode: true,
            },
          },
          order: {
            select: {
              id: true,
              code: true,
              companyId: true,
              status: true,
              contactName: true,
              contactPhone: true,
            },
          },
        },
      });

      return this.mapPrismaToEntity(updated);
    });
  }

  /**
   * Atomically spawns a child rescue trip and updates parent interrupted trip
   */
  async spawnRescueTrip(
    parentTripId: string,
    input: RecoverTripRepoInput
  ): Promise<{ rescueTrip: AdminTripRecoveryEntity; parentTrip: AdminTripRecoveryEntity }> {
    return this.prisma.$transaction(async (tx) => {
      const parent = await tx.trip.findUnique({
        where: { id: parentTripId },
      });

      if (!parent) {
        throw new Error(`Parent trip ${parentTripId} not found during rescue spawn transaction`);
      }

      const pickupLat = parent.strandedLatitude ?? parent.pickupLatitude;
      const pickupLng = parent.strandedLongitude ?? parent.pickupLongitude;

      const rescue = await tx.trip.create({
        data: {
          code: input.rescueTripCode,
          parentTripId: parentTripId,
          driverId: input.rescueDriverId,
          orderId: null,
          status: 'ASSIGNED' as any,
          outcome: 'ONGOING' as any,
          company: parent.company,
          vehicleNeeded: parent.vehicleNeeded,
          distanceKm: parent.distanceKm,
          etaMinutes: parent.etaMinutes,
          contactName: parent.contactName,
          contactPhone: parent.contactPhone,
          contactCompanyLabel: parent.contactCompanyLabel,
          scheduledAt: input.spawnedAt,
          pickupLatitude: pickupLat,
          pickupLongitude: pickupLng,
          destinationLatitude: parent.destinationLatitude,
          destinationLongitude: parent.destinationLongitude,
          pickupAddress: `[RESCUE] ${parent.pickupAddress} (Stranded Location)`,
          dropAddress: parent.dropAddress,
          dropOtp: parent.dropOtp,
          notes: input.rescueNotes,
        },
        include: {
          driver: {
            select: {
              id: true,
              fullName: true,
              phone: true,
              driverCode: true,
            },
          },
          order: {
            select: {
              id: true,
              code: true,
              companyId: true,
              status: true,
              contactName: true,
              contactPhone: true,
            },
          },
        },
      });

      const parentExistingNotes = parent.notes ? parent.notes.trim() : '';
      const parentCombinedNotes = parentExistingNotes
        ? `${parentExistingNotes}\n${input.parentAuditEntry}`
        : input.parentAuditEntry;

      const updatedParent = await tx.trip.update({
        where: { id: parentTripId },
        data: {
          requiresRescueDriver: false,
          notes: parentCombinedNotes,
        },
        include: {
          driver: {
            select: {
              id: true,
              fullName: true,
              phone: true,
              driverCode: true,
            },
          },
          order: {
            select: {
              id: true,
              code: true,
              companyId: true,
              status: true,
              contactName: true,
              contactPhone: true,
            },
          },
        },
      });

      return {
        rescueTrip: this.mapPrismaToEntity(rescue),
        parentTrip: this.mapPrismaToEntity(updatedParent),
      };
    });
  }

  private mapPrismaToEntity(raw: any): AdminTripRecoveryEntity {
    return {
      id: raw.id,
      code: raw.code,
      orderId: raw.orderId,
      driverId: raw.driverId,
      status: raw.status as TripRecoveryStatus,
      scheduledAt: raw.scheduledAt,
      startedAt: raw.startedAt,
      endedAt: raw.endedAt,
      pickupLatitude: raw.pickupLatitude,
      pickupLongitude: raw.pickupLongitude,
      destinationLatitude: raw.destinationLatitude,
      destinationLongitude: raw.destinationLongitude,
      pickupAddress: raw.pickupAddress,
      dropAddress: raw.dropAddress,
      strandedLatitude: raw.strandedLatitude ?? null,
      strandedLongitude: raw.strandedLongitude ?? null,
      requiresRescueDriver: Boolean(raw.requiresRescueDriver),
      interruptionReason: raw.interruptionReason ?? null,
      interruptedAt: raw.interruptedAt ?? null,
      dispositionCode: raw.dispositionCode ?? null,
      cargoStatus: raw.cargoStatus ?? null,
      parentTripId: raw.parentTripId ?? null,
      dropOtp: raw.dropOtp ?? null,
      notes: raw.notes ?? null,
      closureNote: raw.closureNote ?? null,
      createdAt: raw.createdAt,
      updatedAt: raw.updatedAt,
      driver: raw.driver
        ? {
            id: raw.driver.id,
            fullName: raw.driver.fullName,
            phone: raw.driver.phone,
            driverCode: raw.driver.driverCode,
            vehicleNumber: null,
          }
        : null,
      order: raw.order ?? null,
    };
  }
}
