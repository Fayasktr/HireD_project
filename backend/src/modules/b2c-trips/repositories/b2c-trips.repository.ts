import {
  B2CPackage,
  B2CTripDetail,
  B2cTripType,
  Prisma,
  PrismaClient,
  Trip,
  TripCategory,
  TripEntityType,
  TripStatus,
} from '@prisma/client';
import { ConflictError } from '@shared/errors/app.error';
import { assertDriverTripSchedule } from '@shared/repositories/driver-trip-schedule.repository';
import { B2CInvoiceResponse, CreateB2CPackageDto, UpdateB2CPackageDto } from '../types/b2c-trips.types';

export interface IB2CTripsRepository {
  createPackage(dto: CreateB2CPackageDto): Promise<B2CPackage>;
  updatePackage(id: string, dto: UpdateB2CPackageDto): Promise<B2CPackage>;
  findPackageById(id: string): Promise<B2CPackage | null>;
  listPackages(includeInactive?: boolean): Promise<B2CPackage[]>;
  createB2CTripWithDetails(params: {
    tripCode: string;
    tripType: B2cTripType;
    driverId: string;
    pickupRegionId?: string;
    scheduledAt: Date;
    notes?: string;
    customerName: string;
    customerPhone: string;
    customerEmail?: string;
    extraContactPhone?: string;
    pickupAddress: string;
    pickupLatitude?: number;
    pickupLongitude?: number;
    dropAddress: string;
    destinationLatitude?: number;
    destinationLongitude?: number;
    distanceKm?: number;
    etaMinutes?: number;
    dropOtp: string;
    packageId?: string;
    trackingToken: string;
    initialPrice?: number;
  }): Promise<{
    trip: Trip;
    b2cDetail: B2CTripDetail;
    package: B2CPackage | null;
    driver: { id: string; driverCode: string; user: { fullName: string | null; phone: string | null } };
    route: { pickupAddress: string; dropAddress: string } | null;
    execution: { dropOtp: string | null } | null;
  }>;
  findTripById(tripId: string): Promise<any>;
  findTripByTrackingToken(token: string): Promise<any>;
  updateCustomerFeedback(
    trackingToken: string,
    rating: number,
    feedback?: string
  ): Promise<B2CTripDetail>;
  markTripInvoiced(tripId: string, invoice: B2CInvoiceResponse): Promise<B2CInvoiceResponse>;
  listB2CTrips(params: { page: number; limit: number; regionIds?: string[] }): Promise<{ items: any[]; total: number }>;
}

