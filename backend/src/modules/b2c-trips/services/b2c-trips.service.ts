import crypto from 'crypto';
import { B2CPackage } from '@prisma/client';
import { BadRequestError, ForbiddenError, NotFoundError } from '@shared/errors/app.error';
import { generateSixDigitOtp } from '@shared/utils/otp.util';
import { estimateTransit } from '@shared/utils/distance.util';
import {
  ITripActivityLogger,
  noopTripActivityLogger,
} from '@shared/ports/trip-activity-logger.port';
import { IApprovalsService } from '@modules/admin-approvals/types/approvals.types';
import { IB2CTripsRepository } from '../repositories/b2c-trips.repository';
import {
  B2CInvoiceResponse,
  B2COtpLinkResponse,
  B2CPackageMutationResult,
  B2CPackageResponse,
  B2CTripResponse,
  CreateB2CPackageDto,
  CreateB2CTripDto,
  PublicTrackingResponse,
  SubmitCustomerFeedbackDto,
  UpdateB2CPackageDto,
} from '../types/b2c-trips.types';

export const B2C_GST_TAX_RATE = 0.18;
export const DEFAULT_B2C_BASE_PRICE = 500;
export const DEFAULT_B2C_INCLUDED_KM = 10;
export const DEFAULT_B2C_EXTRA_KM_RATE = 25;

export interface B2CPackageActor {
  sub: string;
  role: string;
}

export interface IB2CTripsService {
  createPackage(dto: CreateB2CPackageDto, actor?: B2CPackageActor): Promise<B2CPackageMutationResult>;
  updatePackage(id: string, dto: UpdateB2CPackageDto, actor?: B2CPackageActor): Promise<B2CPackageMutationResult>;
  listPackages(includeInactive?: boolean): Promise<B2CPackageResponse[]>;
  createB2CTrip(dto: CreateB2CTripDto): Promise<B2CTripResponse>;
  getOtpLink(tripId: string): Promise<B2COtpLinkResponse>;
  getPublicTracking(trackingToken: string): Promise<PublicTrackingResponse>;
  submitCustomerFeedback(
    trackingToken: string,
    dto: SubmitCustomerFeedbackDto
  ): Promise<{ success: boolean; message: string }>;
  generateB2CInvoice(tripId: string, regionIds?: string[]): Promise<B2CInvoiceResponse>;
  listB2CTrips(
    page?: number,
    limit?: number,
    regionIds?: string[],
  ): Promise<{ items: any[]; total: number; page: number; limit: number }>;
}

export class B2CTripsService implements IB2CTripsService {
  constructor(
    private readonly repository: IB2CTripsRepository,
    private readonly activityLogger: ITripActivityLogger = noopTripActivityLogger,
    private readonly approvalsService?: IApprovalsService,
  ) {}

  private mapPackageResponse(pkg: B2CPackage): B2CPackageResponse {
    return {
      id: pkg.id,
      name: pkg.name,
      description: pkg.description,
      fixedPrice: Number(pkg.fixedPrice),
      includedKm: Number(pkg.includedKm),
      extraKmRate: Number(pkg.extraKmRate),
      includedWaitingMinutes: pkg.includedWaitingMinutes ?? null,
      excessWaitingRatePerMin: pkg.excessWaitingRatePerMin != null ? Number(pkg.excessWaitingRatePerMin) : null,
      isActive: pkg.isActive,
      createdAt: pkg.createdAt,
      updatedAt: pkg.updatedAt,
    };
  }

  private requiresPackageApproval(actor?: B2CPackageActor): boolean {
    return Boolean(actor && actor.role !== 'SUPER_ADMIN' && actor.role !== 'ADMIN');
  }

