/**
 * ==============================================================================
 * Admin Orders Prisma Repository Implementation
 * File: admin-orders.repository.ts
 *
 * Implements IAdminOrdersRepository using Prisma ORM.
 * Strictly adheres to GEMINI.md Clean Architecture & Commandment 2 & 4.
 * Encapsulates all database operations, transforms Decimal types, and enforces zero leaks.
 * ==============================================================================
 */

import crypto from 'node:crypto';
import {
  PrismaClient,
  Order as PrismaOrderModel,
  OrderStatus as PrismaOrderStatus,
  Trip as PrismaTripModel,
  TripStatus,
} from '@prisma/client';
import { prismaService } from '../../../shared/database/prisma.js';
import {
  AdminCompanySummaryDto,
  AdminOrderDetailCompanyDto,
  AdminOrderDetailTripDto,
  AdminOrderDetailEntity,
  AdminOrderEntity,
  AdminTripEntity,
  AcceptOrderRepoInput,
  AdjustFareRepoInput,
  CountTriageOrdersParams,
  CreateAdminOrderRepoInput,
  CreateTripFromOrderRepoInput,
  DispatchCandidateDriverDto,
  DispatchedOrderResult,
  FindTriageOrdersParams,
  IAdminOrdersRepository,
  OrderAttemptTreeDbRecord,
  OrderRecoveryTreeDbRecord,
  OrderRecoveryTreeDbTripRecord,
  RegenerateOrderOtpRepoInput,
  RegenerateOrderOtpResult,
  OverrideOtpLockoutRepoInput,
  OverrideOtpLockoutResult,
  OrderPayrollFreezeDbRecord,
  FreezeOrderPayrollRepoInput,
  FreezeOrderPayrollResult,
  OrderSplitPayoutDbRecord,
  OrderSplitPayoutTripDbRecord,
  SplitPayoutRepoInput,
  SplitPayoutResponseDto,
  SplitPayoutAllocationResultItemDto,
  OrderStatus,
  OrderSource,
  ReassignTripRepoInput,
  ReassignedTripDriverDto,
  RejectOrderRepoInput,
  SuggestedDriverDto,
  TriageOrderEntity,
} from '../types/admin-orders.types.js';

/**
 * Concrete Prisma implementation of the Admin Orders Repository
 */
export class PrismaAdminOrdersRepository implements IAdminOrdersRepository {
  constructor(private readonly prisma: PrismaClient = prismaService.client) {}

  private toPrismaOrderStatus(status: OrderStatus): PrismaOrderStatus {
    switch (status) {
      case OrderStatus.ASSIGNED:
        return PrismaOrderStatus.DRIVER_ASSIGNED;
      case OrderStatus.DELIVERED:
      case OrderStatus.CLOSED:
        return PrismaOrderStatus.COMPLETED;
      default:
        return status as PrismaOrderStatus;
    }
  }

  /**
   * Transforms a raw Prisma Order record into a domain AdminOrderEntity
   */
  private toDomain(record: PrismaOrderModel): AdminOrderEntity {
    return new AdminOrderEntity({
      id: record.id,
      code: record.code,
      status: record.status as OrderStatus,
      source: record.source as OrderSource,
      companyId: record.companyId || '',
      tripType: record.tripType,
      pickupAddress: record.pickupAddress || '',
      pickupLatitude: record.pickupLatitude !== null ? Number(record.pickupLatitude) : 0,
      pickupLongitude: record.pickupLongitude !== null ? Number(record.pickupLongitude) : 0,
      dropAddress: record.dropAddress || '',
      dropLatitude: record.dropLatitude !== null ? Number(record.dropLatitude) : 0,
      dropLongitude: record.dropLongitude !== null ? Number(record.dropLongitude) : 0,
      scheduledAt: record.scheduledAt ?? new Date(),
      vehicleNeeded: record.vehicleNeeded || '',
      automatic: record.automatic,
      isElectric: record.isElectric,
      contactName: record.contactName || '',
      contactPhone: record.contactPhone || '',
      notes: record.notes,
      distanceKm: record.distanceKm !== null ? Number(record.distanceKm) : null,
      etaMinutes: record.etaMinutes,
      amount: record.amount !== null ? Number(record.amount) : null,
      fareConfirmedAt: record.fareConfirmedAt,
      fareConfirmedBy: record.fareConfirmedBy,
      fareAdjustmentNote: record.fareAdjustmentNote,
      deliveryOtp: record.deliveryOtp,
      rejectionReason: record.rejectionReason,
      rejectionNotedAt: record.rejectionNotedAt,
      isPayrollFrozen: record.isPayrollFrozen,
      payrollFrozenAt: record.payrollFrozenAt,
      payrollFrozenBy: record.payrollFrozenBy,
      frozenDriverShare: record.frozenDriverShare !== null ? Number(record.frozenDriverShare) : null,
      frozenCompanyShare: record.frozenCompanyShare !== null ? Number(record.frozenCompanyShare) : null,
      splitPayoutAllocated: record.splitPayoutAllocated,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
    });
  }

  /**
   * Transforms a raw Prisma Trip record into a domain AdminTripEntity
   */
  private toTripDomain(record: PrismaTripModel): AdminTripEntity {
    return new AdminTripEntity({
      id: record.id,
      code: record.code,
      orderId: record.orderId,
      driverId: record.driverId,
      status: record.status,
      scheduledAt: record.scheduledAt,
      notes: record.notes,
      closureNote: record.closureNote,
    });
  }


  /**
   * Retrieves summary details of a corporate company by its primary key UUID
   */
  public async findCompanyById(companyId: string): Promise<AdminCompanySummaryDto | null> {
    const company = await this.prisma.company.findUnique({
      where: { id: companyId },
      select: {
        id: true,
        companyName: true,
        contactPerson: true,
        contactEmail: true,
        contactPhone: true,
        isActive: true,
      },
    });

    if (!company) {
      return null;
    }

    return {
      id: company.id,
      companyName: company.companyName,
      contactPerson: company.contactPerson,
      contactEmail: company.contactEmail,
      contactPhone: company.contactPhone,
      isActive: company.isActive,
    };
  }

