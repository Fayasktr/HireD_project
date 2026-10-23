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
            vehicleNumber: true,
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
              vehicleNumber: true,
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
              vehicleNumber: true,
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
              vehicleNumber: true,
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
      driver: raw.driver ?? null,
      order: raw.order ?? null,
    };
  }
}
