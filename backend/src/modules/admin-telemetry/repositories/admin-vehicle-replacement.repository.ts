/**
 * ==============================================================================
 * Admin Vehicle Replacement Repository: Prisma ORM Implementation (ADM-021 / US-051)
 * File: admin-vehicle-replacement.repository.ts (Full Dot Notation per agent.md)
 * Encapsulates all data access and atomic transactions for vehicle replacement
 * ==============================================================================
 */

import { PrismaClient } from '@prisma/client';
import {
  IAdminVehicleReplacementRepository,
  TripForReplacementRecord,
  VehicleForReplacementRecord,
  ReplaceVehicleTxInput,
  ReplaceVehicleTxResult,
} from '../types/admin-vehicle-replacement.types.js';

export class PrismaAdminVehicleReplacementRepository implements IAdminVehicleReplacementRepository {
  constructor(private readonly prisma: PrismaClient) {}

  /**
   * Finds a trip with order and current vehicle details for replacement validation
   */
  public async findTripForReplacement(tripId: string): Promise<TripForReplacementRecord | null> {
    const record = await this.prisma.trip.findUnique({
      where: { id: tripId },
      select: {
        id: true,
        code: true,
        status: true,
        driverId: true,
        orderId: true,
        vehicleNeeded: true,
        notes: true,
        startLatitude: true,
        startLongitude: true,
        pickupLatitude: true,
        pickupLongitude: true,
        order: {
          select: {
            id: true,
            code: true,
            companyId: true,
            vehicleId: true,
            vehicle: {
              select: {
                id: true,
                registrationNumber: true,
                makeAndModel: true,
              },
            },
          },
        },
      },
    });

    return record as TripForReplacementRecord | null;
  }

  /**
   * Retrieves candidate replacement vehicle by ID
   */
  public async findVehicleById(vehicleId: string): Promise<VehicleForReplacementRecord | null> {
    const record = await this.prisma.companyVehicle.findUnique({
      where: { id: vehicleId },
      select: {
        id: true,
        companyId: true,
        makeAndModel: true,
        registrationNumber: true,
        transmission: true,
        fuelType: true,
        vehicleType: true,
        isAvailable: true,
        deletedAt: true,
      },
    });

    return record as VehicleForReplacementRecord | null;
  }

  /**
   * Checks whether the specified vehicle is currently engaged in an active ONGOING trip
   */
  public async isVehicleEngagedInActiveTrip(vehicleId: string, excludeTripId?: string): Promise<boolean> {
    const activeTrip = await this.prisma.trip.findFirst({
      where: {
        status: 'ONGOING',
        order: {
          vehicleId,
        },
        ...(excludeTripId ? { id: { not: excludeTripId } } : {}),
      },
      select: { id: true },
    });

    return activeTrip !== null;
  }

  /**
   * Executes atomic database update for mid-transit vehicle replacement
   */
  public async executeVehicleReplacement(input: ReplaceVehicleTxInput): Promise<ReplaceVehicleTxResult> {
    return this.prisma.$transaction(async (tx) => {
      const updatedOrder = await tx.order.update({
        where: { id: input.orderId },
        data: {
          vehicleId: input.newVehicleId,
          vehicleNeeded: input.newVehicleMakeAndModel,
        },
        select: {
          id: true,
          vehicleId: true,
        },
      });

      const updatedTrip = await tx.trip.update({
        where: { id: input.tripId },
        data: {
          vehicleNeeded: input.newVehicleMakeAndModel,
          notes: input.auditNote,
        },
        select: {
          id: true,
          code: true,
          status: true,
          orderId: true,
          vehicleNeeded: true,
          notes: true,
        },
      });

      return {
        trip: updatedTrip,
        order: updatedOrder,
      };
    });
  }
}