  async createPackage(dto: CreateB2CPackageDto, actor?: B2CPackageActor): Promise<B2CPackageMutationResult> {
    if (this.requiresPackageApproval(actor) && this.approvalsService && actor) {
      const approval = await this.approvalsService.createApprovalRequest(actor.sub, {
        requestType: 'GENERAL' as any,
        targetType: 'B2C_PACKAGE',
        targetId: 'NEW',
        payloadJson: { action: 'CREATE', ...dto },
      });
      return {
        pendingApproval: true,
        approvalRequestId: approval.id,
        message: 'B2C package creation submitted for Admin/Super Admin approval.',
      };
    }

    const pkg = await this.repository.createPackage(dto);
    return this.mapPackageResponse(pkg);
  }

  async updatePackage(id: string, dto: UpdateB2CPackageDto, actor?: B2CPackageActor): Promise<B2CPackageMutationResult> {
    const existing = await this.repository.findPackageById(id);
    if (!existing) {
      throw new NotFoundError('B2CPackage', id);
    }

    if (this.requiresPackageApproval(actor) && this.approvalsService && actor) {
      const approval = await this.approvalsService.createApprovalRequest(actor.sub, {
        requestType: 'GENERAL' as any,
        targetType: 'B2C_PACKAGE',
        targetId: id,
        payloadJson: { action: 'UPDATE', ...dto },
      });
      return {
        pendingApproval: true,
        approvalRequestId: approval.id,
        message: 'B2C package update submitted for Admin/Super Admin approval.',
      };
    }

    const updated = await this.repository.updatePackage(id, dto);
    return this.mapPackageResponse(updated);
  }

  async listPackages(includeInactive = false): Promise<B2CPackageResponse[]> {
    const packages = (await this.repository.listPackages(includeInactive)) as unknown as B2CPackage[];
    return packages.map((pkg) => this.mapPackageResponse(pkg));
  }

  private buildTrackingUrl(trackingToken: string): string {
    const trackingBase = (process.env.PUBLIC_TRACKING_URL || process.env.FRONTEND_URL || 'https://track.hired.com').replace(/\/$/, '');
    return `${trackingBase}/t/${trackingToken}`;
  }

