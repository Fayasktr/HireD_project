/**
 * ==============================================================================
 * In-Memory Test Double for IAdminDriversRepository
 * File: tests/helpers/in-memory-admin-drivers.repository.ts
 *
 * Implements Liskov Substitution Principle (LSP) for fast, isolated testing.
 * Supports ADM-007 (US-018) and ADM-008 (US-019).
 * ==============================================================================
 */

import { randomUUID } from 'node:crypto';
import { DriverType, DriverVerificationStage } from '@prisma/client';
import { resolveVerificationStage } from '../../src/modules/admin-drivers/policies/admin-drivers.verification-stage.policy.js';
import {
  AdminDriverEntity,
  AdminDriverDocumentEntity,
  CreateDriverPersistenceInput,
  DriverContractRecord,
  DriverDocumentSide,
  DriverDocumentStatus,
  DriverDocumentType,
  DriverStatus,
  IAdminDriversRepository,
  ReviewBankDocumentDto,
  DriverOnboardingInspectionRecord,
  UpdateDriverContractPersistenceInput,
  UpdateDriverStatusPersistenceInput,
  UpdateDriverStatusPersistenceResult,
  ImpactedUpcomingTripDto,
  DriverOngoingTripDetailDto,
  DriverTripCounts,
  SuspendDriverPersistenceInput,
  SuspendDriverPersistenceResult,
  DriverDirectoryQueryDto,
  AdminDriverListItemDto,
  REQUIRED_KYC_SLOTS,
  ONBOARDING_DOCUMENT_SLOTS,
  ONBOARDING_QUEUE_STATUSES,
  DriverDocumentItemDto,
  DriverOnboardingSummaryDto,
  BatchReviewOnboardingSlotDto,
  BatchReviewPersistenceResult,
  PendingCreditedTripDto,
  CreatePayoutBatchPersistenceInput,
  CreatePayoutBatchResult,
  DriverPayoutBatchWithRelations,
  AdminDriverBankAccountRecord,
  UpdateDriverBankVerificationPersistence,
  AdminDriverAvailabilityDto,
} from '../../src/modules/admin-drivers/types/admin-drivers.types.js';
import { DuplicateError, NotFoundError, BadRequestError } from '../../src/shared/errors/app.error.js';

export interface InMemoryTripRecord {
  id: string;
  code: string;
  driverId: string;
  status: 'ASSIGNED' | 'ONGOING' | 'CLOSED' | 'RELEASED' | 'MISSED' | 'CANCELLED';
  scheduledAt: Date;
  startedAt?: Date | null;
  pickupAddress: string;
  dropAddress: string;
  company: string;
  etaMinutes: number;
  distanceKm: number;
  vehicleNeeded?: string | null;
  contactName?: string;
  contactPhone?: string;
  walletCreditAmount?: number | null;
  payoutStatus?: 'CREDITED' | 'NONE' | 'DECIDED_BY_ADMIN' | 'SETTLED' | null;
  payoutBatchId?: string | null;
  settledPayoutAt?: Date | null;
}

export class InMemoryAdminDriversRepository implements IAdminDriversRepository {
  public drivers = new Map<string, AdminDriverEntity>();
  public documents = new Map<string, AdminDriverDocumentEntity>();
  public bankAccounts = new Map<string, AdminDriverBankAccountRecord>();
  public activeTripsCountByDriver = new Map<string, number>();
  public refreshTokensByDriver = new Map<string, Array<{ id: string; isRevoked: boolean }>>();
  public seededTrips = new Map<string, InMemoryTripRecord>();
  public payoutBatches = new Map<string, DriverPayoutBatchWithRelations>();
  public unavailableDatesByDriver = new Map<string, string[]>();
  public contracts = new Map<string, DriverContractRecord>();
  public activeRegions = new Set<string>();

  public async findByPhone(phone: string): Promise<AdminDriverEntity | null> {
    for (const driver of this.drivers.values()) {
      if (driver.phone === phone) {
        return driver;
      }
    }
    return null;
  }

  public async findByEmail(email: string): Promise<AdminDriverEntity | null> {
    const target = email.toLowerCase().trim();
    for (const driver of this.drivers.values()) {
      if (driver.email && driver.email.toLowerCase() === target) {
        return driver;
      }
    }
    return null;
  }

  public async findByDriverCode(driverCode: string): Promise<AdminDriverEntity | null> {
    for (const driver of this.drivers.values()) {
      if (driver.driverCode === driverCode) {
        return driver;
      }
    }
    return null;
  }

