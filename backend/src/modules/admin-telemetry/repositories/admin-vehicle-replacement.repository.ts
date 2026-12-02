/**
 * ==============================================================================
 * Admin Vehicle Replacement Repository: Prisma ORM Implementation (ADM-021 / US-051)
 * File: admin-vehicle-replacement.repository.ts (Full Dot Notation per agent.md)
 * Encapsulates all data access and atomic transactions for vehicle replacement
 * ==============================================================================
 */

import { ConflictError } from '@/shared/errors/app.error.js';
import { ACTIVE_TRIP_STATUSES } from '@/shared/utils/dashboard-trip-delay.util.js';
import { Prisma, PrismaClient } from '@prisma/client';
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
        notes: true,
        route: {
          select: {
            vehicleNeeded: true,
            pickupLatitude: true,
            pickupLongitude: true,
          },
        },
        execution: {
          select: {
            startLatitude: true,
            startLongitude: true,
          },
        },
        order: {
          select: {
            id: true,
            code: true,
            companyId: true,
            vehicleRequirement: {
              select: {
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
        },
      },
    });

    if (!record) {
      return null;
    }

    const vehicleReq = record.order?.vehicleRequirement ?? null;

    return {
      id: record.id,
      code: record.code,
      status: record.status,
      driverId: record.driverId,
      orderId: record.orderId,
      vehicleNeeded: record.route?.vehicleNeeded ?? '',
      notes: record.notes,
      startLatitude: record.execution?.startLatitude ?? null,
      startLongitude: record.execution?.startLongitude ?? null,
      pickupLatitude: record.route?.pickupLatitude ?? 0,
      pickupLongitude: record.route?.pickupLongitude ?? 0,
      order: record.order
        ? {
            id: record.order.id,
            code: record.order.code,
            companyId: record.order.companyId,
            vehicleId: vehicleReq?.vehicleId ?? null,
            vehicle: vehicleReq?.vehicle
              ? {
                  id: vehicleReq.vehicle.id,
                  registrationNumber: vehicleReq.vehicle.registrationNumber,
                  makeAndModel: vehicleReq.vehicle.makeAndModel,
                }
              : null,
          }
        : null,
    };
  }

  /**
   * Retrieves candidate replacement vehicle by ID
   */
  async listReplacementVehicles(companyId: string, currentVehicleId: string | null) {
    return this.prisma.companyVehicle.findMany({
      where: {
        companyId,
        ...availableVehicleFilter,
        ...(currentVehicleId && { id: { not: currentVehicleId } }),
      },
      select: { id: true, registrationNumber: true, makeAndModel: true },
      orderBy: { registrationNumber: 'asc' },
    });
  }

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
          vehicleRequirement: {
            vehicleId,
          },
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
      const current = await tx.orderVehicleRequirement.findUnique({
        where: { orderId: input.orderId },
        select: { vehicleId: true },
      });
      const available = await tx.companyVehicle.findFirst({
        where: { id: input.newVehicleId, companyId: input.expectedCompanyId, ...availableVehicleFilter },
        select: { id: true },
      });
      if ((current?.vehicleId ?? null) !== input.expectedVehicleId || !available) {
        throw new ConflictError('The vehicle assignment changed. Refresh and choose an available vehicle.');
      }

      const updatedRequirement = await tx.orderVehicleRequirement.upsert({
        where: { orderId: input.orderId },
        create: {
          orderId: input.orderId,
          vehicleId: input.newVehicleId,
          vehicleNeeded: input.newVehicleMakeAndModel,
        },
        update: {
          vehicleId: input.newVehicleId,
          vehicleNeeded: input.newVehicleMakeAndModel,
        },
        select: {
          orderId: true,
          vehicleId: true,
        },
      });

      await tx.tripRoute.update({
        where: { tripId: input.tripId },
        data: {
          vehicleNeeded: input.newVehicleMakeAndModel,
        },
      });

      const updatedTrip = await tx.trip.update({
        where: { id: input.tripId, status: 'ONGOING', orderId: input.orderId },
        data: {
          notes: input.auditNote,
        },
        select: {
          id: true,
          code: true,
          status: true,
          orderId: true,
          notes: true,
          route: {
            select: {
              vehicleNeeded: true,
            },
          },
        },
      });

      return {
        trip: {
          id: updatedTrip.id,
          code: updatedTrip.code,
          status: updatedTrip.status,
          orderId: updatedTrip.orderId,
          vehicleNeeded: updatedTrip.route?.vehicleNeeded ?? input.newVehicleMakeAndModel,
          notes: updatedTrip.notes,
        },
        order: {
          id: updatedRequirement.orderId,
          vehicleId: updatedRequirement.vehicleId,
        },
      };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }).catch((error: unknown) => {
      if (error instanceof Prisma.PrismaClientKnownRequestError && ['P2025', 'P2034'].includes(error.code)) {
        throw new ConflictError('The trip or vehicle assignment changed. Refresh and try again.');
      }
      throw error;
    });
  }
}

const availableVehicleFilter = {
  isAvailable: true,
  deletedAt: null,
  orderVehicleRequirements: {
    none: { order: { trip: { status: { in: ACTIVE_TRIP_STATUSES } } } },
  },
  secondaryOrderVehicleRequirements: {
    none: { order: { trip: { status: { in: ACTIVE_TRIP_STATUSES } } } },
  },
} satisfies Prisma.CompanyVehicleWhereInput;
