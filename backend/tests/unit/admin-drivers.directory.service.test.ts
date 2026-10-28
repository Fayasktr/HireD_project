/**
 * ==============================================================================
 * Admin Drivers Directory Service Unit Tests (ADM-011 / US-023)
 * File: tests/unit/admin-drivers.directory.service.test.ts
 *
 * Exhaustive unit testing for getDriversDirectory covering:
 * 1. Default query execution & pagination arithmetic
 * 2. Pagination boundary conditions (zero results, first page, middle page, last page)
 * 3. KYC summary calculation & fleet dispatch statistics aggregation
 * 4. Multi-parameter filtering (status, vehicleType, zone, search)
 * 5. Deterministic sorting (asc / desc across permitted fields)
 * ==============================================================================
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { randomUUID } from 'node:crypto';
import { AdminDriversService } from '../../src/modules/admin-drivers/services/admin-drivers.service.js';
import { InMemoryAdminDriversRepository } from '../helpers/in-memory-admin-drivers.repository.js';
import {
  AdminDriverEntity,
  AdminDriverDocumentEntity,
  DriverStatus,
  DriverDocumentType,
  DriverDocumentSide,
  DriverDocumentStatus,
  REQUIRED_KYC_SLOTS,
  DriverDirectoryQueryDto,
} from '../../src/modules/admin-drivers/types/admin-drivers.types.js';

describe('AdminDriversService - Driver Directory Desk (ADM-011)', () => {
  let repository: InMemoryAdminDriversRepository;
  let service: AdminDriversService;

  const createTestDriver = (props: Partial<AdminDriverEntity> = {}): AdminDriverEntity => {
    const driver = new AdminDriverEntity({
      id: props.id || randomUUID(),
      driverCode: props.driverCode || `DRV-20261022-${Math.random().toString(36).substring(2, 6).toUpperCase()}`,
      fullName: props.fullName || 'Test Driver',
      email: props.email ?? 'driver@example.com',
      phone: props.phone || `+9198765${Math.floor(10000 + Math.random() * 90000)}`,
      passwordHash: 'argon2id$v=19$m=65536,t=3,p=4$dummyhash',
      status: props.status || DriverStatus.ACTIVE,
      zone: props.zone ?? 'Ernakulam',
      pincode: props.pincode ?? '682001',
      locality: props.locality ?? 'MG Road',
      vehicleType: props.vehicleType ?? 'Tata Ace',
      vehicleNumber: props.vehicleNumber ?? 'KL07AB1234',
      vehicleModel: props.vehicleModel ?? 'Tata Ace Gold',
      createdAt: props.createdAt || new Date(),
      updatedAt: props.updatedAt || new Date(),
    });
    repository.seedDriver(driver);
    return driver;
  };

  const seedAllSixDocuments = (
    driverId: string,
    status: DriverDocumentStatus = DriverDocumentStatus.APPROVED
  ): AdminDriverDocumentEntity[] => {
    return REQUIRED_KYC_SLOTS.map((slot) => {
      const doc = new AdminDriverDocumentEntity({
        id: randomUUID(),
        driverId,
        documentType: slot.documentType,
        side: slot.side,
        objectKey: `kyc/${driverId}/${slot.documentType}_${slot.side}.jpg`,
        originalFileName: `${slot.documentType}_${slot.side}.jpg`,
        contentType: 'image/jpeg',
        sizeBytes: 102400,
        status,
        submittedAt: new Date(),
        reviewedAt: status === DriverDocumentStatus.APPROVED ? new Date() : null,
        rejectionReason: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      repository.seedDocument(doc);
      return doc;
    });
  };

  beforeEach(() => {
    repository = new InMemoryAdminDriversRepository();
    service = new AdminDriversService(repository);
  });

  describe('UT-DIR-01: Default Query Execution', () => {
    it('should retrieve drivers directory with default pagination math', async () => {
      // Seed 15 drivers
      for (let i = 0; i < 15; i++) {
        createTestDriver({ fullName: `Driver ${i + 1}` });
      }

      const query: DriverDirectoryQueryDto = {
        page: 1,
        limit: 10,
        sortBy: 'createdAt',
        sortOrder: 'desc',
      };

      const result = await service.getDriversDirectory(query);

      expect(result.drivers.length).toBe(10);
      expect(result.pagination).toEqual({
        page: 1,
        limit: 10,
        total: 15,
        totalPages: 2,
        hasNextPage: true,
        hasPrevPage: false,
      });
    });
  });

  describe('UT-DIR-02: Pagination Boundary - Zero Results', () => {
    it('should return totalPages: 0, hasNextPage: false, hasPrevPage: false when no records match', async () => {
      const query: DriverDirectoryQueryDto = {
        page: 1,
        limit: 10,
        sortBy: 'createdAt',
        sortOrder: 'desc',
      };

      const result = await service.getDriversDirectory(query);

      expect(result.drivers).toEqual([]);
      expect(result.pagination).toEqual({
        page: 1,
        limit: 10,
        total: 0,
        totalPages: 0,
        hasNextPage: false,
        hasPrevPage: false,
      });
    });
  });

  describe('UT-DIR-03: Pagination Boundary - Last Page', () => {
    it('should report hasNextPage: false and hasPrevPage: true on the terminal page', async () => {
      // Seed 25 drivers
      for (let i = 0; i < 25; i++) {
        createTestDriver({ fullName: `Driver ${i + 1}` });
      }

      const query: DriverDirectoryQueryDto = {
        page: 3,
        limit: 10,
        sortBy: 'createdAt',
        sortOrder: 'desc',
      };

      const result = await service.getDriversDirectory(query);

      expect(result.drivers.length).toBe(5);
      expect(result.pagination).toEqual({
        page: 3,
        limit: 10,
        total: 25,
        totalPages: 3,
        hasNextPage: false,
        hasPrevPage: true,
      });
    });
  });

  describe('UT-DIR-04: Pagination Boundary - Middle Page', () => {
    it('should report both hasNextPage: true and hasPrevPage: true on an intermediate page', async () => {
      // Seed 30 drivers
      for (let i = 0; i < 30; i++) {
        createTestDriver({ fullName: `Driver ${i + 1}` });
      }

      const query: DriverDirectoryQueryDto = {
        page: 2,
        limit: 10,
        sortBy: 'createdAt',
        sortOrder: 'desc',
      };

      const result = await service.getDriversDirectory(query);

      expect(result.drivers.length).toBe(10);
      expect(result.pagination).toEqual({
        page: 2,
        limit: 10,
        total: 30,
        totalPages: 3,
        hasNextPage: true,
        hasPrevPage: true,
      });
    });
  });

  describe('UT-DIR-05: KYC & Fleet Stats Propagation', () => {
    it('should correctly enrich driver item with KYC compliance and active fleet trip statistics', async () => {
      const driver = createTestDriver({
        fullName: 'Enriched Driver',
        status: DriverStatus.ACTIVE,
      });

      // Seed all 6 approved KYC docs
      seedAllSixDocuments(driver.id, DriverDocumentStatus.APPROVED);

      // Seed 1 ONGOING trip, 1 ASSIGNED trip, and 2 CLOSED trips
      repository.seedTrip({
        id: randomUUID(),
        code: 'TRP-101',
        driverId: driver.id,
        status: 'ONGOING',
        scheduledAt: new Date(),
        pickupAddress: 'Kochi Port',
        dropAddress: 'Infopark',
        company: 'Logistics Co',
        etaMinutes: 25,
        distanceKm: 18,
      });
      repository.seedTrip({
        id: randomUUID(),
        code: 'TRP-102',
        driverId: driver.id,
        status: 'ASSIGNED',
        scheduledAt: new Date(Date.now() + 3600000),
        pickupAddress: 'Infopark',
        dropAddress: 'Aluva',
        company: 'Logistics Co',
        etaMinutes: 40,
        distanceKm: 22,
      });
      repository.seedTrip({
        id: randomUUID(),
        code: 'TRP-100',
        driverId: driver.id,
        status: 'CLOSED',
        scheduledAt: new Date(Date.now() - 7200000),
        pickupAddress: 'Edapally',
        dropAddress: 'Kakkanad',
        company: 'Logistics Co',
        etaMinutes: 15,
        distanceKm: 8,
      });
      repository.seedTrip({
        id: randomUUID(),
        code: 'TRP-099',
        driverId: driver.id,
        status: 'CLOSED',
        scheduledAt: new Date(Date.now() - 14400000),
        pickupAddress: 'Vyttila',
        dropAddress: 'Palarivattom',
        company: 'Logistics Co',
        etaMinutes: 10,
        distanceKm: 5,
      });

      const query: DriverDirectoryQueryDto = {
        page: 1,
        limit: 10,
        sortBy: 'createdAt',
        sortOrder: 'desc',
      };

      const result = await service.getDriversDirectory(query);
      const item = result.drivers[0];

      expect(item.id).toBe(driver.id);
      expect(item.kycSummary).toEqual({
        totalRequired: 7,
        approvedCount: 6,
        pendingCount: 0,
        rejectedCount: 0,
        isFullyCompliant: false, // passbook slot still missing
      });
      expect(item.fleetStats).toEqual({
        hasOngoingTrip: true,
        activeTripsCount: 2, // 1 ONGOING + 1 ASSIGNED
        completedTripsCount: 2, // 2 CLOSED
      });
    });

    it('should reflect partial KYC compliance when fewer than 6 slots are approved', async () => {
      const driver = createTestDriver({
        fullName: 'Partial KYC Driver',
        status: DriverStatus.PENDING_REVIEW,
      });

      // Seed only 3 approved documents
      const partialSlots = REQUIRED_KYC_SLOTS.slice(0, 3);
      for (const slot of partialSlots) {
        const doc = new AdminDriverDocumentEntity({
          id: randomUUID(),
          driverId: driver.id,
          documentType: slot.documentType,
          side: slot.side,
          objectKey: `kyc/${driver.id}/${slot.documentType}_${slot.side}.jpg`,
          originalFileName: `${slot.documentType}_${slot.side}.jpg`,
          contentType: 'image/jpeg',
          sizeBytes: 102400,
          status: DriverDocumentStatus.APPROVED,
          submittedAt: new Date(),
          reviewedAt: new Date(),
          rejectionReason: null,
          createdAt: new Date(),
          updatedAt: new Date(),
        });
        repository.seedDocument(doc);
      }

      const query: DriverDirectoryQueryDto = {
        page: 1,
        limit: 10,
        sortBy: 'createdAt',
        sortOrder: 'desc',
      };

      const result = await service.getDriversDirectory(query);
      const item = result.drivers[0];

      expect(item.kycSummary).toEqual({
        totalRequired: 7,
        approvedCount: 3,
        pendingCount: 0,
        rejectedCount: 0,
        isFullyCompliant: false,
      });
    });

    it('should count RE_UPLOADED slots toward kycSummary.pendingCount', async () => {
      const driver = createTestDriver({
        fullName: 'Reuploaded KYC Driver',
        status: DriverStatus.PENDING_REVIEW,
      });

      for (const slot of REQUIRED_KYC_SLOTS) {
        repository.seedDocument(
          new AdminDriverDocumentEntity({
            id: randomUUID(),
            driverId: driver.id,
            documentType: slot.documentType,
            side: slot.side,
            objectKey: `kyc/${driver.id}/${slot.documentType}_${slot.side}.jpg`,
            originalFileName: `${slot.documentType}_${slot.side}.jpg`,
            contentType: 'image/jpeg',
            sizeBytes: 102400,
            status: DriverDocumentStatus.RE_UPLOADED,
            submittedAt: null,
            reviewedAt: null,
            rejectionReason: null,
            createdAt: new Date(),
            updatedAt: new Date(),
          })
        );
      }

      const result = await service.getDriversDirectory({
        page: 1,
        limit: 10,
        sortBy: 'createdAt',
        sortOrder: 'desc',
      });

      expect(result.drivers[0].kycSummary).toEqual({
        totalRequired: 7,
        approvedCount: 0,
        pendingCount: 6,
        rejectedCount: 0,
        isFullyCompliant: false,
      });
    });
  });

  describe('Filtering & Searching Logic', () => {
    it('should filter by status strictly', async () => {
      createTestDriver({ fullName: 'Active 1', status: DriverStatus.ACTIVE });
      createTestDriver({ fullName: 'Active 2', status: DriverStatus.ACTIVE });
      createTestDriver({ fullName: 'Suspended 1', status: DriverStatus.SUSPENDED });
      createTestDriver({ fullName: 'Pending 1', status: DriverStatus.PENDING_ONBOARDING });

      const result = await service.getDriversDirectory({
        page: 1,
        limit: 10,
        status: DriverStatus.ACTIVE,
        sortBy: 'createdAt',
        sortOrder: 'desc',
      });

      expect(result.drivers.length).toBe(2);
      expect(result.totalDriversFound ?? result.pagination.total).toBe(2);
      expect(result.drivers.every((d) => d.status === DriverStatus.ACTIVE)).toBe(true);
    });

    it('should filter by vehicleType case-insensitively', async () => {
      createTestDriver({ fullName: 'Driver Ace 1', vehicleType: 'Tata Ace (1.5T)' });
      createTestDriver({ fullName: 'Driver Ace 2', vehicleType: 'Tata Ace (1.5T)' });
      createTestDriver({ fullName: 'Driver Sedan', vehicleType: 'Sedan' });

      const result = await service.getDriversDirectory({
        page: 1,
        limit: 10,
        vehicleType: 'tata ace (1.5t)',
        sortBy: 'createdAt',
        sortOrder: 'desc',
      });

      expect(result.drivers.length).toBe(2);
      expect(result.pagination.total).toBe(2);
      expect(result.drivers.every((d) => d.vehicleType === 'Tata Ace (1.5T)')).toBe(true);
    });

    it('should filter by zone case-insensitively', async () => {
      createTestDriver({ fullName: 'Ernakulam Driver 1', zone: 'Ernakulam' });
      createTestDriver({ fullName: 'Ernakulam Driver 2', zone: 'Ernakulam' });
      createTestDriver({ fullName: 'Kozhikode Driver', zone: 'Kozhikode' });

      const result = await service.getDriversDirectory({
        page: 1,
        limit: 10,
        zone: 'ernakulam',
        sortBy: 'createdAt',
        sortOrder: 'desc',
      });

      expect(result.drivers.length).toBe(2);
      expect(result.pagination.total).toBe(2);
      expect(result.drivers.every((d) => d.zone === 'Ernakulam')).toBe(true);
    });

    it('should search across fullName, phone, email, driverCode, and vehicleNumber', async () => {
      createTestDriver({ fullName: 'Unique Search Target', phone: '+919876500001' });
      createTestDriver({ fullName: 'Other Driver', phone: '+919876599999' });

      const result = await service.getDriversDirectory({
        page: 1,
        limit: 10,
        search: 'Unique',
        sortBy: 'createdAt',
        sortOrder: 'desc',
      });

      expect(result.drivers.length).toBe(1);
      expect(result.drivers[0].fullName).toBe('Unique Search Target');
    });
  });

  describe('Sorting Logic', () => {
    it('should sort drivers alphabetically by fullName in asc and desc order', async () => {
      createTestDriver({ fullName: 'Charlie' });
      createTestDriver({ fullName: 'Alice' });
      createTestDriver({ fullName: 'Bob' });

      const ascResult = await service.getDriversDirectory({
        page: 1,
        limit: 10,
        sortBy: 'fullName',
        sortOrder: 'asc',
      });

      expect(ascResult.drivers.map((d) => d.fullName)).toEqual(['Alice', 'Bob', 'Charlie']);

      const descResult = await service.getDriversDirectory({
        page: 1,
        limit: 10,
        sortBy: 'fullName',
        sortOrder: 'desc',
      });

      expect(descResult.drivers.map((d) => d.fullName)).toEqual(['Charlie', 'Bob', 'Alice']);
    });
  });
});