  async createB2CTrip(dto: CreateB2CTripDto): Promise<B2CTripResponse> {
    let initialPrice: number | undefined;
    let pkg: B2CPackage | null = null;

    if (dto.packageId) {
      pkg = await this.repository.findPackageById(dto.packageId);
      if (!pkg) {
        throw new NotFoundError('B2CPackage', dto.packageId);
      }
      initialPrice = Number(pkg.fixedPrice);
    }

    const tripType = dto.tripType ?? 'ONE_WAY';
    const effectiveDropAddress = tripType === 'ROUND_TRIP' ? dto.pickupAddress : (dto.dropAddress ?? dto.pickupAddress);
    const pickupLatitude = dto.pickupLatitude ?? 9.9816;
    const pickupLongitude = dto.pickupLongitude ?? 76.2999;
    const destinationLatitude = tripType === 'ROUND_TRIP' ? pickupLatitude : (dto.dropLatitude ?? 10.0159);
    const destinationLongitude = tripType === 'ROUND_TRIP' ? pickupLongitude : (dto.dropLongitude ?? 76.3419);

    const hasExplicitCoords =
      dto.pickupLatitude !== undefined &&
      dto.pickupLongitude !== undefined &&
      (tripType === 'ROUND_TRIP' || (dto.dropLatitude !== undefined && dto.dropLongitude !== undefined));
    const transitEstimate = hasExplicitCoords
      ? estimateTransit(
          { latitude: pickupLatitude, longitude: pickupLongitude },
          { latitude: destinationLatitude, longitude: destinationLongitude },
        )
      : null;

    const tripCode = `B2C-${Date.now().toString().slice(-6)}-${crypto.randomInt(100, 999)}`;
    const dropOtp = generateSixDigitOtp();
    const trackingToken = crypto.randomBytes(16).toString('hex');
    const trackingUrl = this.buildTrackingUrl(trackingToken);

    const created = await this.repository.createB2CTripWithDetails({
      tripCode,
      tripType,
      driverId: dto.driverId,
      pickupRegionId: dto.pickupRegionId,
      scheduledAt: new Date(dto.scheduledAt),
      notes: dto.notes,
      customerName: dto.customerName,
      customerPhone: dto.customerPhone,
      customerEmail: dto.customerEmail,
      extraContactPhone: dto.extraContactPhone,
      pickupAddress: dto.pickupAddress,
      pickupLatitude,
      pickupLongitude,
      dropAddress: effectiveDropAddress,
      destinationLatitude,
      destinationLongitude,
      distanceKm: dto.distanceKm ?? transitEstimate?.distanceKm ?? 10.0,
      etaMinutes: dto.etaMinutes ?? transitEstimate?.etaMinutes ?? 30,
      dropOtp,
      packageId: dto.packageId,
      trackingToken,
      initialPrice,
    });

    await this.activityLogger.recordSafe({
      tripId: created.trip.id,
      eventType: 'TRIP_CREATED',
      actorType: 'ADMIN',
      toDriverId: created.driver.id,
      summary: `B2C trip ${created.trip.code} created for ${created.b2cDetail.customerName}`,
      metadata: {
        tripType,
        driverCode: created.driver.driverCode,
      },
    });

    return {
      tripId: created.trip.id,
      tripCode: created.trip.code,
      tripType,
      trackingToken,
      trackingUrl,
      dropOtp,
      customerName: created.b2cDetail.customerName,
      customerPhone: created.b2cDetail.customerPhone,
      customerEmail: created.b2cDetail.customerEmail ?? null,
      extraContactPhone: created.b2cDetail.extraContactPhone ?? null,
      package: created.package ? this.mapPackageResponse(created.package) : null,
      driver: {
        id: created.driver.id,
        driverCode: created.driver.driverCode,
        fullName: created.driver.user.fullName ?? '',
        phone: created.driver.user.phone ?? '',
      },
      pickupAddress: created.route?.pickupAddress ?? dto.pickupAddress,
      dropAddress: created.route?.dropAddress ?? effectiveDropAddress,
      scheduledAt: created.trip.scheduledAt,
      status: created.trip.status,
      createdAt: created.trip.createdAt,
    };
  }

  async getOtpLink(tripId: string): Promise<B2COtpLinkResponse> {
    const trip = await this.repository.findTripById(tripId);
    if (!trip) {
      throw new NotFoundError('Trip', tripId);
    }
    if (!trip.b2cDetail) {
      throw new BadRequestError('Trip is not a B2C retail trip');
    }

    return {
      tripId: trip.id,
      tripCode: trip.code,
      status: trip.status,
      tripType: trip.b2cType ?? 'ONE_WAY',
      customerName: trip.b2cDetail.customerName,
      customerPhone: trip.b2cDetail.customerPhone,
      trackingToken: trip.b2cDetail.trackingToken,
      trackingUrl: this.buildTrackingUrl(trip.b2cDetail.trackingToken),
      otp: trip.execution?.b2cLinkOtp ?? trip.execution?.dropOtp ?? null,
    };
  }

  async getPublicTracking(trackingToken: string): Promise<PublicTrackingResponse> {
    const detail = await this.repository.findTripByTrackingToken(trackingToken);
    if (!detail) {
      throw new NotFoundError('Tracking details not found for token', trackingToken);
    }

    const trip = detail.trip;
    return {
      tripCode: trip.code,
      status: trip.status,
      customerName: detail.customerName,
      pickupAddress: trip.route?.pickupAddress ?? '',
      dropAddress: trip.route?.dropAddress ?? '',
      scheduledAt: trip.scheduledAt,
      driver: trip.driver
        ? {
            fullName: trip.driver.user.fullName,
            phone: trip.driver.user.phone.slice(-4).padStart(trip.driver.user.phone.length, '*'),
          }
        : null,
      package: detail.package
        ? {
            name: detail.package.name,
            includedKm: Number(detail.package.includedKm),
          }
        : null,
      customerRating: detail.customerRating,
      customerFeedback: detail.customerFeedback,
    };
  }

