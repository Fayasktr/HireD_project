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

import { PrismaClient, Order as PrismaOrderModel } from '@prisma/client';
import { prismaService } from '../../../shared/database/prisma.js';
import {
  AdminCompanySummaryDto,
  AdminOrderEntity,
  CountTriageOrdersParams,
  CreateAdminOrderRepoInput,
  FindTriageOrdersParams,
  IAdminOrdersRepository,
  OrderStatus,
  OrderSource,
  TriageOrderEntity,
} from '../types/admin-orders.types.js';

/**
 * Concrete Prisma implementation of the Admin Orders Repository
 */
export class PrismaAdminOrdersRepository implements IAdminOrdersRepository {
  constructor(private readonly prisma: PrismaClient = prismaService.client) {}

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
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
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
        status: data.status,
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
}