  /**
   * Persists a new manual order record into PostgreSQL
   */
  public async createOrder(data: CreateAdminOrderRepoInput): Promise<AdminOrderEntity> {
    const created = await this.prisma.order.create({
      data: {
        code: data.code,
        status: this.toPrismaOrderStatus(data.status),
        source: data.source,
        companyId: data.companyId,
        tripType: data.tripType,
        pickupAddress: data.pickupAddress,
        pickupLatitude: data.pickupLatitude,
        pickupLongitude: data.pickupLongitude,
        dropAddress: data.dropAddress,
        dropLatitude: data.dropLatitude,
        dropLongitude: data.dropLongitude,
        scheduledAt: data.scheduledAt,
        vehicleNeeded: data.vehicleNeeded,
        automatic: data.automatic,
        isElectric: data.isElectric,
        contactName: data.contactName,
        contactPhone: data.contactPhone,
        notes: data.notes,
        distanceKm: data.distanceKm,
        etaMinutes: data.etaMinutes,
        amount: data.amount,
        fareConfirmedAt: data.fareConfirmedAt,
        deliveryOtp: data.deliveryOtp,
      },
    });

    return this.toDomain(created);
  }

  /**
   * Checks if an order with the specified unique code already exists
   */
  public async existsByCode(code: string): Promise<boolean> {
    const count = await this.prisma.order.count({
      where: { code },
    });
    return count > 0;
  }

  /**
   * Transforms a raw Prisma Order record with included company relation into a TriageOrderEntity
   */
  private toTriageDomain(
    record: PrismaOrderModel & {
      company: {
        id: string;
        companyName: string;
        contactPerson: string;
        contactPhone: string;
      } | null;
      vehicle: {
        vehicleType: string;
        fuelType: string;
        registrationNumber: string;
        makeAndModel: string;
      } | null;
    }
  ): TriageOrderEntity {
    return new TriageOrderEntity({
      id: record.id,
      code: record.code,
      status: record.status as OrderStatus,
      source: record.source as OrderSource,
      companyId: record.companyId || '',
      company: record.company
        ? {
            id: record.company.id,
            companyName: record.company.companyName,
            contactPerson: record.company.contactPerson,
            contactPhone: record.company.contactPhone,
          }
        : null,
      vehicle: record.vehicle
        ? {
            vehicleType: record.vehicle.vehicleType,
            fuelType: record.vehicle.fuelType,
            vehicleNumber: record.vehicle.registrationNumber,
            makeAndModel: record.vehicle.makeAndModel,
          }
        : null,
      tripType: record.tripType,
      pickupAddress: record.pickupAddress || '',
      pickupLatitude: record.pickupLatitude !== null ? Number(record.pickupLatitude) : 0,
      pickupLongitude: record.pickupLongitude !== null ? Number(record.pickupLongitude) : 0,
      dropAddress: record.dropAddress || '',
      dropLatitude: record.dropLatitude !== null ? Number(record.dropLatitude) : 0,
      dropLongitude: record.dropLongitude !== null ? Number(record.dropLongitude) : 0,
      scheduledAt: record.scheduledAt ?? new Date(),
      vehicleNeeded: record.vehicleNeeded || '',
      automatic: record.automatic,
      isElectric: record.isElectric,
      contactName: record.contactName || '',
      contactPhone: record.contactPhone || '',
      notes: record.notes,
      distanceKm: record.distanceKm !== null ? Number(record.distanceKm) : null,
      etaMinutes: record.etaMinutes,
      amount: record.amount !== null ? Number(record.amount) : null,
      fareConfirmedAt: record.fareConfirmedAt,
      fareConfirmedBy: record.fareConfirmedBy,
      fareAdjustmentNote: record.fareAdjustmentNote,
      deliveryOtp: record.deliveryOtp,
      rejectionReason: record.rejectionReason,
      rejectionNotedAt: record.rejectionNotedAt,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
    });
  }

  /**
   * Builds the Prisma where clause for triage inbox queries
   */
  private buildTriageWhere(params: CountTriageOrdersParams) {
    // 1. Status filter: default to RECEIVED and ACCEPTED if ALL_TRIAGE or unspecified
    const statusCondition =
      !params.status || params.status === 'ALL_TRIAGE'
        ? { in: [OrderStatus.RECEIVED, OrderStatus.ACCEPTED] }
        : params.status;

    // 2. Unassigned orders filter: trip is null OR trip status is CANCELLED
    const unassignedCondition = [
      { trip: null },
      { trip: { status: 'CANCELLED' as const } },
    ];

    const andConditions: any[] = [
      { status: statusCondition },
      { OR: unassignedCondition },
    ];

    // 3. CompanyId filter
    if (params.companyId) {
      andConditions.push({ companyId: params.companyId });
    }

    // 4. VehicleNeeded filter (case-insensitive partial match)
    if (params.vehicleNeeded) {
      andConditions.push({
        vehicleNeeded: { contains: params.vehicleNeeded, mode: 'insensitive' },
      });
    }

    // 5. Date filter (scheduled on YYYY-MM-DD)
    if (params.date) {
      const startDate = new Date(`${params.date}T00:00:00.000Z`);
      const endDate = new Date(`${params.date}T23:59:59.999Z`);
      andConditions.push({
        scheduledAt: {
          gte: startDate,
          lte: endDate,
        },
      });
    }

    // 6. Search filter (matching code, contactName, addresses, or company name)
    if (params.search && params.search.trim().length > 0) {
      const term = params.search.trim();
      andConditions.push({
        OR: [
          { code: { contains: term, mode: 'insensitive' } },
          { contactName: { contains: term, mode: 'insensitive' } },
          { pickupAddress: { contains: term, mode: 'insensitive' } },
          { dropAddress: { contains: term, mode: 'insensitive' } },
          { company: { companyName: { contains: term, mode: 'insensitive' } } },
        ],
      });
    }

    return {
      AND: andConditions,
    };
  }

  /**
   * Queries paginated triage orders with filtering, sorting, and nested company relation
   */
  public async findTriageOrders(params: FindTriageOrdersParams): Promise<TriageOrderEntity[]> {
    const where = this.buildTriageWhere(params);
    const records = await this.prisma.order.findMany({
      where,
      skip: params.skip,
      take: params.take,
      orderBy: {
        scheduledAt: params.sort ?? 'asc',
      },
      include: {
        company: {
          select: {
            id: true,
            companyName: true,
            contactPerson: true,
            contactPhone: true,
          },
        },
        vehicle: {
          select: {
            vehicleType: true,
            fuelType: true,
            registrationNumber: true,
            makeAndModel: true,
          },
        },
      },
    });

    return records.map((record) => this.toTriageDomain(record));
  }

  /**
   * Counts the total number of triage orders matching the filter criteria
   */
  public async countTriageOrders(params: CountTriageOrdersParams): Promise<number> {
    const where = this.buildTriageWhere(params);
    return this.prisma.order.count({ where });
  }