  public async createDriver(data: CreateDriverPersistenceInput): Promise<AdminDriverEntity> {
    for (const driver of this.drivers.values()) {
      if (driver.phone === data.phone) {
        throw new DuplicateError('Driver', 'phone', data.phone);
      }
      if (data.email && driver.email && driver.email.toLowerCase() === data.email.toLowerCase()) {
        throw new DuplicateError('Driver', 'email', data.email);
      }
      if (driver.driverCode === data.driverCode) {
        throw new DuplicateError('Driver', 'driverCode', data.driverCode);
      }
    }

    const id = randomUUID();
    const entity = new AdminDriverEntity({
      id,
      driverCode: data.driverCode,
      fullName: data.fullName,
      email: data.email,
      phone: data.phone,
      passwordHash: data.passwordHash,
      status: data.status,
      zone: data.zone,
      pincode: data.pincode,
      locality: data.locality,
      vehicleType: data.vehicleType,
      vehicleNumber: data.vehicleNumber,
      vehicleModel: data.vehicleModel,
      profileImageUrl: (data as { profileImageUrl?: string | null }).profileImageUrl ?? null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    this.drivers.set(id, entity);
    return entity;
  }

  public async findById(id: string): Promise<AdminDriverEntity | null> {
    return this.drivers.get(id) ?? null;
  }

  public async findDocumentsByDriverId(driverId: string): Promise<AdminDriverDocumentEntity[]> {
    const result: AdminDriverDocumentEntity[] = [];
    for (const doc of this.documents.values()) {
      if (doc.driverId === driverId) {
        result.push(doc);
      }
    }
    return result;
  }

  public async findDocumentBySlot(
    driverId: string,
    documentType: DriverDocumentType,
    side: DriverDocumentSide
  ): Promise<AdminDriverDocumentEntity | null> {
    const key = `${driverId}_${documentType}_${side}`;
    return this.documents.get(key) ?? null;
  }

  public async updateDocumentReview(
    driverId: string,
    documentType: DriverDocumentType,
    side: DriverDocumentSide,
    status: DriverDocumentStatus,
    rejectionReason: string | null,
    reviewedAt: Date
  ): Promise<AdminDriverDocumentEntity> {
    const key = `${driverId}_${documentType}_${side}`;
    const existing = this.documents.get(key);
    if (!existing) {
      throw new NotFoundError('DriverDocument', `${driverId}/${documentType}/${side}`);
    }

    const updated = new AdminDriverDocumentEntity({
      id: existing.id,
      driverId: existing.driverId,
      documentType: existing.documentType,
      side: existing.side,
      objectKey: existing.objectKey,
      originalFileName: existing.originalFileName,
      contentType: existing.contentType,
      sizeBytes: existing.sizeBytes,
      status,
      submittedAt: existing.submittedAt,
      reviewedAt,
      rejectionReason,
      createdAt: existing.createdAt,
      updatedAt: new Date(),
    });
    this.documents.set(key, updated);
    return updated;
  }

  public async updateDriverStatus(driverId: string, status: DriverStatus): Promise<AdminDriverEntity> {
    const existing = this.drivers.get(driverId);
    if (!existing) {
      throw new NotFoundError('Driver', driverId);
    }
    const updated = new AdminDriverEntity({
      id: existing.id,
      driverCode: existing.driverCode,
      fullName: existing.fullName,
      email: existing.email,
      phone: existing.phone,
      passwordHash: existing.passwordHash,
      status,
      zone: existing.zone,
      pincode: existing.pincode,
      locality: existing.locality,
      vehicleType: existing.vehicleType,
      vehicleNumber: existing.vehicleNumber,
      vehicleModel: existing.vehicleModel,
      profileImageUrl: existing.profileImageUrl,
      createdAt: existing.createdAt,
      updatedAt: new Date(),
    });
    this.drivers.set(driverId, updated);
    return updated;
  }

  public async reviewDocumentWithPromotion(
    driverId: string,
    documentType: DriverDocumentType,
    side: DriverDocumentSide,
    status: DriverDocumentStatus,
    rejectionReason: string | null,
    reviewedAt: Date,
    promoteToActive: boolean
  ): Promise<{ document: AdminDriverDocumentEntity; updatedDriverStatus?: DriverStatus }> {
    const key = `${driverId}_${documentType}_${side}`;
    const existingDoc = this.documents.get(key);
    if (!existingDoc) {
      throw new NotFoundError('DriverDocument', `${driverId}/${documentType}/${side}`);
    }

    const updatedDoc = new AdminDriverDocumentEntity({
      id: existingDoc.id,
      driverId: existingDoc.driverId,
      documentType: existingDoc.documentType,
      side: existingDoc.side,
      objectKey: existingDoc.objectKey,
      originalFileName: existingDoc.originalFileName,
      contentType: existingDoc.contentType,
      sizeBytes: existingDoc.sizeBytes,
      status,
      submittedAt: existingDoc.submittedAt,
      reviewedAt,
      rejectionReason,
      createdAt: existingDoc.createdAt,
      updatedAt: new Date(),
    });
    this.documents.set(key, updatedDoc);

    let newDriverStatus: DriverStatus | undefined;
    const existingDriver = this.drivers.get(driverId);
    if (existingDriver) {
      const driverDocs = Array.from(this.documents.values()).filter((d) => d.driverId === driverId);
      const approvedSlotKeys = new Set<string>();
      let hasRejection = status === DriverDocumentStatus.REJECTED;
      for (const doc of driverDocs) {
        if (doc.status === DriverDocumentStatus.APPROVED) {
          approvedSlotKeys.add(`${doc.documentType}_${doc.side}`);
        } else if (doc.status === DriverDocumentStatus.REJECTED) {
          hasRejection = true;
        }
      }
      const isFullyCompliant = REQUIRED_KYC_SLOTS.every((slot) =>
        approvedSlotKeys.has(`${slot.documentType}_${slot.side}`)
      );
      const nextStage = resolveVerificationStage({
        current: existingDriver.verificationStage,
        isFullyCompliant,
        hasRejection,
        activated: promoteToActive,
      });

      if (promoteToActive || nextStage !== existingDriver.verificationStage) {
        const updatedDriver = new AdminDriverEntity({
          id: existingDriver.id,
          driverCode: existingDriver.driverCode,
          fullName: existingDriver.fullName,
          email: existingDriver.email,
          phone: existingDriver.phone,
          passwordHash: existingDriver.passwordHash,
          status: promoteToActive ? DriverStatus.ACTIVE : existingDriver.status,
          verificationStage: nextStage,
          zone: existingDriver.zone,
          regionId: existingDriver.regionId,
          pincode: existingDriver.pincode,
          locality: existingDriver.locality,
          vehicleType: existingDriver.vehicleType,
          vehicleTypes: existingDriver.vehicleTypes,
          vehicleNumber: existingDriver.vehicleNumber,
          vehicleModel: existingDriver.vehicleModel,
          profileImageUrl: existingDriver.profileImageUrl,
          createdAt: existingDriver.createdAt,
          updatedAt: new Date(),
        });
        this.drivers.set(driverId, updatedDriver);
        if (promoteToActive) {
          newDriverStatus = DriverStatus.ACTIVE;
        }
      }
    }

    return {
      document: updatedDoc,
      updatedDriverStatus: newDriverStatus,
    };
  }

  // Helpers for test fixtures
  public seedDocument(doc: AdminDriverDocumentEntity): void {
    const key = `${doc.driverId}_${doc.documentType}_${doc.side}`;
    this.documents.set(key, doc);
  }

  public seedDriver(driver: AdminDriverEntity): void {
    this.drivers.set(driver.id, driver);
  }

  // ==============================================================================
  // ADM-009: Driver Status Transition Test Double Methods
  // ==============================================================================

  public async findActiveTripsCountByDriverId(driverId: string): Promise<number> {
    return this.activeTripsCountByDriver.get(driverId) ?? 0;
  }

  public async revokeDriverSessions(driverId: string): Promise<number> {
    const tokens = this.refreshTokensByDriver.get(driverId) || [];
    let revoked = 0;
    for (const t of tokens) {
      if (!t.isRevoked) {
        t.isRevoked = true;
        revoked++;
      }
    }
    return revoked;
  }

  public async updateDriverStatusWithAudit(
    input: UpdateDriverStatusPersistenceInput
  ): Promise<UpdateDriverStatusPersistenceResult> {
    const existing = this.drivers.get(input.driverId);
    if (!existing) {
      throw new NotFoundError('Driver', input.driverId);
    }

    if (existing.status === input.targetStatus) {
      throw new BadRequestError(`Driver is already in ${input.targetStatus} status.`);
    }

    const previousStatus = existing.status;
    let revokedSessionsCount = 0;

    if (input.targetStatus === DriverStatus.SUSPENDED) {
      revokedSessionsCount = await this.revokeDriverSessions(input.driverId);
    }

    const updated = new AdminDriverEntity({
      id: existing.id,
      driverCode: existing.driverCode,
      fullName: existing.fullName,
      email: existing.email,
      phone: existing.phone,
      passwordHash: existing.passwordHash,
      status: input.targetStatus,
      zone: existing.zone,
      pincode: existing.pincode,
      locality: existing.locality,
      vehicleType: existing.vehicleType,
      vehicleNumber: existing.vehicleNumber,
      vehicleModel: existing.vehicleModel,
      profileImageUrl: existing.profileImageUrl,
      createdAt: existing.createdAt,
      updatedAt: new Date(),
    });

    this.drivers.set(input.driverId, updated);

    return {
      driver: updated,
      previousStatus,
      newStatus: input.targetStatus,
      revokedSessionsCount,
      reason: input.reason?.trim() ?? null,
      updatedAt: updated.updatedAt,
    };
  }

  public seedActiveTrips(driverId: string, count: number): void {
    this.activeTripsCountByDriver.set(driverId, count);
  }

  public seedRefreshToken(driverId: string, isRevoked = false): void {
    const list = this.refreshTokensByDriver.get(driverId) || [];
    list.push({ id: randomUUID(), isRevoked });
    this.refreshTokensByDriver.set(driverId, list);
  }

  public seedTrip(trip: InMemoryTripRecord): void {
    this.seededTrips.set(trip.id, trip);
  }

  // ==============================================================================
  // ADM-010: Driver Suspension & Fleet Audit Test Double Methods
  // ==============================================================================

  public async findOngoingTripsCountByDriverId(driverId: string): Promise<number> {
    let count = 0;
    for (const trip of this.seededTrips.values()) {
      if (trip.driverId === driverId && trip.status === 'ONGOING') {
        count++;
      }
    }
    return count;
  }

  public async findUpcomingAssignedTripsByDriverId(driverId: string): Promise<ImpactedUpcomingTripDto[]> {
    const trips: InMemoryTripRecord[] = [];
    for (const trip of this.seededTrips.values()) {
      if (trip.driverId === driverId && trip.status === 'ASSIGNED') {
        trips.push(trip);
      }
    }

    trips.sort((a, b) => new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime());

    return trips.map((t) => ({
      tripId: t.id,
      tripCode: t.code,
      scheduledAt: t.scheduledAt,
      pickupAddress: t.pickupAddress,
      dropAddress: t.dropAddress,
      company: t.company,
      etaMinutes: t.etaMinutes,
      distanceKm: t.distanceKm,
      vehicleNeeded: t.vehicleNeeded ?? null,
    }));
  }

  public async findOngoingTripByDriverId(driverId: string): Promise<DriverOngoingTripDetailDto | null> {
    for (const trip of this.seededTrips.values()) {
      if (trip.driverId === driverId && trip.status === 'ONGOING') {
        return {
          tripId: trip.id,
          tripCode: trip.code,
          status: 'ONGOING',
          scheduledAt: trip.scheduledAt,
          startedAt: trip.startedAt ?? null,
          pickupAddress: trip.pickupAddress,
          dropAddress: trip.dropAddress,
          company: trip.company,
          etaMinutes: trip.etaMinutes,
          distanceKm: trip.distanceKm,
          contactName: trip.contactName ?? 'Passenger Contact',
          contactPhone: trip.contactPhone ?? '+919999999999',
        };
      }
    }
    return null;
  }

  public async getDriverTripCounts(driverId: string): Promise<DriverTripCounts> {
    const counts = { totalTripsCount: 0, activeOngoingTripsCount: 0, totalCompletedTripsCount: 0 };
    for (const trip of this.seededTrips.values()) {
      if (trip.driverId !== driverId) continue;
      counts.totalTripsCount++;
      if (trip.status === 'ONGOING') counts.activeOngoingTripsCount++;
      if (trip.status === 'CLOSED') counts.totalCompletedTripsCount++;
    }
    return counts;
  }

  public async suspendDriverWithTripImpact(
    input: SuspendDriverPersistenceInput
  ): Promise<SuspendDriverPersistenceResult> {
    const existing = this.drivers.get(input.driverId);
    if (!existing) {
      throw new NotFoundError('Driver', input.driverId);
    }

    if (existing.status === DriverStatus.SUSPENDED) {
      throw new BadRequestError('Driver is already suspended.');
    }

    const ongoingCount = await this.findOngoingTripsCountByDriverId(input.driverId);
    if (ongoingCount > 0) {
      throw new BadRequestError('Cannot suspend driver with active ongoing trip in progress');
    }

    const impactedUpcomingTrips = await this.findUpcomingAssignedTripsByDriverId(input.driverId);
    const revokedSessionsCount = await this.revokeDriverSessions(input.driverId);

    const updated = new AdminDriverEntity({
      id: existing.id,
      driverCode: existing.driverCode,
      fullName: existing.fullName,
      email: existing.email,
      phone: existing.phone,
      passwordHash: existing.passwordHash,
      status: DriverStatus.SUSPENDED,
      zone: existing.zone,
      pincode: existing.pincode,
      locality: existing.locality,
      vehicleType: existing.vehicleType,
      vehicleNumber: existing.vehicleNumber,
      vehicleModel: existing.vehicleModel,
      profileImageUrl: existing.profileImageUrl,
      createdAt: existing.createdAt,
      updatedAt: new Date(),
    });

    this.drivers.set(input.driverId, updated);

    return {
      driver: updated,
      previousStatus: existing.status,
      newStatus: DriverStatus.SUSPENDED,
      reason: input.reason.trim(),
      revokedSessionsCount,
      impactedUpcomingTrips,
      suspendedAt: updated.updatedAt,
    };
  }

  public async activateDriver(
    driverId: string
  ): Promise<{ driver: AdminDriverEntity; previousStatus: DriverStatus; activatedAt: Date }> {
    const existing = this.drivers.get(driverId);
    if (!existing) {
      throw new NotFoundError('Driver', driverId);
    }

    if (existing.status === DriverStatus.ACTIVE) {
      throw new BadRequestError('Driver is already active.');
    }

    const updated = new AdminDriverEntity({
      id: existing.id,
      driverCode: existing.driverCode,
      fullName: existing.fullName,
      email: existing.email,
      phone: existing.phone,
      passwordHash: existing.passwordHash,
      status: DriverStatus.ACTIVE,
      zone: existing.zone,
      pincode: existing.pincode,
      locality: existing.locality,
      vehicleType: existing.vehicleType,
      vehicleNumber: existing.vehicleNumber,
      vehicleModel: existing.vehicleModel,
      profileImageUrl: existing.profileImageUrl,
      createdAt: existing.createdAt,
      updatedAt: new Date(),
    });

    this.drivers.set(driverId, updated);

    return {
      driver: updated,
      previousStatus: existing.status,
      activatedAt: updated.updatedAt,
    };
  }

  // ==============================================================================
  // ADM-011 (US-023): Driver Directory Search, Multi-Filter & Pagination Desk
  // ==============================================================================

  public async findDriversDirectory(
    query: DriverDirectoryQueryDto
  ): Promise<{ drivers: AdminDriverListItemDto[]; total: number; summary: DriverOnboardingSummaryDto }> {
    let list = Array.from(this.drivers.values());

    if (query.onboardingQueue) {
      list = list.filter((d) =>
        (ONBOARDING_QUEUE_STATUSES as readonly DriverStatus[]).includes(d.status)
      );
      if (query.status === 'CORRECTIONS' || query.status === 'REUPLOAD_PENDING') {
        const status = query.status === 'CORRECTIONS'
          ? DriverDocumentStatus.RE_UPLOADED
          : DriverDocumentStatus.REJECTED;
        const affectedDriverIds = new Set(
          Array.from(this.documents.values()).filter((document) => document.status === status)
            .map((document) => document.driverId)
        );
        list = list.filter((driver) => affectedDriverIds.has(driver.id));
      } else if (query.status === 'READY_FOR_ACTIVATION') {
        const documents = Array.from(this.documents.values());
        list = list.filter((driver) => REQUIRED_KYC_SLOTS.every((slot) => documents.some((document) =>
          document.driverId === driver.id && document.status === DriverDocumentStatus.APPROVED &&
          document.documentType === slot.documentType && document.side === slot.side
        )));
      } else if (query.status) {
        list = list.filter((d) => d.status === query.status);
      }
    } else if (query.status === 'CORRECTIONS') {
      const reUploadedDriverIds = new Set(
        Array.from(this.documents.values())
          .filter((d) => d.status === DriverDocumentStatus.RE_UPLOADED)
          .map((d) => d.driverId)
      );
      list = list.filter((d) => reUploadedDriverIds.has(d.id));
    } else if (query.status) {
      list = list.filter((d) => d.status === query.status);
    }

    if (query.vehicleType) {
      const targetType = query.vehicleType.toLowerCase().trim();
      list = list.filter(
        (d) => d.vehicleType && d.vehicleType.toLowerCase().trim() === targetType
      );
    }

    if (query.zone) {
      const targetZone = query.zone.toLowerCase().trim();
      list = list.filter(
        (d) => d.zone && d.zone.toLowerCase().trim() === targetZone
      );
    }

    if (query.verificationStage) {
      list = list.filter((d) => d.verificationStage === query.verificationStage);
    }

    if (query.regionId) {
      list = list.filter((d) => d.regionId === query.regionId);
    } else if (query.regionIds && query.regionIds.length > 0) {
      const allowed = new Set(query.regionIds);
      list = list.filter((d) => d.regionId !== null && allowed.has(d.regionId));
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
      const lowerNames = new Set(requestedRegions.map((r) => r.toLowerCase().trim()));
      list = list.filter((d) => {
        const matchesZone = d.zone ? lowerNames.has(d.zone.toLowerCase().trim()) : false;
        const matchesRegionId = d.regionId ? lowerNames.has(d.regionId.toLowerCase().trim()) : false;
        return matchesZone || matchesRegionId;
      });
    }

    if (query.search && query.search.trim().length > 0) {
      const term = query.search.toLowerCase().trim();
      list = list.filter((d) => {
        const matchName = d.fullName.toLowerCase().includes(term);
        const matchPhone = d.phone.includes(term);
        const matchEmail = d.email ? d.email.toLowerCase().includes(term) : false;
        const matchCode = d.driverCode.toLowerCase().includes(term);
        const matchVehicle = d.vehicleNumber ? d.vehicleNumber.toLowerCase().includes(term) : false;
        return matchName || matchPhone || matchEmail || matchCode || matchVehicle;
      });
    }

    const total = list.length;

    const { sortBy, sortOrder } = query;
    list.sort((a, b) => {
      let valA: any = (a as any)[sortBy];
      let valB: any = (b as any)[sortBy];

      if (valA instanceof Date) valA = valA.getTime();
      if (valB instanceof Date) valB = valB.getTime();

      if (typeof valA === 'string') valA = valA.toLowerCase();
      if (typeof valB === 'string') valB = valB.toLowerCase();

      if (valA < valB) return sortOrder === 'asc' ? -1 : 1;
      if (valA > valB) return sortOrder === 'asc' ? 1 : -1;
      return 0;
    });

    const skip = (query.page - 1) * query.limit;
    const sliced = list.slice(skip, skip + query.limit);

    const drivers: AdminDriverListItemDto[] = sliced.map((driver) => {
      const docsBySlot = new Map<string, AdminDriverDocumentEntity>();
      for (const doc of this.documents.values()) {
        if (doc.driverId === driver.id) {
          docsBySlot.set(doc.documentType + '_' + doc.side, doc);
        }
      }

      let approvedCount = 0;
      let pendingCount = 0;
      let rejectedCount = 0;
      for (const slot of ONBOARDING_DOCUMENT_SLOTS) {
        const doc = docsBySlot.get(slot.documentType + '_' + slot.side);
        if (!doc || doc.status === DriverDocumentStatus.PENDING_UPLOAD) {
          continue;
        }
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

      let hasOngoingTrip = false;
      let activeTripsCount = 0;
      let completedTripsCount = 0;

      for (const trip of this.seededTrips.values()) {
        if (trip.driverId === driver.id) {
          if (trip.status === 'ONGOING') {
            hasOngoingTrip = true;
            activeTripsCount++;
          } else if (trip.status === 'ASSIGNED') {
            activeTripsCount++;
          } else if (trip.status === 'CLOSED') {
            completedTripsCount++;
          }
        }
      }

      const driverDocEntities = Array.from(this.documents.values()).filter((d) => d.driverId === driver.id);
      const documents: DriverDocumentItemDto[] = driverDocEntities.map((doc) => ({
        id: doc.id,
        documentType: doc.documentType,
        side: doc.side,
        status: doc.status,
        originalFileName: doc.originalFileName,
        contentType: doc.contentType,
        sizeBytes: doc.sizeBytes,
        submittedAt: doc.submittedAt,
        reviewedAt: doc.reviewedAt,
        rejectionReason: doc.rejectionReason,
        viewUrl: null,
      }));

      return {
        id: driver.id,
        driverCode: driver.driverCode,
        fullName: driver.fullName,
        phone: driver.phone,
        email: driver.email,
        status: driver.status,
        verificationStage: driver.verificationStage,
        zone: driver.zone,
        regionId: driver.regionId,
        pincode: driver.pincode,
        locality: driver.locality,
        vehicleType: driver.vehicleType,
        vehicleNumber: driver.vehicleNumber,
        vehicleModel: driver.vehicleModel,
        profileImageUrl: driver.profileImageUrl,
        createdAt: driver.createdAt,
        updatedAt: driver.updatedAt,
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
        unavailableDates: this.unavailableDatesByDriver.get(driver.id) ?? [],
        tripAssignedDates: Array.from(this.seededTrips.values())
          .filter((t) => t.driverId === driver.id && t.status === 'ASSIGNED')
          .map((t) =>
            t.scheduledAt instanceof Date
              ? t.scheduledAt.toISOString().slice(0, 10)
              : String(t.scheduledAt).slice(0, 10)
          ),
      };
    });

    const allDrivers = Array.from(this.drivers.values());
    const pendingVerification = allDrivers.filter(
      (d) => d.status === DriverStatus.PENDING_REVIEW
    ).length;
    const onBoardings = allDrivers.filter(
      (d) => d.status === DriverStatus.PENDING_ONBOARDING
    ).length;

    const allDocs = Array.from(this.documents.values());
    const reUploadDriversSet = new Set(
      allDocs
        .filter((d) => d.status === DriverDocumentStatus.REJECTED)
        .filter((d) => {
          const driver = this.drivers.get(d.driverId);
          return (
            driver &&
            (ONBOARDING_QUEUE_STATUSES as readonly DriverStatus[]).includes(driver.status)
          );
        })
        .map((d) => d.driverId)
    );

    const summary: DriverOnboardingSummaryDto = {
      pending_verification: pendingVerification,
      on_boardings: onBoardings,
      're-uploads': reUploadDriversSet.size,
    };

    return { drivers, total, summary };
  }

  public async findDriverWithAllDocuments(
    driverId: string
  ): Promise<DriverOnboardingInspectionRecord | null> {
    const driver = this.drivers.get(driverId);
    if (!driver) return null;
    const documents = Array.from(this.documents.values()).filter((d) => d.driverId === driverId);
    documents.sort((a, b) => a.documentType.localeCompare(b.documentType) || a.side.localeCompare(b.side));
    const passbook = documents.find((doc) => String(doc.documentType) === 'PASSBOOK');
    const bank = this.bankAccounts.get(driverId) ?? null;
    const isRejected = bank?.verificationStatus === 'REJECTED';
    return {
      driver,
      documents: documents.filter((doc) => Object.values(DriverDocumentType).includes(doc.documentType)),
      bankAccount: bank
        ? {
            accountHolderName: bank.accountHolderName,
            accountNumber: bank.accountNumber,
            ifscCode: bank.ifscCode,
            bankName: null,
            verificationStatus: bank.verificationStatus,
            rejectedFields: isRejected ? bank.rejectedFields : [],
            rejectionReason: isRejected ? bank.rejectionReason : null,
            fieldRejectionReasons: isRejected ? bank.fieldRejectionReasons : null,
            reviewedAt: bank.reviewedAt ? bank.reviewedAt.toISOString() : null,
          }
        : null,
      bankDocument: passbook ? {
        ...passbook.toJSON(), documentType: 'PASSBOOK', side: DriverDocumentSide.SINGLE, objectKey: passbook.objectKey,
      } : null,
    };
  }

  public async reviewBankDocument(
    driverId: string,
    dto: ReviewBankDocumentDto,
    options: { syncBankAccount?: boolean } = { syncBankAccount: true }
  ): Promise<void> {
    if (!this.drivers.has(driverId)) throw new NotFoundError('Driver', driverId);
    const document = Array.from(this.documents.values()).find((doc) => doc.driverId === driverId && String(doc.documentType) === 'PASSBOOK' && doc.side === DriverDocumentSide.SINGLE);
    if (!document) throw new NotFoundError('Bank document', driverId);
    if (!document.objectKey || document.status === DriverDocumentStatus.PENDING_UPLOAD) throw new BadRequestError('Bank document must be uploaded before review');
    const reviewedAt = new Date();
    Object.assign(document, {
      status: dto.status,
      rejectionReason: dto.status === DriverDocumentStatus.REJECTED ? dto.rejectionReason!.trim() : null,
      reviewedAt,
    });

    if (options.syncBankAccount === false) return;

    const bank = this.bankAccounts.get(driverId);
    if (!bank) return;
    this.bankAccounts.set(driverId, {
      ...bank,
      verificationStatus: dto.status === DriverDocumentStatus.APPROVED ? 'APPROVED' : 'REJECTED',
      rejectedFields: dto.status === DriverDocumentStatus.REJECTED ? ['PASSBOOK'] : [],
      rejectionReason:
        dto.status === DriverDocumentStatus.REJECTED ? dto.rejectionReason!.trim() : null,
      fieldRejectionReasons:
        dto.status === DriverDocumentStatus.REJECTED
          ? { PASSBOOK: dto.rejectionReason!.trim() }
          : null,
      reviewedAt,
      updatedAt: reviewedAt,
    });
  }

  public async batchReviewDocumentsWithAutoActivation(
    driverId: string,
    reviews: BatchReviewOnboardingSlotDto[],
    autoActivate: boolean
  ): Promise<BatchReviewPersistenceResult> {
    const driver = this.drivers.get(driverId);
    if (!driver) {
      throw new NotFoundError('Driver', driverId);
    }

    const driverDocs = Array.from(this.documents.values()).filter((d) => d.driverId === driverId);

    // Invariant: review only uploaded slots (mirrors Prisma update path — no create)
    for (const r of reviews) {
      const existingDoc = driverDocs.find(
        (d) => d.documentType === r.documentType && d.side === r.side
      );
      if (!existingDoc || !existingDoc.objectKey || existingDoc.status === DriverDocumentStatus.PENDING_UPLOAD) {
        throw new BadRequestError(
          'Cannot ' +
            (r.status === DriverDocumentStatus.APPROVED ? 'approve' : 'review') +
            ' document ' +
            r.documentType +
            ' (' +
            r.side +
            ') because it has not been uploaded yet.'
        );
      }
    }

    const now = new Date();
    let reviewsAppliedCount = 0;

    for (const r of reviews) {
      const key = `${driverId}_${r.documentType}_${r.side}`;
      const existing = this.documents.get(key);
      if (!existing) {
        throw new BadRequestError(
          'Cannot review document ' + r.documentType + ' (' + r.side + ') because it has not been uploaded yet.'
        );
      }
      const updated = new AdminDriverDocumentEntity({
        id: existing.id,
        driverId,
        documentType: r.documentType,
        side: r.side,
        objectKey: existing.objectKey,
        originalFileName: existing.originalFileName,
        contentType: existing.contentType,
        sizeBytes: existing.sizeBytes,
        status: r.status,
        submittedAt: existing.submittedAt,
        reviewedAt: now,
        rejectionReason: r.status === DriverDocumentStatus.REJECTED ? (r.rejectionReason ?? null) : null,
        createdAt: existing.createdAt,
        updatedAt: now,
      });
      this.documents.set(key, updated);
      reviewsAppliedCount++;
    }

    const refreshedDocs = Array.from(this.documents.values()).filter((d) => d.driverId === driverId);
    const approvedSlotKeys = new Set<string>();
    let rejectedSlotsCount = 0;

    for (const doc of refreshedDocs) {
      if (doc.status === DriverDocumentStatus.APPROVED) {
        approvedSlotKeys.add(doc.documentType + '_' + doc.side);
      } else if (doc.status === DriverDocumentStatus.REJECTED) {
        rejectedSlotsCount++;
      }
    }

    const approvedSlotsCount = approvedSlotKeys.size;
    const isFullyCompliant = REQUIRED_KYC_SLOTS.every((slot) =>
      approvedSlotKeys.has(slot.documentType + '_' + slot.side)
    );

    let activated = false;
    let updatedDriver = driver;
    const shouldActivate =
      autoActivate &&
      isFullyCompliant &&
      (driver.status === DriverStatus.PENDING_ONBOARDING ||
        driver.status === DriverStatus.PENDING_REVIEW);

    const nextStage = resolveVerificationStage({
      current: driver.verificationStage,
      isFullyCompliant,
      hasRejection: rejectedSlotsCount > 0,
      activated: shouldActivate,
    });

    // Invariant: Auto-activate ONLY if driver is in PENDING_ONBOARDING or PENDING_REVIEW (never SUSPENDED)
    if (shouldActivate) {
      updatedDriver = new AdminDriverEntity({
        id: driver.id,
        driverCode: driver.driverCode,
        fullName: driver.fullName,
        email: driver.email,
        phone: driver.phone,
        passwordHash: driver.passwordHash,
        status: DriverStatus.ACTIVE,
        verificationStage: nextStage,
        zone: driver.zone,
        regionId: driver.regionId,
        pincode: driver.pincode,
        locality: driver.locality,
        vehicleType: driver.vehicleType,
        vehicleTypes: driver.vehicleTypes,
        vehicleNumber: driver.vehicleNumber,
        vehicleModel: driver.vehicleModel,
        profileImageUrl: driver.profileImageUrl,
        createdAt: driver.createdAt,
        updatedAt: now,
      });
      this.drivers.set(driverId, updatedDriver);
      activated = true;
    } else if (
      driver.status === DriverStatus.PENDING_ONBOARDING &&
      (approvedSlotsCount > 0 || rejectedSlotsCount > 0)
    ) {
      updatedDriver = new AdminDriverEntity({
        id: driver.id,
        driverCode: driver.driverCode,
        fullName: driver.fullName,
        email: driver.email,
        phone: driver.phone,
        passwordHash: driver.passwordHash,
        status: DriverStatus.PENDING_REVIEW,
        verificationStage: nextStage,
        zone: driver.zone,
        regionId: driver.regionId,
        pincode: driver.pincode,
        locality: driver.locality,
        vehicleType: driver.vehicleType,
        vehicleTypes: driver.vehicleTypes,
        vehicleNumber: driver.vehicleNumber,
        vehicleModel: driver.vehicleModel,
        profileImageUrl: driver.profileImageUrl,
        createdAt: driver.createdAt,
        updatedAt: now,
      });
      this.drivers.set(driverId, updatedDriver);
    } else if (nextStage !== driver.verificationStage) {
      updatedDriver = new AdminDriverEntity({
        id: driver.id,
        driverCode: driver.driverCode,
        fullName: driver.fullName,
        email: driver.email,
        phone: driver.phone,
        passwordHash: driver.passwordHash,
        status: driver.status,
        verificationStage: nextStage,
        zone: driver.zone,
        regionId: driver.regionId,
        pincode: driver.pincode,
        locality: driver.locality,
        vehicleType: driver.vehicleType,
        vehicleTypes: driver.vehicleTypes,
        vehicleNumber: driver.vehicleNumber,
        vehicleModel: driver.vehicleModel,
        profileImageUrl: driver.profileImageUrl,
        createdAt: driver.createdAt,
        updatedAt: now,
      });
      this.drivers.set(driverId, updatedDriver);
    }

    return {
      driver: updatedDriver,
      documents: refreshedDocs,
      activated,
      reviewsAppliedCount,
      approvedSlotsCount,
      rejectedSlotsCount,
      isFullyCompliant,
    };
  }

  // ==============================================================================
  // ADM-034 (US-077): Driver Wallet Settlement & Payout Dispersal Desk
  // ==============================================================================

  public async findPayoutBatchByIdempotencyKey(
    key: string
  ): Promise<DriverPayoutBatchWithRelations | null> {
    for (const batch of this.payoutBatches.values()) {
      if (batch.idempotencyKey === key) {
        return batch;
      }
    }
    return null;
  }

  public async verifyDriversExist(driverIds: string[]): Promise<string[]> {
    const existing: string[] = [];
    for (const id of driverIds) {
      if (this.drivers.has(id)) {
        existing.push(id);
      }
    }
    return existing;
  }

  public async findPendingCreditedTrips(
    driverIds?: string[]
  ): Promise<PendingCreditedTripDto[]> {
    const result: PendingCreditedTripDto[] = [];
    for (const trip of this.seededTrips.values()) {
      const walletAmount = trip.walletCreditAmount ?? 0;
      if (walletAmount <= 0) continue;
      if (trip.payoutBatchId) continue;
      if (trip.payoutStatus === 'SETTLED') continue;

      const validStatus =
        trip.payoutStatus === 'CREDITED' ||
        trip.payoutStatus === 'DECIDED_BY_ADMIN' ||
        trip.payoutStatus === null ||
        trip.payoutStatus === undefined;
      if (!validStatus) continue;

      if (driverIds && driverIds.length > 0 && !driverIds.includes(trip.driverId)) {
        continue;
      }

      const driver = this.drivers.get(trip.driverId);
      result.push({
        id: trip.id,
        code: trip.code,
        driverId: trip.driverId,
        driverCode: driver?.driverCode,
        driverFullName: driver?.fullName,
        walletCreditAmount: walletAmount,
      });
    }
    return result;
  }

  public async createPayoutBatch(
    input: CreatePayoutBatchPersistenceInput
  ): Promise<CreatePayoutBatchResult> {
    const id = randomUUID();
    const settledAt = new Date();

    // Update trips
    for (const tripId of input.tripIds) {
      const trip = this.seededTrips.get(tripId);
      if (trip) {
        trip.payoutStatus = 'SETTLED';
        trip.payoutBatchId = id;
        trip.settledPayoutAt = settledAt;
      }
    }

    const batch: DriverPayoutBatchWithRelations = {
      id,
      batchNumber: input.batchNumber,
      settledByAdminId: input.settledByAdminId,
      totalAmount: input.totalAmount,
      tripsCount: input.tripsCount,
      driversCount: input.driversCount,
      idempotencyKey: input.idempotencyKey,
      notes: input.notes,
      settledAt,
      createdAt: settledAt,
      updatedAt: settledAt,
      items: input.items.map((item) => {
        const driver = this.drivers.get(item.driverId);
        return {
          id: randomUUID(),
          payoutBatchId: id,
          driverId: item.driverId,
          amount: item.amount,
          tripsCount: item.tripsCount,
          createdAt: settledAt,
          driver: driver
            ? {
                id: driver.id,
                fullName: driver.fullName,
                driverCode: driver.driverCode,
              }
            : undefined,
        };
      }),
      trips: input.tripIds.map((tripId) => {
        const trip = this.seededTrips.get(tripId);
        return {
          id: tripId,
          code: trip?.code ?? '',
          walletCreditAmount: trip?.walletCreditAmount ?? 0,
          driverId: trip?.driverId ?? '',
        };
      }),
    };

    this.payoutBatches.set(id, batch);
    return { batch, created: true };
  }

  public async findBankAccountByDriverId(driverId: string): Promise<AdminDriverBankAccountRecord | null> {
    return this.bankAccounts.get(driverId) ?? null;
  }

  public async updateBankVerification(
    driverId: string,
    data: UpdateDriverBankVerificationPersistence
  ): Promise<AdminDriverBankAccountRecord> {
    const existing = this.bankAccounts.get(driverId);
    if (!existing) {
      throw new NotFoundError('Bank details', driverId);
    }
    const updated: AdminDriverBankAccountRecord = {
      ...existing,
      verificationStatus: data.verificationStatus,
      rejectedFields: data.rejectedFields,
      rejectionReason: data.rejectionReason,
      fieldRejectionReasons: data.fieldRejectionReasons,
      reviewedAt: data.reviewedAt,
      updatedAt: new Date(),
    };
    this.bankAccounts.set(driverId, updated);
    return updated;
  }

  public seedBankAccount(record: AdminDriverBankAccountRecord): void {
    this.bankAccounts.set(record.driverId, record);
  }

  public async getDriverAvailability(driverId: string): Promise<AdminDriverAvailabilityDto> {
    const driver = this.drivers.get(driverId);
    if (!driver) {
      throw new NotFoundError('Driver', driverId);
    }
    const unavailableDates = this.unavailableDatesByDriver.get(driverId) ?? [];
    const trips = Array.from(this.seededTrips.values()).filter(
      (t) => t.driverId === driverId && t.status === 'ASSIGNED'
    );
    const tripAssignedDates = [
      ...new Set(
        trips.map((t) =>
          t.scheduledAt instanceof Date
            ? t.scheduledAt.toISOString().slice(0, 10)
            : String(t.scheduledAt).slice(0, 10)
        )
      ),
    ];
    return {
      driverId: driver.id,
      driverCode: driver.driverCode,
      unavailableDates,
      tripAssignedDates,
    };
  }

  public seedDriverAvailability(driverId: string, dates: string[]): void {
    this.unavailableDatesByDriver.set(driverId, dates);
  }

  public seedActiveRegion(regionId: string): void {
    this.activeRegions.add(regionId);
  }

  public seedDriverContract(record: DriverContractRecord): void {
    this.contracts.set(record.driverId, record);
  }

  public async findDriverContract(driverId: string): Promise<DriverContractRecord | null> {
    const driver = this.drivers.get(driverId);
    if (!driver) return null;
    const existing = this.contracts.get(driverId);
    if (existing) return existing;
    return {
      driverId,
      driverType: DriverType.COMMISSION,
      monthlySalary: null,
      salaryPayoutPercent: '25.00',
      regionId: driver.regionId,
      assignedRegions: driver.regionId ? [driver.regionId] : [],
      updatedAt: driver.updatedAt,
    };
  }

  public async findActiveRegionIds(regionIds: string[]): Promise<string[]> {
    return regionIds.filter((id) => this.activeRegions.has(id));
  }

  public async updateDriverContract(
    driverId: string,
    input: UpdateDriverContractPersistenceInput
  ): Promise<DriverContractRecord> {
    const driver = this.drivers.get(driverId);
    if (!driver) {
      throw new NotFoundError('Driver', driverId);
    }
    const now = new Date();
    const existingContract = this.contracts.get(driverId);
    const assignedRegions =
      existingContract?.assignedRegions ?? (driver.regionId ? [driver.regionId] : []);
    const record: DriverContractRecord = {
      driverId,
      driverType: input.driverType,
      monthlySalary: input.monthlySalary,
      salaryPayoutPercent: input.salaryPayoutPercent,
      regionId: driver.regionId,
      assignedRegions: [...assignedRegions],
      updatedAt: now,
    };
    this.contracts.set(driverId, record);
    this.drivers.set(
      driverId,
      new AdminDriverEntity({
        id: driver.id,
        driverCode: driver.driverCode,
        fullName: driver.fullName,
        email: driver.email,
        phone: driver.phone,
        passwordHash: driver.passwordHash,
        status: driver.status,
        verificationStage: driver.verificationStage,
        zone: driver.zone,
        regionId: driver.regionId,
        pincode: driver.pincode,
        locality: driver.locality,
        vehicleType: driver.vehicleType,
        vehicleTypes: driver.vehicleTypes,
        vehicleNumber: driver.vehicleNumber,
        vehicleModel: driver.vehicleModel,
        profileImageUrl: driver.profileImageUrl,
        createdAt: driver.createdAt,
        updatedAt: now,
      })
    );
    return record;
  }
}


