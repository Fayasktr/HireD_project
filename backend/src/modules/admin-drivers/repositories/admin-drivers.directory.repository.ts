import { PrismaClient, type Prisma } from '@prisma/client';
import {
  AdminDriverListItemDto,
  DriverDirectoryQueryDto,
  DriverDocumentItemDto,
  DriverDocumentSide,
  DriverDocumentStatus,
  DriverDocumentType,
  DriverOnboardingSummaryDto,
  DriverStatus,
  ONBOARDING_DOCUMENT_SLOTS,
  ONBOARDING_QUEUE_STATUSES,
  REQUIRED_KYC_SLOTS,
} from '../types/admin-drivers.types.js';
import {
  DRIVER_VEHICLE_CAPABILITIES,
  driverPreferredZonesInclude,
  driverUserInclude,
  fromVehicleTypes,
  mapApiEmail,
  mapDriverPreferredZones,
  toDriverCalendarDate,
} from './admin-drivers.repository.mapper.js';

// driver directory search, multi-filter, and pagination repository helpers
export class AdminDriversDirectoryRepository {
  constructor(private readonly prisma: PrismaClient) {}

  private get db(): any {
    return this.prisma as any;
  }

  public async findDriversDirectory(
    query: DriverDirectoryQueryDto
  ): Promise<{
    drivers: AdminDriverListItemDto[];
    total: number;
    summary: DriverOnboardingSummaryDto;
  }> {
    const {
      page,
      limit,
      status,
      verificationStage,
      vehicleType,
      zone,
      search,
      sortBy,
      sortOrder,
      onboardingQueue,
    } = query;
    const skip = (page - 1) * limit;
    const where: any = {};

    if (onboardingQueue) {
      if (status === 'READY_FOR_ACTIVATION') {
        where.status = { in: [...ONBOARDING_QUEUE_STATUSES] };
        where.AND = REQUIRED_KYC_SLOTS.map((slot) => ({
          documents: { some: { ...slot, status: DriverDocumentStatus.APPROVED } },
        }));
      } else if (status === 'CORRECTIONS' || status === 'REUPLOAD_PENDING') {
        where.status = { in: [...ONBOARDING_QUEUE_STATUSES] };
        where.documents = {
          some: {
            status: status === 'CORRECTIONS' ? DriverDocumentStatus.RE_UPLOADED : DriverDocumentStatus.REJECTED,
          },
        };
      } else if (status) {
        where.status = status;
      } else {
        where.status = { in: [...ONBOARDING_QUEUE_STATUSES] };
      }
    } else if (status === 'CORRECTIONS') {
      where.documents = { some: { status: DriverDocumentStatus.RE_UPLOADED } };
    } else if (status) {
      where.status = status;
    }

    if (!onboardingQueue) {
      where.AND = [
        ...(status ? [] : [{ status: { in: [DriverStatus.ACTIVE, DriverStatus.SUSPENDED] } }]),
        {
          documents: {
            every: {
              OR: [
                { documentType: 'PASSBOOK' },
                { status: DriverDocumentStatus.APPROVED },
              ],
            },
          },
        },
        ...REQUIRED_KYC_SLOTS.map((slot) => ({
          documents: { some: { ...slot, status: DriverDocumentStatus.APPROVED } },
        })),
      ];
    }

    if (vehicleType) {
      const normalized = vehicleType.trim().toUpperCase();
      where.vehicleTypes = {
        has: DRIVER_VEHICLE_CAPABILITIES.has(normalized) ? normalized : '__NO_MATCH__',
      };
    }

    if (zone) {
      where.zone = { equals: zone, mode: 'insensitive' };
    }

    if (verificationStage) {
      where.verificationStage = verificationStage;
    }

    const regionFilters: Prisma.DriverWhereInput[] = [];
    const scopedRegionIds = query.regionId
      ? [query.regionId]
      : query.regionIds && query.regionIds.length > 0
        ? query.regionIds
        : [];

    if (scopedRegionIds.length > 0) {
      regionFilters.push({
        OR: [
          { regionId: { in: scopedRegionIds } },
          { assignedRegions: { some: { regionId: { in: scopedRegionIds } } } },
        ],
      });
    }

    // filter by regions
    const requestedRegions: string[] = [];
    if (query.region) {
      requestedRegions.push(query.region);
    }
    if (query.regions && query.regions.length > 0) {
      requestedRegions.push(...query.regions);
    }

    if (requestedRegions.length > 0) {
      const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
      const requestedUuids = requestedRegions.filter((r) => UUID_REGEX.test(r));
      const requestedNames = requestedRegions.filter((r) => !UUID_REGEX.test(r));

      const regionOrConditions: any[] = [];
      if (requestedUuids.length > 0) {
        regionOrConditions.push(
          { regionId: { in: requestedUuids } },
          { assignedRegions: { some: { regionId: { in: requestedUuids } } } }
        );
      }
      if (requestedNames.length > 0) {
        regionOrConditions.push(
          { zone: { in: requestedNames, mode: 'insensitive' } },
          { region: { name: { in: requestedNames, mode: 'insensitive' } } },
          { region: { code: { in: requestedNames, mode: 'insensitive' } } },
          { assignedRegions: { some: { region: { name: { in: requestedNames, mode: 'insensitive' } } } } },
          { assignedRegions: { some: { region: { code: { in: requestedNames, mode: 'insensitive' } } } } }
        );
      }

      if (regionOrConditions.length > 0) {
        regionFilters.push({ OR: regionOrConditions });
      }
    }

    if (regionFilters.length) {
      where.AND = [...(where.AND ?? []), ...regionFilters];
    }

    if (search && search.trim().length > 0) {
      const term = search.trim();
      where.OR = [
        { user: { fullName: { contains: term, mode: 'insensitive' } } },
        { user: { phone: { contains: term } } },
        { user: { email: { contains: term, mode: 'insensitive' } } },
        { driverCode: { contains: term, mode: 'insensitive' } },
      ];
    }

    const orderBy =
      sortBy === 'fullName' ? { user: { fullName: sortOrder } } : { [sortBy]: sortOrder };

    const summaryFilter = onboardingQueue
      ? { AND: regionFilters, OR: where.OR }
      : scopedRegionIds.length > 0
        ? {
            OR: [
              { regionId: { in: scopedRegionIds } },
              { assignedRegions: { some: { regionId: { in: scopedRegionIds } } } },
            ],
          }
        : {};

    const [total, records, pendingVerification, onBoardings, reUploads] = await Promise.all([
      this.db.driver.count({ where }),
      this.db.driver.findMany({
        where,
        skip,
        take: limit,
        orderBy,
        include: {
          ...driverUserInclude,
          ...driverPreferredZonesInclude,
          documents: {
            select: {
              id: true,
              documentType: true,
              side: true,
              status: true,
              objectKey: true,
              originalFileName: true,
              contentType: true,
              sizeBytes: true,
              submittedAt: true,
              reviewedAt: true,
              rejectionReason: true,
            },
          },
          trips: {
            where: { status: { in: ['ASSIGNED', 'ONGOING', 'CLOSED'] } },
            select: { status: true, scheduledAt: true },
          },
          leaveRequests: {
            where: { responseStatus: 'NO', requestStatus: 'APPROVED' },
            select: { forDate: true },
            orderBy: { forDate: 'asc' },
          },
        },
      }),
      this.db.driver.count({
        where: { ...summaryFilter, status: DriverStatus.PENDING_REVIEW },
      }),
      this.db.driver.count({
        where: { ...summaryFilter, status: DriverStatus.PENDING_ONBOARDING },
      }),
      this.db.driver.count({
        where: {
          ...summaryFilter,
          status: { in: [...ONBOARDING_QUEUE_STATUSES] },
          documents: { some: { status: DriverDocumentStatus.REJECTED } },
        },
      }),
    ]);

    const drivers: AdminDriverListItemDto[] = records.map((record: any) =>
      this.mapDirectoryDriverRecord(record)
    );

    const summary: DriverOnboardingSummaryDto = {
      pending_verification: pendingVerification,
      on_boardings: onBoardings,
      're-uploads': reUploads,
    };

    return { drivers, total, summary };
  }