  /**
   * Retrieves full details of an order including corporate company and assigned trip (ADM-014 / US-034)
   */
  public async findOrderDetailsById(orderId: string): Promise<AdminOrderDetailEntity | null> {
    const record = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: {
        company: {
          select: {
            id: true,
            companyName: true,
            contactPerson: true,
            contactPhone: true,
            contactEmail: true,
          },
        },
        vehicle: {
          select: {
            vehicleType: true,
            fuelType: true,
            registrationNumber: true,
            makeAndModel: true,
          },
        },
        trip: {
          include: {
            driver: {
              select: {
                id: true,
                fullName: true,
                phone: true,
                vehicleTypes: true,
                fuelTypes: true,
                gearTypes: true,
              },
            },
          },
        },
      },
    });

    if (!record) {
      return null;
    }

    const companyDto: AdminOrderDetailCompanyDto | null = record.company
      ? {
          id: record.company.id,
          companyName: record.company.companyName,
          contactPerson: record.company.contactPerson,
          contactPhone: record.company.contactPhone,
          contactEmail: record.company.contactEmail,
        }
      : null;

    const tripDto: AdminOrderDetailTripDto | null = record.trip
      ? {
          id: record.trip.id,
          code: record.trip.code,
          status: record.trip.status,
          driverId: record.trip.driverId,
          driverName: record.trip.driver?.fullName ?? '',
          driverPhone: record.trip.driver?.phone ?? '',
          vehicleNumber: record.vehicle?.registrationNumber ?? null,
          scheduledAt: record.trip.scheduledAt.toISOString(),
          startedAt: record.trip.startedAt ? record.trip.startedAt.toISOString() : null,
          completedAt: record.trip.completedAt ? record.trip.completedAt.toISOString() : null,
        }
      : null;

    return new AdminOrderDetailEntity({
      id: record.id,
      code: record.code,
      status: record.status as OrderStatus,
      source: record.source as OrderSource,
      companyId: record.companyId || '',
      tripType: record.tripType,
      pickupAddress: record.pickupAddress || '',
      pickupLatitude: record.pickupLatitude !== null ? Number(record.pickupLatitude) : 0,
      pickupLongitude: record.pickupLongitude !== null ? Number(record.pickupLongitude) : 0,
      dropAddress: record.dropAddress || '',
      dropLatitude: record.dropLatitude !== null ? Number(record.dropLatitude) : 0,
      dropLongitude: record.dropLongitude !== null ? Number(record.dropLongitude) : 0,
      scheduledAt: record.scheduledAt ?? new Date(),
      vehicleNeeded: record.vehicleNeeded || '',
      automatic: record.automatic,
      isElectric: record.isElectric,
      contactName: record.contactName || '',
      contactPhone: record.contactPhone || '',
      notes: record.notes,
      distanceKm: record.distanceKm !== null ? Number(record.distanceKm) : null,
      etaMinutes: record.etaMinutes,
      amount: record.amount !== null ? Number(record.amount) : null,
      fareConfirmedAt: record.fareConfirmedAt,
      fareConfirmedBy: record.fareConfirmedBy,
      fareAdjustmentNote: record.fareAdjustmentNote,
      deliveryOtp: record.deliveryOtp,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
      company: companyDto,
      vehicle: record.vehicle
        ? {
            vehicleType: record.vehicle.vehicleType,
            fuelType: record.vehicle.fuelType,
            vehicleNumber: record.vehicle.registrationNumber,
            makeAndModel: record.vehicle.makeAndModel,
          }
        : null,
      trip: tripDto,
      cancellationFee: record.cancellationFee !== null ? Number(record.cancellationFee) : null,
      cancellationReason: record.cancellationReason,
      cancelledAt: record.cancelledAt,
      cancelledBy: record.cancelledBy,
      rejectionReason: record.rejectionReason,
      rejectionNotedAt: record.rejectionNotedAt,
    });
  }

  /**
   * Finds an order by its unique UUID (ADM-015 / US-035)
   */
  public async findOrderById(orderId: string): Promise<AdminOrderEntity | null> {
    const record = await this.prisma.order.findUnique({
      where: { id: orderId },
    });

    if (!record) {
      return null;
    }

    return this.toDomain(record);
  }

  /**
   * Updates an order status to ACCEPTED with commercial fare, OTP, and adjustment note (ADM-015 / US-035)
   */
  public async acceptOrder(orderId: string, data: AcceptOrderRepoInput): Promise<AdminOrderEntity> {
    const updated = await this.prisma.order.update({
      where: { id: orderId },
      data: {
        status: this.toPrismaOrderStatus(data.status),
        amount: data.amount,
        deliveryOtp: data.deliveryOtp,
        fareConfirmedAt: data.fareConfirmedAt,
        fareAdjustmentNote: data.fareAdjustmentNote,
      },
    });

    return this.toDomain(updated);
  }

  /**
   * Updates an order status to REJECTED with rejection reason and timestamp (ADM-016 / US-036)
   */
  public async rejectOrder(orderId: string, data: RejectOrderRepoInput): Promise<AdminOrderEntity> {
    const updated = await this.prisma.order.update({
      where: { id: orderId },
      data: {
        status: this.toPrismaOrderStatus(data.status),
        rejectionReason: data.rejectionReason,
        rejectionNotedAt: data.rejectionNotedAt,
      },
    });

    return this.toDomain(updated);
  }

  /**
   * Updates an order's commercial fare, audit adjustment note, and confirmation timestamp (ADM-017 / US-039)
   */
  public async adjustFare(orderId: string, data: AdjustFareRepoInput): Promise<AdminOrderEntity> {
    const updated = await this.prisma.order.update({
      where: { id: orderId },
      data: {
        amount: data.amount,
        fareAdjustmentNote: data.fareAdjustmentNote,
        fareConfirmedAt: data.fareConfirmedAt,
      },
    });

    return this.toDomain(updated);
  }

  /**
   * Finds matching active drivers for manual dispatch recommendations (ADM-014 / US-034)
   * - Active status
   * - Vehicle compatibility matching (case-insensitive substring/equality)
   * - Unavailable dates check (excludes drivers unavailable on scheduled date)
   * - Conflict check (excludes drivers with ASSIGNED/ONGOING trips within +/- 3 hours)
   * - Active trips count calculation
   * - Sorted by activeTripsCount asc, then fullName asc
   */
  public async findMatchingDriversForOrder(params: {
    vehicleNeeded: string;
    scheduledAt: Date | null;
    pickupLatitude?: number | null;
    pickupLongitude?: number | null;
  }): Promise<SuggestedDriverDto[]> {
    const drivers = await this.prisma.driver.findMany({
      where: {
        status: 'ACTIVE',
      },
      include: {
        unavailableDates: true,
        trips: {
          where: {
            status: { in: ['ASSIGNED', 'ONGOING'] },
          },
          select: {
            id: true,
            status: true,
            scheduledAt: true,
          },
        },
      },
    });

    const orderScheduledAt = params.scheduledAt;
    const orderDateStr = orderScheduledAt ? orderScheduledAt.toISOString().slice(0, 10) : null;
    const THREE_HOURS_MS = 3 * 60 * 60 * 1000;

    const matchedDrivers: SuggestedDriverDto[] = [];

    for (const driver of drivers) {
      // 1. Vehicle matching
      const orderVehicle = (params.vehicleNeeded || '').trim().toLowerCase();
      const vehicleMatches =
        orderVehicle.length > 0 &&
        driver.vehicleTypes.some((capability) => {
          const driverVehicle = capability.trim().toLowerCase();
          return (
            driverVehicle.length > 0 &&
            (driverVehicle.includes(orderVehicle) || orderVehicle.includes(driverVehicle))
          );
        });

      if (!vehicleMatches) {
        continue;
      }

      // 2. Availability check (exclude if driver marked unavailable on scheduledAt date)
      if (orderDateStr && driver.unavailableDates && driver.unavailableDates.length > 0) {
        const isUnavailable = driver.unavailableDates.some((item) => {
          const dStr =
            item.unavailableDate instanceof Date
              ? item.unavailableDate.toISOString().slice(0, 10)
              : String(item.unavailableDate).slice(0, 10);
          return dStr === orderDateStr;
        });
        if (isUnavailable) {
          continue;
        }
      }

      // 3. Conflict check (exclude if driver has trip within +/- 3 hours)
      if (orderScheduledAt && driver.trips && driver.trips.length > 0) {
        const orderMs = orderScheduledAt.getTime();
        const hasConflict = driver.trips.some((trip) => {
          const diffMs = Math.abs(trip.scheduledAt.getTime() - orderMs);
          return diffMs <= THREE_HOURS_MS;
        });
        if (hasConflict) {
          continue;
        }
      }

      // 4. Calculate active trips count (ASSIGNED or ONGOING)
      const activeTripsCount = driver.trips.length;

      matchedDrivers.push({
        id: driver.id,
        driverCode: driver.driverCode,
        fullName: driver.fullName,
        phone: driver.phone,
        district: driver.district ?? null,
        locality: driver.locality ?? null,
        vehicleType:
          driver.vehicleTypes.length > 0 ? driver.vehicleTypes.join(', ') : null,
        vehicleNumber: null,
        vehicleModel: null,
        activeTripsCount,
      });
    }

    // 5. Sort by activeTripsCount asc, then fullName asc
    matchedDrivers.sort((a, b) => {
      if (a.activeTripsCount !== b.activeTripsCount) {
        return a.activeTripsCount - b.activeTripsCount;
      }
      return a.fullName.localeCompare(b.fullName);
    });

    return matchedDrivers;
  }

  /**
   * Retrieves candidate driver details for dispatch eligibility check (ADM-018 / US-041)
   */
  public async findDriverForDispatch(driverId: string): Promise<DispatchCandidateDriverDto | null> {
    const driver = await this.prisma.driver.findUnique({
      where: { id: driverId },
      select: {
        id: true,
        driverCode: true,
        fullName: true,
        phone: true,
        vehicleTypes: true,
        fuelTypes: true,
        gearTypes: true,
        status: true,
        unavailableDates: {
          select: {
            unavailableDate: true,
          },
        },
        trips: {
          where: {
            status: { in: ['ASSIGNED', 'ONGOING'] },
          },
          select: {
            id: true,
            status: true,
            scheduledAt: true,
          },
        },
      },
    });

    if (!driver) {
      return null;
    }

    return {
      id: driver.id,
      driverCode: driver.driverCode,
      fullName: driver.fullName,
      phone: driver.phone,
      vehicleNumber: null,
      status: driver.status,
      unavailableDates: driver.unavailableDates,
      activeTrips: driver.trips,
    };
  }

  /**
   * Atomically initializes a Trip and binds it to an Order within a database transaction (ADM-018 / US-041)
   */
  public async atomicDispatchOrder(
    orderId: string,
    input: CreateTripFromOrderRepoInput
  ): Promise<DispatchedOrderResult> {
    return this.prisma.$transaction(async (tx) => {
      const order = await tx.order.findUniqueOrThrow({
        where: { id: orderId },
        include: { company: true },
      });

      // Generate unique trip code TRP-YYYYMMDD-XXXX (max 5 collision attempts)
      const now = new Date();
      const yyyy = now.getFullYear();
      const mm = String(now.getMonth() + 1).padStart(2, '0');
      const dd = String(now.getDate()).padStart(2, '0');
      const dateStr = `${yyyy}${mm}${dd}`;

      let tripCode = `TRP-${dateStr}-${crypto.randomInt(1000, 10000)}`;
      let attempts = 0;
      while (await tx.trip.findUnique({ where: { code: tripCode } })) {
        attempts++;
        if (attempts >= 5) {
          throw new Error('Failed to generate a unique trip code after maximum attempts');
        }
        tripCode = `TRP-${dateStr}-${crypto.randomInt(1000, 10000)}`;
      }

      const routeShortLabel =
        input.routeShortLabel ??
        (order.pickupAddress && order.dropAddress
          ? `${order.pickupAddress.slice(0, 30)} → ${order.dropAddress.slice(0, 30)}`
          : 'Freight Haul');

      const createdTrip = await tx.trip.create({
        data: {
          code: tripCode,
          orderId: order.id,
          driverId: input.driverId,
          status: TripStatus.ASSIGNED,
          scheduledAt: input.scheduledAt,
          pickupLatitude: order.pickupLatitude ?? 0,
          pickupLongitude: order.pickupLongitude ?? 0,
          destinationLatitude: order.dropLatitude ?? 0,
          destinationLongitude: order.dropLongitude ?? 0,
          pickupAddress: order.pickupAddress ?? '',
          dropAddress: order.dropAddress ?? '',
          company: order.company?.companyName ?? 'B2B Client',
          vehicleNeeded: order.vehicleNeeded ?? '',
          distanceKm: order.distanceKm ?? 0,
          etaMinutes: order.etaMinutes ?? 0,
          contactName: order.contactName ?? '',
          contactPhone: order.contactPhone ?? '',
          notes: order.notes,
          contactCompanyLabel: order.company?.companyName ?? 'B2B Client',
          dropOtp: input.deliveryOtp,
          routeShortLabel,
        },
      });

      const orderUpdateData: Record<string, unknown> = {};
      if (!order.deliveryOtp) {
        orderUpdateData.deliveryOtp = input.deliveryOtp;
      }
      if (input.updateOrderScheduledAt) {
        orderUpdateData.scheduledAt = input.scheduledAt;
      }

      let finalOrder = order;
      if (Object.keys(orderUpdateData).length > 0) {
        finalOrder = await tx.order.update({
          where: { id: orderId },
          data: orderUpdateData,
          include: { company: true },
        });
      }

      return {
        order: this.toDomain(finalOrder),
        trip: {
          id: createdTrip.id,
          code: createdTrip.code,
          status: createdTrip.status,
          driverId: createdTrip.driverId,
          driverName: input.driverName,
          driverPhone: input.driverPhone,
          vehicleNumber: input.vehicleNumber,
          scheduledAt: createdTrip.scheduledAt.toISOString(),
          dropOtp: input.deliveryOtp,
        },
      };
    });
  }

  /**
   * Finds a Trip by its primary key UUID (ADM-019 / US-042)
   */
  public async findTripById(tripId: string): Promise<AdminTripEntity | null> {
    const trip = await this.prisma.trip.findUnique({
      where: { id: tripId },
    });

    if (!trip) {
      return null;
    }

    return this.toTripDomain(trip);
  }

  /**
   * Reassigns driver for a trip and appends audit note to notes (ADM-019 / US-042)
   */
  public async reassignTripDriver(
    tripId: string,
    input: ReassignTripRepoInput
  ): Promise<{ trip: AdminTripEntity; newDriver: ReassignedTripDriverDto }> {
    const existing = await this.prisma.trip.findUniqueOrThrow({
      where: { id: tripId },
      select: { notes: true },
    });

    const combinedNotes = existing.notes
      ? `${existing.notes}\n${input.auditNote}`
      : input.auditNote;

    const updated = await this.prisma.trip.update({
      where: { id: tripId },
      data: {
        driverId: input.newDriverId,
        notes: combinedNotes,
      },
      include: {
        driver: true,
      },
    });

    return {
      trip: this.toTripDomain(updated),
      newDriver: {
        id: updated.driver.id,
        driverCode: updated.driver.driverCode,
        fullName: updated.driver.fullName,
        phone: updated.driver.phone,
        vehicleNumber: null,
      },
    };
  }

  /**
   * Retrieves full order execution attempt tree including trip, driver, vehicle, and concerns (ADM-022 / US-052)
   */
  public async findOrderAttemptTree(orderId: string): Promise<OrderAttemptTreeDbRecord | null> {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: {
        company: {
          select: {
            id: true,
            companyName: true,
          },
        },
        vehicle: {
          select: {
            id: true,
            registrationNumber: true,
            makeAndModel: true,
          },
        },
        trip: {
          include: {
            driver: {
              select: {
                id: true,
                driverCode: true,
                fullName: true,
                phone: true,
                vehicleTypes: true,
                fuelTypes: true,
                gearTypes: true,
              },
            },
            concerns: {
              orderBy: {
                createdAt: 'asc',
              },
            },
          },
        },
      },
    });

    if (!order) {
      return null;
    }

    return {
      id: order.id,
      code: order.code,
      status: order.status,
      createdAt: order.createdAt,
      scheduledAt: order.scheduledAt,
      pickupAddress: order.pickupAddress,
      dropAddress: order.dropAddress,
      pickupLatitude: order.pickupLatitude !== null ? Number(order.pickupLatitude) : null,
      pickupLongitude: order.pickupLongitude !== null ? Number(order.pickupLongitude) : null,
      dropLatitude: order.dropLatitude !== null ? Number(order.dropLatitude) : null,
      dropLongitude: order.dropLongitude !== null ? Number(order.dropLongitude) : null,
      vehicleId: order.vehicleId,
      vehicle: order.vehicle
        ? {
            id: order.vehicle.id,
            registrationNumber: order.vehicle.registrationNumber,
            makeAndModel: order.vehicle.makeAndModel,
          }
        : null,
      company: order.company
        ? {
            id: order.company.id,
            companyName: order.company.companyName,
          }
        : null,
      trip: order.trip
        ? {
            id: order.trip.id,
            code: order.trip.code,
            status: order.trip.status,
            outcome: order.trip.outcome,
            driverId: order.trip.driverId,
            driver: {
              id: order.trip.driver.id,
              driverCode: order.trip.driver.driverCode,
              fullName: order.trip.driver.fullName,
              phone: order.trip.driver.phone,
              vehicleNumber: order.vehicle?.registrationNumber ?? null,
            },
            scheduledAt: order.trip.scheduledAt,
            startedAt: order.trip.startedAt,
            completedAt: order.trip.completedAt,
            endedAt: order.trip.endedAt,
            startLatitude: order.trip.startLatitude !== null ? Number(order.trip.startLatitude) : null,
            startLongitude: order.trip.startLongitude !== null ? Number(order.trip.startLongitude) : null,
            endLatitude: order.trip.endLatitude !== null ? Number(order.trip.endLatitude) : null,
            endLongitude: order.trip.endLongitude !== null ? Number(order.trip.endLongitude) : null,
            notes: order.trip.notes,
            closureNote: order.trip.closureNote,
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

  /**
   * Retrieves full order recovery lifecycle tree including root trip and descendant rescue trips (ADM-030 / US-067)
   */
  public async findOrderRecoveryTree(orderId: string): Promise<OrderRecoveryTreeDbRecord | null> {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: {
        company: {
          select: {
            id: true,
            companyName: true,
          },
        },
        vehicle: {
          select: {
            id: true,
            registrationNumber: true,
            makeAndModel: true,
          },
        },
      },
    });

    if (!order) {
      return null;
    }

    // Query root trip dispatched for this order
    const rootTripRaw = await this.prisma.trip.findFirst({
      where: { orderId: order.id },
      include: {
        driver: {
          select: {
            id: true,
            driverCode: true,
            fullName: true,
            phone: true,
            vehicleTypes: true,
            fuelTypes: true,
            gearTypes: true,
          },
        },
        concerns: {
          orderBy: {
            createdAt: 'asc',
          },
        },
      },
    });

    const orderVehicleRegistration = order.vehicle?.registrationNumber ?? null;

    const mapTripRecord = (
      raw: any,
      vehicleNumberDisplay: string | null = null
    ): OrderRecoveryTreeDbTripRecord => ({
      id: raw.id,
      code: raw.code,
      status: raw.status,
      outcome: raw.outcome ?? null,
      driverId: raw.driverId,
      parentTripId: raw.parentTripId ?? null,
      scheduledAt: raw.scheduledAt,
      startedAt: raw.startedAt ?? null,
      completedAt: raw.completedAt ?? null,
      endedAt: raw.endedAt ?? null,
      startLatitude: raw.startLatitude !== null && raw.startLatitude !== undefined ? Number(raw.startLatitude) : null,
      startLongitude: raw.startLongitude !== null && raw.startLongitude !== undefined ? Number(raw.startLongitude) : null,
      endLatitude: raw.endLatitude !== null && raw.endLatitude !== undefined ? Number(raw.endLatitude) : null,
      endLongitude: raw.endLongitude !== null && raw.endLongitude !== undefined ? Number(raw.endLongitude) : null,
      strandedLatitude: raw.strandedLatitude !== null && raw.strandedLatitude !== undefined ? Number(raw.strandedLatitude) : null,
      strandedLongitude: raw.strandedLongitude !== null && raw.strandedLongitude !== undefined ? Number(raw.strandedLongitude) : null,
      requiresRescueDriver: raw.requiresRescueDriver !== null && raw.requiresRescueDriver !== undefined ? Boolean(raw.requiresRescueDriver) : false,
      interruptionReason: raw.interruptionReason ?? null,
      interruptedAt: raw.interruptedAt ?? null,
      dispositionCode: raw.dispositionCode ?? null,
      cargoStatus: raw.cargoStatus ?? null,
      notes: raw.notes ?? null,
      closureNote: raw.closureNote ?? null,
      driver: {
        id: raw.driver.id,
        driverCode: raw.driver.driverCode,
        fullName: raw.driver.fullName,
        phone: raw.driver.phone,
        vehicleNumber: vehicleNumberDisplay,
      },
      concerns: raw.concerns
        ? raw.concerns.map((c: any) => ({
            id: c.id,
            type: c.type,
            reason: c.reason,
            description: c.description,
            status: c.status,
            createdAt: c.createdAt,
            latitude: c.latitude !== null && c.latitude !== undefined ? Number(c.latitude) : null,
            longitude: c.longitude !== null && c.longitude !== undefined ? Number(c.longitude) : null,
          }))
        : [],
    });

    if (!rootTripRaw) {
      return {
        id: order.id,
        code: order.code,
        status: order.status,
        createdAt: order.createdAt,
        scheduledAt: order.scheduledAt,
        pickupAddress: order.pickupAddress,
        dropAddress: order.dropAddress,
        pickupLatitude: order.pickupLatitude !== null && order.pickupLatitude !== undefined ? Number(order.pickupLatitude) : null,
        pickupLongitude: order.pickupLongitude !== null && order.pickupLongitude !== undefined ? Number(order.pickupLongitude) : null,
        dropLatitude: order.dropLatitude !== null && order.dropLatitude !== undefined ? Number(order.dropLatitude) : null,
        dropLongitude: order.dropLongitude !== null && order.dropLongitude !== undefined ? Number(order.dropLongitude) : null,
        company: order.company
          ? {
              id: order.company.id,
              companyName: order.company.companyName,
            }
          : null,
        vehicle: order.vehicle
          ? {
              id: order.vehicle.id,
              registrationNumber: order.vehicle.registrationNumber,
              makeAndModel: order.vehicle.makeAndModel,
            }
          : null,
        rootTrip: null,
        allTrips: [],
      };
    }

    const rootTrip = mapTripRecord(rootTripRaw, orderVehicleRegistration);
    const allTrips: OrderRecoveryTreeDbTripRecord[] = [rootTrip];
    const visitedTripIds = new Set<string>([rootTrip.id]);
    let currentParentIds = [rootTrip.id];

    // Iterative BFS to retrieve all descendant rescue trips
    while (currentParentIds.length > 0) {
      const childrenRaw = await this.prisma.trip.findMany({
        where: {
          parentTripId: { in: currentParentIds },
        },
        include: {
          driver: {
            select: {
              id: true,
              driverCode: true,
              fullName: true,
              phone: true,
              vehicleTypes: true,
              fuelTypes: true,
              gearTypes: true,
            },
          },
          concerns: {
            orderBy: {
              createdAt: 'asc',
            },
          },
        },
        orderBy: {
          createdAt: 'asc',
        },
      });

      if (childrenRaw.length === 0) {
        break;
      }

      const nextParentIds: string[] = [];
      for (const childRaw of childrenRaw) {
        if (!visitedTripIds.has(childRaw.id)) {
          visitedTripIds.add(childRaw.id);
          const mapped = mapTripRecord(childRaw);
          allTrips.push(mapped);
          nextParentIds.push(childRaw.id);
        }
      }
      currentParentIds = nextParentIds;
    }

    return {
      id: order.id,
      code: order.code,
      status: order.status,
      createdAt: order.createdAt,
      scheduledAt: order.scheduledAt,
      pickupAddress: order.pickupAddress,
      dropAddress: order.dropAddress,
      pickupLatitude: order.pickupLatitude !== null && order.pickupLatitude !== undefined ? Number(order.pickupLatitude) : null,
      pickupLongitude: order.pickupLongitude !== null && order.pickupLongitude !== undefined ? Number(order.pickupLongitude) : null,
      dropLatitude: order.dropLatitude !== null && order.dropLatitude !== undefined ? Number(order.dropLatitude) : null,
      dropLongitude: order.dropLongitude !== null && order.dropLongitude !== undefined ? Number(order.dropLongitude) : null,
      company: order.company
        ? {
            id: order.company.id,
            companyName: order.company.companyName,
          }
        : null,
      vehicle: order.vehicle
        ? {
            id: order.vehicle.id,
            registrationNumber: order.vehicle.registrationNumber,
            makeAndModel: order.vehicle.makeAndModel,
          }
        : null,
      rootTrip,
      allTrips,
    };
  }

  /**
   * Invalidates existing delivery OTP, synchronizes with linked trip, and records audit note (ADM-024 / US-059)
   */
  public async regenerateOrderOtp(
    orderId: string,
    input: RegenerateOrderOtpRepoInput
  ): Promise<RegenerateOrderOtpResult> {
    return this.prisma.$transaction(async (tx) => {
      const order = await tx.order.findUnique({
        where: { id: orderId },
        include: { trip: true },
      });

      if (!order) {
        throw new Error('Order not found');
      }

      // Update order delivery OTP
      const updatedOrder = await tx.order.update({
        where: { id: orderId },
        data: {
          deliveryOtp: input.newOtp,
          updatedAt: input.regeneratedAt,
        },
      });

      let tripId: string | null = null;
      let tripCode: string | null = null;

      // If linked trip exists, update dropOtp and append audit entry to notes
      if (order.trip) {
        tripId = order.trip.id;
        tripCode = order.trip.code;

        const currentNotes = order.trip.notes ? `${order.trip.notes}\n` : '';
        const combinedNotes = `${currentNotes}${input.auditEntry}`.slice(0, 2000);

        await tx.trip.update({
          where: { id: order.trip.id },
          data: {
            dropOtp: input.newOtp,
            notes: combinedNotes,
            updatedAt: input.regeneratedAt,
          },
        });
      }

      return {
        orderId: updatedOrder.id,
        orderCode: updatedOrder.code,
        deliveryOtp: input.newOtp,
        previousOtpInvalidated: true,
        regeneratedAt: input.regeneratedAt.toISOString(),
        regeneratedBy: input.adminId,
        reason: input.reason,
        tripId,
        tripCode,
      };
    });
  }

  /**
   * Overrides OTP failed attempt lockout after telephone verification and logs audit note (ADM-025 / US-061)
   */
  public async overrideOtpLockout(
    orderId: string,
    input: OverrideOtpLockoutRepoInput
  ): Promise<OverrideOtpLockoutResult> {
    return this.prisma.$transaction(async (tx) => {
      const order = await tx.order.findUnique({
        where: { id: orderId },
        include: { trip: true },
      });

      if (!order) {
        throw new Error('Order not found');
      }

      let tripId: string | null = null;
      let tripCode: string | null = null;

      if (order.trip) {
        tripId = order.trip.id;
        tripCode = order.trip.code;

        const currentNotes = order.trip.notes ? `${order.trip.notes}\n` : '';
        const combinedNotes = `${currentNotes}${input.auditEntry}`.slice(0, 2000);

        await tx.trip.update({
          where: { id: order.trip.id },
          data: {
            notes: combinedNotes,
            updatedAt: input.overriddenAt,
          },
        });
      }

      return {
        orderId: order.id,
        orderCode: order.code,
        lockoutOverridden: true,
        telephoneVerified: true,
        receiverPhone: input.receiverPhone,
        ticketReference: input.ticketReference ?? null,
        overriddenAt: input.overriddenAt.toISOString(),
        overriddenBy: input.adminId,
        tripId,
        tripCode,
      };
    });
  }

  /**
   * Retrieves an order and its corporate company split configuration for payroll freeze validation (ADM-031 / US-068)
   */
  public async findOrderForPayrollFreeze(orderId: string): Promise<OrderPayrollFreezeDbRecord | null> {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: {
        company: {
          select: {
            id: true,
            companyName: true,
            driverSplitPercent: true,
            companySplitPercent: true,
          },
        },
      },
    });

    if (!order) {
      return null;
    }

    return {
      id: order.id,
      code: order.code,
      status: order.status as OrderStatus,
      amount: order.amount !== null ? Number(order.amount) : null,
      isPayrollFrozen: order.isPayrollFrozen,
      payrollFrozenAt: order.payrollFrozenAt,
      payrollFrozenBy: order.payrollFrozenBy,
      frozenDriverShare: order.frozenDriverShare !== null ? Number(order.frozenDriverShare) : null,
      frozenCompanyShare: order.frozenCompanyShare !== null ? Number(order.frozenCompanyShare) : null,
      splitPayoutAllocated: order.splitPayoutAllocated,
      notes: order.notes,
      company: order.company
        ? {
            id: order.company.id,
            companyName: order.company.companyName,
            driverSplitPercent: Number(order.company.driverSplitPercent),
            companySplitPercent: Number(order.company.companySplitPercent),
          }
        : null,
    };
  }

  /**
   * Atomically freezes order payroll amounts and appends audit note to notes log (ADM-031 / US-068)
   */
  public async freezeOrderPayroll(
    orderId: string,
    input: FreezeOrderPayrollRepoInput
  ): Promise<FreezeOrderPayrollResult> {
    return this.prisma.$transaction(async (tx) => {
      const order = await tx.order.findUnique({
        where: { id: orderId },
        include: {
          company: true,
        },
      });

      if (!order) {
        throw new Error('Order not found');
      }

      const currentNotes = order.notes ? `${order.notes}\n` : '';
      const combinedNotes = `${currentNotes}${input.auditNote}`.slice(0, 2000);

      const updated = await tx.order.update({
        where: { id: orderId },
        data: {
          isPayrollFrozen: true,
          payrollFrozenAt: input.frozenAt,
          payrollFrozenBy: input.adminId,
          frozenDriverShare: input.frozenDriverShare,
          frozenCompanyShare: input.frozenCompanyShare,
          notes: combinedNotes,
        },
        include: {
          company: true,
        },
      });

      return {
        orderId: updated.id,
        orderCode: updated.code,
        orderStatus: updated.status as OrderStatus,
        amount: Number(updated.amount),
        driverSplitPercent: updated.company ? Number(updated.company.driverSplitPercent) : 0,
        companySplitPercent: updated.company ? Number(updated.company.companySplitPercent) : 0,
        frozenDriverShare: Number(updated.frozenDriverShare),
        frozenCompanyShare: Number(updated.frozenCompanyShare),
        isPayrollFrozen: updated.isPayrollFrozen,
        payrollFrozenAt: updated.payrollFrozenAt ? updated.payrollFrozenAt.toISOString() : input.frozenAt.toISOString(),
        payrollFrozenBy: updated.payrollFrozenBy ?? input.adminId,
        notes: updated.notes,
      };
    });
  }

  /**
   * Retrieves order and its entire multi-driver recovery tree for split payout validation (ADM-032 / US-071)
   */
  public async findOrderForSplitPayout(orderId: string): Promise<OrderSplitPayoutDbRecord | null> {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      select: {
        id: true,
        code: true,
        status: true,
        isPayrollFrozen: true,
        splitPayoutAllocated: true,
        frozenDriverShare: true,
        frozenCompanyShare: true,
        notes: true,
        fareAdjustmentNote: true,
      },
    });

    if (!order) {
      return null;
    }

    const rootTripRaw = await this.prisma.trip.findFirst({
      where: { orderId: order.id },
      include: {
        driver: {
          select: {
            id: true,
            driverCode: true,
            fullName: true,
          },
        },
      },
    });

    if (!rootTripRaw) {
      return {
        id: order.id,
        code: order.code,
        status: order.status as OrderStatus,
        isPayrollFrozen: order.isPayrollFrozen,
        splitPayoutAllocated: order.splitPayoutAllocated,
        frozenDriverShare: order.frozenDriverShare !== null ? Number(order.frozenDriverShare) : null,
        frozenCompanyShare: order.frozenCompanyShare !== null ? Number(order.frozenCompanyShare) : null,
        notes: order.notes,
        fareAdjustmentNote: order.fareAdjustmentNote,
        rootTrip: null,
        allTrips: [],
      };
    }

    const mapTrip = (raw: typeof rootTripRaw): OrderSplitPayoutTripDbRecord => ({
      id: raw.id,
      code: raw.code,
      driverId: raw.driverId,
      parentTripId: raw.parentTripId,
      status: raw.status,
      completedAt: raw.completedAt,
      walletCreditAmount: raw.walletCreditAmount !== null && raw.walletCreditAmount !== undefined ? Number(raw.walletCreditAmount) : null,
      payoutStatus: raw.payoutStatus,
      notes: raw.notes,
      closureNote: raw.closureNote,
      driver: {
        id: raw.driver.id,
        driverCode: raw.driver.driverCode,
        fullName: raw.driver.fullName,
      },
    });

    const rootTrip = mapTrip(rootTripRaw);
    const allTrips: OrderSplitPayoutTripDbRecord[] = [rootTrip];
    const visitedTripIds = new Set<string>([rootTrip.id]);
    let currentParentIds = [rootTrip.id];

    // Iterative BFS to discover all descendant rescue trips
    while (currentParentIds.length > 0) {
      const childrenRaw = await this.prisma.trip.findMany({
        where: {
          parentTripId: { in: currentParentIds },
        },
        include: {
          driver: {
            select: {
              id: true,
              driverCode: true,
              fullName: true,
            },
          },
        },
        orderBy: {
          createdAt: 'asc',
        },
      });

      if (childrenRaw.length === 0) {
        break;
      }

      const nextParentIds: string[] = [];
      for (const childRaw of childrenRaw) {
        if (!visitedTripIds.has(childRaw.id)) {
          visitedTripIds.add(childRaw.id);
          const mapped = mapTrip(childRaw);
          allTrips.push(mapped);
          nextParentIds.push(childRaw.id);
        }
      }
      currentParentIds = nextParentIds;
    }

    return {
      id: order.id,
      code: order.code,
      status: order.status as OrderStatus,
      isPayrollFrozen: order.isPayrollFrozen,
      splitPayoutAllocated: order.splitPayoutAllocated,
      frozenDriverShare: order.frozenDriverShare !== null ? Number(order.frozenDriverShare) : null,
      frozenCompanyShare: order.frozenCompanyShare !== null ? Number(order.frozenCompanyShare) : null,
      notes: order.notes,
      fareAdjustmentNote: order.fareAdjustmentNote,
      rootTrip,
      allTrips,
    };
  }

  /**
   * Atomically allocates frozen driver share payout pool across rescue recovery trips (ADM-032 / US-071)
   */
  public async allocateSplitPayout(
    orderId: string,
    input: SplitPayoutRepoInput
  ): Promise<SplitPayoutResponseDto> {
    return this.prisma.$transaction(async (tx) => {
      // 1. Update each participating trip
      for (const alloc of input.allocations) {
        await tx.trip.update({
          where: { id: alloc.tripId },
          data: {
            walletCreditAmount: alloc.amount,
            payoutStatus: 'DECIDED_BY_ADMIN',
            payoutCreditedAt: input.allocatedAt,
            closureNote: alloc.closureNote,
            closureNotedAt: input.allocatedAt,
            ...(alloc.setCompletedAt ? { completedAt: input.allocatedAt } : {}),
          },
        });
      }

      // 2. Update order splitPayoutAllocated and append audit note
      const existingOrder = await tx.order.findUnique({
        where: { id: orderId },
        select: { id: true, code: true, status: true, notes: true, frozenDriverShare: true },
      });

      if (!existingOrder) {
        throw new Error(`Order ${orderId} not found`);
      }

      const currentNotes = existingOrder.notes ? `${existingOrder.notes}\n` : '';
      const combinedNotes = `${currentNotes}${input.auditNote}`.slice(0, 2000);

      const updatedOrder = await tx.order.update({
        where: { id: orderId },
        data: {
          splitPayoutAllocated: true,
          notes: combinedNotes,
        },
      });

      // 3. Query updated trips with drivers for response envelope
      const updatedTrips = await tx.trip.findMany({
        where: {
          id: { in: input.allocations.map((a) => a.tripId) },
        },
        include: {
          driver: {
            select: {
              id: true,
              driverCode: true,
              fullName: true,
            },
          },
        },
      });

      const tripMap = new Map(updatedTrips.map((t) => [t.id, t]));
      const totalAllocated = Number(
        input.allocations.reduce((sum, item) => sum + item.amount, 0).toFixed(2)
      );

      const allocationsResult: SplitPayoutAllocationResultItemDto[] = input.allocations.map((alloc) => {
        const trip = tripMap.get(alloc.tripId);
        return {
          driverId: alloc.driverId,
          driverCode: trip?.driver.driverCode ?? '',
          driverName: trip?.driver.fullName ?? '',
          tripId: alloc.tripId,
          tripCode: trip?.code ?? '',
          amount: alloc.amount,
          payoutStatus: 'DECIDED_BY_ADMIN',
          payoutCreditedAt: input.allocatedAt.toISOString(),
          notes: alloc.notes ?? null,
        };
      });

      return {
        orderId: updatedOrder.id,
        orderCode: updatedOrder.code,
        orderStatus: updatedOrder.status as OrderStatus,
        frozenDriverShare: Number(updatedOrder.frozenDriverShare),
        totalAllocated,
        splitPayoutAllocated: updatedOrder.splitPayoutAllocated,
        allocatedAt: input.allocatedAt.toISOString(),
        allocatedBy: input.adminId,
        allocations: allocationsResult,
        notes: updatedOrder.notes,
      };
    });
  }
}