  async submitCustomerFeedback(
    trackingToken: string,
    dto: SubmitCustomerFeedbackDto
  ): Promise<{ success: boolean; message: string }> {
    const detail = await this.repository.findTripByTrackingToken(trackingToken);
    if (!detail) {
      throw new NotFoundError('Tracking details not found for token', trackingToken);
    }

    await this.repository.updateCustomerFeedback(trackingToken, dto.rating, dto.feedback);
    return {
      success: true,
      message: 'Thank you for your rating and feedback!',
    };
  }

  async generateB2CInvoice(tripId: string, regionIds?: string[]): Promise<B2CInvoiceResponse> {
    const trip = await this.repository.findTripById(tripId);
    if (!trip) {
      throw new NotFoundError('Trip', tripId);
    }
    if (regionIds && !regionIds.includes(trip.pickupRegionId)) {
      throw new ForbiddenError('You do not have access to this trip’s billing region.');
    }
    if (!trip.b2cDetail) {
      throw new BadRequestError('Trip is not a B2C retail trip');
    }
    if (trip.status !== 'CLOSED') {
      throw new BadRequestError('B2C invoices are available after trip completion.');
    }
    if (trip.isBackdated && !trip.backdatedApprovedById) {
      throw new BadRequestError('Back-dated trips must be approved before billing.');
    }

    if (trip.b2cDetail.invoiceSnapshot && trip.b2cDetail.invoicedAt) {
      return { ...trip.b2cDetail.invoiceSnapshot, invoicedAt: trip.b2cDetail.invoicedAt };
    }

    const pkg = trip.b2cDetail.package;
    const basePrice = pkg ? Number(pkg.fixedPrice) : Number(trip.commercial?.tripAmount ?? DEFAULT_B2C_BASE_PRICE);
    const includedKm = pkg ? Number(pkg.includedKm) : DEFAULT_B2C_INCLUDED_KM;
    const extraKmRate = pkg ? Number(pkg.extraKmRate) : DEFAULT_B2C_EXTRA_KM_RATE;

    const actualKm = Number(trip.odometerVerification?.odometerDistanceKm ?? 0);
    const extraKm = Math.max(0, Number((actualKm - includedKm).toFixed(2)));
    const extraKmAmount = Number((extraKm * extraKmRate).toFixed(2));
    const totalAmount = Number((basePrice + extraKmAmount).toFixed(2));
    const taxAmount = Number((totalAmount * B2C_GST_TAX_RATE).toFixed(2));
    const netPayable = Number((totalAmount + taxAmount).toFixed(2));

    const invoice: B2CInvoiceResponse = {
      invoiceNumber: `INV-B2C-${trip.code}`,
      tripId: trip.id,
      tripCode: trip.code,
      customerName: trip.b2cDetail.customerName,
      customerPhone: trip.b2cDetail.customerPhone,
      packageName: pkg ? pkg.name : 'Standard Retail Delivery',
      basePrice,
      includedKm,
      actualKm,
      extraKm,
      extraKmRate,
      extraKmAmount,
      totalAmount,
      taxAmount,
      netPayable,
      invoicedAt: trip.b2cDetail.invoicedAt ?? new Date(),
    };
    return trip.b2cDetail.invoicedAt ? invoice : this.repository.markTripInvoiced(tripId, invoice);
  }

  async listB2CTrips(
    page = 1,
    limit = 20,
    regionIds?: string[],
  ): Promise<{ items: any[]; total: number; page: number; limit: number }> {
    const result = await this.repository.listB2CTrips({ page, limit, regionIds });
    return {
      items: result.items,
      total: result.total,
      page,
      limit,
    };
  }
}