  private mapDirectoryDriverRecord(record: any): AdminDriverListItemDto {
    const docsBySlot = new Map<string, any>();
    for (const doc of record.documents || []) {
      docsBySlot.set(doc.documentType + '_' + doc.side, doc);
    }

    let approvedCount = 0;
    let pendingCount = 0;
    let rejectedCount = 0;
    for (const slot of ONBOARDING_DOCUMENT_SLOTS) {
      const doc = docsBySlot.get(slot.documentType + '_' + slot.side);
      if (!doc || doc.status === DriverDocumentStatus.PENDING_UPLOAD) continue;
      if (doc.status === DriverDocumentStatus.APPROVED) {
        approvedCount++;
      } else if (doc.status === DriverDocumentStatus.REJECTED) {
        rejectedCount++;
      } else if (
        doc.status === DriverDocumentStatus.PENDING_REVIEW ||
        doc.status === DriverDocumentStatus.UPLOADED ||
        doc.status === DriverDocumentStatus.RE_UPLOADED
      ) {
        pendingCount++;
      }
    }

    const isFullyCompliant = approvedCount === ONBOARDING_DOCUMENT_SLOTS.length;
    const trips = record.trips || [];
    let hasOngoingTrip = false;
    let activeTripsCount = 0;
    let completedTripsCount = 0;

    for (const trip of trips) {
      if (trip.status === 'ONGOING') {
        hasOngoingTrip = true;
        activeTripsCount++;
      } else if (trip.status === 'ASSIGNED') {
        activeTripsCount++;
      } else if (trip.status === 'CLOSED') {
        completedTripsCount++;
      }
    }

    const documents: DriverDocumentItemDto[] = (record.documents || []).map((doc: any) => ({
      id: doc.id,
      documentType: doc.documentType as DriverDocumentType,
      side: doc.side as DriverDocumentSide,
      status: doc.status as DriverDocumentStatus,
      originalFileName: doc.originalFileName ?? null,
      contentType: doc.contentType ?? null,
      sizeBytes: doc.sizeBytes ?? null,
      submittedAt: doc.submittedAt ?? null,
      reviewedAt: doc.reviewedAt ?? null,
      rejectionReason: doc.rejectionReason ?? null,
      viewUrl: null,
    }));

    const unavailableDates: string[] = (record.leaveRequests || []).map((u: any) =>
      u.forDate instanceof Date
        ? u.forDate.toISOString().slice(0, 10)
        : String(u.forDate).slice(0, 10)
    );

    const tripAssignedDates: string[] = Array.from(
      new Set<string>(
        trips
          .filter((t: any) => t.status === 'ASSIGNED' && t.scheduledAt)
          .map((t: any) =>
            t.scheduledAt instanceof Date
              ? toDriverCalendarDate(t.scheduledAt)
              : String(t.scheduledAt).slice(0, 10)
          )
      )
    );

    return {
      id: record.id,
      driverCode: record.driverCode,
      fullName: record.user?.fullName ?? '',
      phone: record.user?.phone ?? '',
      email: mapApiEmail(record.user?.email),
      status: record.status as DriverStatus,
      verificationStage: record.verificationStage ?? 'SUBMITTED',
      zone: record.zone,
      regionId: record.regionId ?? null,
      preferredZones: mapDriverPreferredZones(record),
      pincode: record.pincode,
      locality: record.locality,
      vehicleType: fromVehicleTypes(record.vehicleTypes),
      vehicleNumber: null,
      vehicleModel: null,
      profileImageUrl: record.profileImageUrl ?? null,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
      documents,
      kycSummary: {
        totalRequired: ONBOARDING_DOCUMENT_SLOTS.length,
        approvedCount,
        pendingCount,
        rejectedCount,
        isFullyCompliant,
      },
      fleetStats: {
        hasOngoingTrip,
        activeTripsCount,
        completedTripsCount,
      },
      unavailableDates,
      tripAssignedDates,
    };
  }
}