export class B2CTripsRepository implements IB2CTripsRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async createPackage(dto: CreateB2CPackageDto): Promise<B2CPackage> {
    return this.prisma.b2CPackage.create({
      data: {
        name: dto.name,
        description: dto.description,
        fixedPrice: new Prisma.Decimal(dto.fixedPrice),
        includedKm: new Prisma.Decimal(dto.includedKm),
        extraKmRate: new Prisma.Decimal(dto.extraKmRate),
        includedWaitingMinutes: dto.includedWaitingMinutes ?? null,
        excessWaitingRatePerMin:
          dto.excessWaitingRatePerMin != null ? new Prisma.Decimal(dto.excessWaitingRatePerMin) : null,
      },
    });
  }

  async updatePackage(id: string, dto: UpdateB2CPackageDto): Promise<B2CPackage> {
    const data: Prisma.B2CPackageUpdateInput = {};
    if (dto.name !== undefined) data.name = dto.name;
    if (dto.description !== undefined) data.description = dto.description;
    if (dto.fixedPrice !== undefined) data.fixedPrice = new Prisma.Decimal(dto.fixedPrice);
    if (dto.includedKm !== undefined) data.includedKm = new Prisma.Decimal(dto.includedKm);
    if (dto.extraKmRate !== undefined) data.extraKmRate = new Prisma.Decimal(dto.extraKmRate);
    if (dto.includedWaitingMinutes !== undefined) data.includedWaitingMinutes = dto.includedWaitingMinutes;
    if (dto.excessWaitingRatePerMin !== undefined) {
      data.excessWaitingRatePerMin =
        dto.excessWaitingRatePerMin != null ? new Prisma.Decimal(dto.excessWaitingRatePerMin) : null;
    }
    if (dto.isActive !== undefined) data.isActive = dto.isActive;

    return this.prisma.b2CPackage.update({
      where: { id },
      data,
    });
  }

  async findPackageById(id: string): Promise<B2CPackage | null> {
    return this.prisma.b2CPackage.findUnique({
      where: { id },
    });
  }

  async listPackages(includeInactive = false): Promise<B2CPackage[]> {
    return this.prisma.b2CPackage.findMany({
      where: includeInactive ? {} : { isActive: true },
      orderBy: { fixedPrice: 'asc' },
    });
  }

  async createB2CTripWithDetails(params: {
    tripCode: string;
    tripType: B2cTripType;
    driverId: string;
    pickupRegionId?: string;
    scheduledAt: Date;
    notes?: string;
    customerName: string;
    customerPhone: string;
    customerEmail?: string;
    extraContactPhone?: string;
    pickupAddress: string;
    pickupLatitude?: number;
    pickupLongitude?: number;
    dropAddress: string;
    destinationLatitude?: number;
    destinationLongitude?: number;
    distanceKm?: number;
    etaMinutes?: number;
    dropOtp: string;
    packageId?: string;
    trackingToken: string;
    initialPrice?: number;
  }): Promise<{
    trip: Trip;
    b2cDetail: B2CTripDetail;
    package: B2CPackage | null;
    driver: { id: string; driverCode: string; user: { fullName: string | null; phone: string | null } };
    route: { pickupAddress: string; dropAddress: string } | null;
    execution: { dropOtp: string | null } | null;
  }> {
    return this.prisma.$transaction(async (tx) => {
      await assertDriverTripSchedule(tx, params.driverId, {
        start: params.scheduledAt,
        etaMinutes: params.etaMinutes ?? 30,
      });
      const trip = await tx.trip.create({
        data: {
          code: params.tripCode,
          driverId: params.driverId,
          company: 'B2C Retail Customer',
          pickupRegionId: params.pickupRegionId,
          entityType: TripEntityType.B2C,
          category: TripCategory.B2C,
          b2cType: params.tripType,
          status: TripStatus.ASSIGNED,
          scheduledAt: params.scheduledAt,
          notes: params.notes,
        },
      });

      const route = await tx.tripRoute.create({
        data: {
          tripId: trip.id,
          pickupLatitude: new Prisma.Decimal(params.pickupLatitude ?? 9.9816),
          pickupLongitude: new Prisma.Decimal(params.pickupLongitude ?? 76.2999),
          destinationLatitude: new Prisma.Decimal(params.destinationLatitude ?? 10.0159),
          destinationLongitude: new Prisma.Decimal(params.destinationLongitude ?? 76.3419),
          pickupAddress: params.pickupAddress,
          dropAddress: params.dropAddress,
          routeShortLabel: `${params.pickupAddress.slice(0, 20)} -> ${params.dropAddress.slice(0, 20)}`,
          vehicleNeeded: 'Car',
          distanceKm: new Prisma.Decimal(params.distanceKm ?? 10.0),
          etaMinutes: params.etaMinutes ?? 30,
        },
        select: { pickupAddress: true, dropAddress: true },
      });

      await tx.tripContact.create({
        data: {
          tripId: trip.id,
          contactName: params.customerName,
          contactPhone: params.customerPhone,
          contactCompanyLabel: 'B2C Customer',
        },
      });

      const execution = await tx.tripExecution.create({
        data: {
          tripId: trip.id,
          dropOtp: params.dropOtp,
          b2cLinkOtp: params.dropOtp,
        },
        select: { dropOtp: true },
      });

      if (params.initialPrice !== undefined) {
        await tx.tripCommercial.create({
          data: {
            tripId: trip.id,
            tripAmount: new Prisma.Decimal(params.initialPrice),
            walletCreditAmount: new Prisma.Decimal(params.initialPrice),
          },
        });
      }

      const b2cDetail = await tx.b2CTripDetail.create({
        data: {
          tripId: trip.id,
          packageId: params.packageId,
          customerName: params.customerName,
          customerPhone: params.customerPhone,
          customerEmail: params.customerEmail ?? null,
          extraContactPhone: params.extraContactPhone ?? null,
          trackingToken: params.trackingToken,
        },
      });

      const driver = await tx.driver.findUniqueOrThrow({
        where: { id: params.driverId },
        select: {
          id: true,
          driverCode: true,
          user: { select: { fullName: true, phone: true } },
        },
      });

      let pkg: B2CPackage | null = null;
      if (params.packageId) {
        pkg = await tx.b2CPackage.findUnique({
          where: { id: params.packageId },
        });
      }

      return {
        trip,
        b2cDetail,
        package: pkg,
        driver,
        route,
        execution,
      };
    });
  }

  async findTripById(tripId: string): Promise<any> {
    return this.prisma.trip.findUnique({
      where: { id: tripId },
      include: {
        driver: {
          select: {
            id: true,
            driverCode: true,
            user: { select: { fullName: true, phone: true } },
          },
        },
        route: true,
        contact: true,
        execution: true,
        commercial: true,
        odometerVerification: true,
        b2cDetail: {
          include: {
            package: true,
          },
        },
      },
    });
  }

  async findTripByTrackingToken(token: string): Promise<any> {
    const detail = await this.prisma.b2CTripDetail.findUnique({
      where: { trackingToken: token },
      include: {
        package: true,
        trip: {
          include: {
            driver: {
              select: {
                id: true,
                driverCode: true,
                user: { select: { fullName: true, phone: true } },
              },
            },
            route: true,
          },
        },
      },
    });

    return detail;
  }

  async updateCustomerFeedback(
    trackingToken: string,
    rating: number,
    feedback?: string
  ): Promise<B2CTripDetail> {
    return this.prisma.b2CTripDetail.update({
      where: { trackingToken },
      data: {
        customerRating: rating,
        customerFeedback: feedback,
      },
    });
  }

  async markTripInvoiced(tripId: string, invoice: B2CInvoiceResponse): Promise<B2CInvoiceResponse> {
    const { invoicedAt, ...snapshot } = invoice;
    const written = await this.prisma.b2CTripDetail.updateMany({
      where: { tripId, invoicedAt: null },
      data: { invoicedAt, invoiceSnapshot: snapshot },
    });
    if (written.count === 1) return invoice;
    const existing = await this.prisma.b2CTripDetail.findUniqueOrThrow({
      where: { tripId },
      select: { invoicedAt: true, invoiceSnapshot: true },
    });
    if (!existing.invoicedAt || !existing.invoiceSnapshot) {
      throw new ConflictError('The invoice snapshot could not be recorded.');
    }
    return { ...(existing.invoiceSnapshot as Omit<B2CInvoiceResponse, 'invoicedAt'>), invoicedAt: existing.invoicedAt };
  }

  async listB2CTrips(params: { page: number; limit: number; regionIds?: string[] }): Promise<{ items: any[]; total: number }> {
    const skip = (params.page - 1) * params.limit;
    const where: Prisma.B2CTripDetailWhereInput | undefined = params.regionIds
      ? { trip: { pickupRegionId: { in: params.regionIds } } }
      : undefined;
    const [items, total] = await Promise.all([
      this.prisma.b2CTripDetail.findMany({
        where,
        skip,
        take: params.limit,
        orderBy: { createdAt: 'desc' },
        include: {
          package: true,
          trip: {
            include: {
              driver: {
                select: {
                  id: true,
                  driverCode: true,
                  user: { select: { fullName: true, phone: true } },
                },
              },
              route: true,
              commercial: true,
            },
          },
        },
      }),
      this.prisma.b2CTripDetail.count({ where }),
    ]);

    return { items: items.map(({ invoiceSnapshot: _snapshot, ...detail }) => detail), total };
  }
}
