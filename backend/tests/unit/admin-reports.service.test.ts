/**
 * ==============================================================================
 * Unit Tests: Admin Reports Domain Analytics Service (EPIC-17: ADM-040 to ADM-046)
 * File: tests/unit/admin-reports.service.test.ts
 * Verifies mathematical precision, zero-division immunity, percentage clamping,
 * and business analytics for all 7 operational reports.
 * ==============================================================================
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { TripStatus, OrderStatus, DriverStatus, OrderSource, TripOutcome } from '@prisma/client';
import {
  AdminReportsService,
  round2,
  round1,
  calculatePercentage,
  paginate,
  parseDateRange,
} from '../../src/modules/admin-reports/services/admin-reports.service.js';
import { InMemoryAdminReportsRepository } from '../helpers/in-memory-admin-reports.repository.js';
import {
  RawTripReportEntity,
  RawDriverReportEntity,
  RawCompanyReportEntity,
  RawOrderReportEntity,
} from '../../src/modules/admin-reports/types/admin-reports.types.js';

describe('AdminReportsService Unit Tests (EPIC-17)', () => {
  let repository: InMemoryAdminReportsRepository;
  let service: AdminReportsService;

  beforeEach(() => {
    repository = new InMemoryAdminReportsRepository();
    service = new AdminReportsService(repository);
  });

  // ============================================================================
  // Math & Utility Invariants
  // ============================================================================
  describe('Mathematical & Utility Invariants', () => {
    it('round2 correctly rounds financial numbers avoiding floating point drift', () => {
      expect(round2(0.1 + 0.2)).toBe(0.3);
      expect(round2(100.004)).toBe(100);
      expect(round2(100.005)).toBe(100.01);
      expect(round2(0)).toBe(0);
    });

    it('round1 correctly rounds hours to 1 decimal place', () => {
      expect(round1(7.44)).toBe(7.4);
      expect(round1(7.46)).toBe(7.5);
      expect(round1(0)).toBe(0);
    });

    it('calculatePercentage is immune to zero division and clamps between 0 and 100', () => {
      expect(calculatePercentage(0, 0)).toBe(0);
      expect(calculatePercentage(10, 0)).toBe(0);
      expect(calculatePercentage(-5, 100)).toBe(0);
      expect(calculatePercentage(50, 100)).toBe(50);
      expect(calculatePercentage(1, 3)).toBe(33.33);
      expect(calculatePercentage(150, 100)).toBe(100);
      expect(calculatePercentage(NaN, 100)).toBe(0);
      expect(calculatePercentage(10, NaN)).toBe(0);
    });

    it('paginate correctly handles edge boundaries', () => {
      const items = [1, 2, 3, 4, 5];
      const page1 = paginate(items, 1, 2);
      expect(page1.paginatedItems).toEqual([1, 2]);
      expect(page1.pagination.total).toBe(5);
      expect(page1.pagination.totalPages).toBe(3);

      const page3 = paginate(items, 3, 2);
      expect(page3.paginatedItems).toEqual([5]);

      const empty = paginate([], 1, 10);
      expect(empty.paginatedItems).toEqual([]);
      expect(empty.pagination.totalPages).toBe(1);
    });

    it('parseDateRange correctly sets start and end date boundaries', () => {
      const range = parseDateRange({ startDate: '2026-10-01', endDate: '2026-10-15' });
      expect(range.startDate?.toISOString()).toBe('2026-10-01T00:00:00.000Z');
      expect(range.endDate?.toISOString()).toBe('2026-10-15T23:59:59.999Z');

      const empty = parseDateRange({});
      expect(empty.startDate).toBeUndefined();
      expect(empty.endDate).toBeUndefined();
    });
  });

  // ============================================================================
  // ADM-040 (US-089): Billing Issues & Discrepancies
  // ============================================================================
  describe('ADM-040: Billing Issues & Discrepancies Report', () => {
    it('returns empty summary when there are no trips or issues', async () => {
      const report = await service.getBillingIssuesReport({});
      expect(report.summary.totalDiscrepancies).toBe(0);
      expect(report.summary.totalVarianceAmount).toBe(0);
      expect(report.items).toHaveLength(0);
    });

    it('detects excessive expenses above default threshold (₹1000)', async () => {
      const trip: RawTripReportEntity = {
        id: 't-1',
        code: 'TRP-101',
        orderId: 'o-1',
        driverId: 'd-1',
        status: TripStatus.CLOSED,
        outcome: TripOutcome.COMPLETED,
        scheduledAt: new Date('2026-10-20T10:00:00Z'),
        startedAt: new Date('2026-10-20T10:05:00Z'),
        completedAt: new Date('2026-10-20T11:00:00Z'),
        endedAt: new Date('2026-10-20T11:00:00Z'),
        etaMinutes: 45,
        distanceKm: 25,
        tripAmount: 1500,
        walletCreditAmount: 1200,
        companyShareAmount: 300,
        driverSplitPercent: 80,
        companySplitPercent: 20,
        closedBy: 'DRIVER',
        payoutStatus: 'CREDITED',
        closureNote: null,
        pickupAddress: 'Marine Drive, Kochi',
        dropAddress: 'Infopark, Kakkanad',
        routeShortLabel: 'Kochi -> Kakkanad',
        company: 'FastDelivery Co',
        driver: {
          id: 'd-1',
          driverCode: 'DRV-1001',
          fullName: 'Ajay Kumar',
          phone: '+919876543210',
          vehicleType: 'Sedan',
          vehicleNumber: 'KL-07-AB-1234',
          status: DriverStatus.ACTIVE,
        },
        order: {
          id: 'o-1',
          code: 'ORD-101',
          companyId: 'c-1',
          source: OrderSource.B2B_PORTAL,
          status: OrderStatus.ACCEPTED,
          company: {
            id: 'c-1',
            companyName: 'FastDelivery Co',
            contactPerson: 'Rahul Nair',
            contactEmail: 'rahul@fastdelivery.com',
          },
        },
        expenses: [
          {
            id: 'e-1',
            amount: 1500,
            type: 'FUEL',
            description: 'Emergency diesel refill',
            createdAt: new Date('2026-10-20T10:30:00Z'),
          },
        ],
        concerns: [],
      };

      repository.seedTrips([trip]);

      const report = await service.getBillingIssuesReport({});
      expect(report.summary.totalDiscrepancies).toBe(1);
      expect(report.summary.excessiveExpensesCount).toBe(1);
      expect(report.summary.totalVarianceAmount).toBe(500); // 1500 - 1000
      expect(report.items[0].issueType).toBe('EXPENSE_OVER_THRESHOLD');
      expect(report.items[0].varianceAmount).toBe(500);
    });

    it('detects revenue split mismatch when driver wallet credit differs from split percentage', async () => {
      const trip: RawTripReportEntity = {
        id: 't-2',
        code: 'TRP-102',
        orderId: 'o-2',
        driverId: 'd-1',
        status: TripStatus.CLOSED,
        outcome: TripOutcome.COMPLETED,
        scheduledAt: new Date('2026-10-20T12:00:00Z'),
        startedAt: new Date('2026-10-20T12:05:00Z'),
        completedAt: new Date('2026-10-20T13:00:00Z'),
        endedAt: new Date('2026-10-20T13:00:00Z'),
        etaMinutes: 45,
        distanceKm: 30,
        tripAmount: 2000,
        walletCreditAmount: 1400, // Should be 1600 (80%)
        companyShareAmount: 400,
        driverSplitPercent: 80,
        companySplitPercent: 20,
        closedBy: 'DRIVER',
        payoutStatus: 'CREDITED',
        closureNote: null,
        pickupAddress: 'Aluva',
        dropAddress: 'Edapally',
        routeShortLabel: 'Aluva -> Edapally',
        company: 'FastDelivery Co',
        driver: {
          id: 'd-1',
          driverCode: 'DRV-1001',
          fullName: 'Ajay Kumar',
          phone: '+919876543210',
          vehicleType: 'Sedan',
          vehicleNumber: 'KL-07-AB-1234',
          status: DriverStatus.ACTIVE,
        },
        order: null,
        expenses: [],
        concerns: [],
      };

      repository.seedTrips([trip]);

      const report = await service.getBillingIssuesReport({});
      expect(report.summary.splitMismatchesCount).toBe(1);
      expect(report.items[0].issueType).toBe('SPLIT_MISMATCH');
      expect(report.items[0].expectedAmount).toBe(1600);
      expect(report.items[0].actualAmount).toBe(1400);
      expect(report.items[0].varianceAmount).toBe(200);
    });

    it('detects fare overrides and admin closures', async () => {
      const trip: RawTripReportEntity = {
        id: 't-3',
        code: 'TRP-103',
        orderId: 'o-3',
        driverId: 'd-1',
        status: TripStatus.CLOSED,
        outcome: TripOutcome.CLOSED_BY_ADMIN,
        scheduledAt: new Date('2026-10-20T14:00:00Z'),
        startedAt: new Date('2026-10-20T14:05:00Z'),
        completedAt: new Date('2026-10-20T15:00:00Z'),
        endedAt: new Date('2026-10-20T15:00:00Z'),
        etaMinutes: 45,
        distanceKm: 20,
        tripAmount: 1800,
        walletCreditAmount: 1200,
        companyShareAmount: 600,
        driverSplitPercent: 80,
        companySplitPercent: 20,
        closedBy: 'ADMIN',
        payoutStatus: 'DECIDED_BY_ADMIN',
        closureNote: 'Fare overridden by dispatch manager due to road block',
        pickupAddress: 'Vyttila',
        dropAddress: 'MG Road',
        routeShortLabel: 'Vyttila -> MG Road',
        company: 'FastDelivery Co',
        driver: {
          id: 'd-1',
          driverCode: 'DRV-1001',
          fullName: 'Ajay Kumar',
          phone: '+919876543210',
          vehicleType: 'Sedan',
          vehicleNumber: 'KL-07-AB-1234',
          status: DriverStatus.ACTIVE,
        },
        order: null,
        expenses: [],
        concerns: [],
      };

      repository.seedTrips([trip]);

      const report = await service.getBillingIssuesReport({ issueType: 'FARE_OVERRIDE' });
      expect(report.summary.fareOverridesCount).toBe(1);
      expect(report.items[0].issueType).toBe('FARE_OVERRIDE');
    });
  });

  // ============================================================================
  // ADM-041 (US-090): Driver Delay & SLA Breach Report
  // ============================================================================
  describe('ADM-041: Driver Delays & SLA Breach Report', () => {
    it('returns zero SLA breach rate when no trips exist', async () => {
      const report = await service.getDriverDelaysReport({});
      expect(report.summary.totalTripsEvaluated).toBe(0);
      expect(report.summary.totalDelayedTrips).toBe(0);
      expect(report.summary.slaBreachRate).toBe(0);
      expect(report.summary.averageDelayMinutes).toBe(0);
    });

    it('correctly categorizes MODERATE and CRITICAL delays and correlates incidents', async () => {
      const trip1: RawTripReportEntity = {
        id: 't-d1',
        code: 'TRP-D1',
        orderId: null,
        driverId: 'd-1',
        status: TripStatus.CLOSED,
        outcome: TripOutcome.COMPLETED,
        scheduledAt: new Date('2026-10-21T10:00:00Z'),
        startedAt: new Date('2026-10-21T10:15:00Z'),
        completedAt: new Date('2026-10-21T11:20:00Z'), // Duration 65m, total elapsed 80m, ETA 30m -> delay 50m (MODERATE)
        endedAt: new Date('2026-10-21T11:20:00Z'),
        etaMinutes: 30,
        distanceKm: 20,
        tripAmount: 1000,
        walletCreditAmount: 800,
        companyShareAmount: 200,
        driverSplitPercent: 80,
        companySplitPercent: 20,
        closedBy: 'DRIVER',
        payoutStatus: 'CREDITED',
        closureNote: null,
        pickupAddress: 'A',
        dropAddress: 'B',
        routeShortLabel: 'A -> B',
        company: 'Apex',
        driver: {
          id: 'd-1',
          driverCode: 'DRV-1',
          fullName: 'Driver One',
          phone: '+919000000001',
          vehicleType: 'Van',
          vehicleNumber: 'KL-01-A-100',
          status: DriverStatus.ACTIVE,
        },
        order: null,
        expenses: [],
        concerns: [],
      };

      const trip2: RawTripReportEntity = {
        id: 't-d2',
        code: 'TRP-D2',
        orderId: null,
        driverId: 'd-1',
        status: TripStatus.CLOSED,
        outcome: TripOutcome.COMPLETED,
        scheduledAt: new Date('2026-10-21T14:00:00Z'),
        startedAt: null, // Test fallback when startedAt is null
        completedAt: new Date('2026-10-21T16:00:00Z'), // Elapsed 120m, ETA 45m -> delay 75m (CRITICAL)
        endedAt: new Date('2026-10-21T16:00:00Z'),
        etaMinutes: 45,
        distanceKm: 30,
        tripAmount: 1500,
        walletCreditAmount: 1200,
        companyShareAmount: 300,
        driverSplitPercent: 80,
        companySplitPercent: 20,
        closedBy: 'DRIVER',
        payoutStatus: 'CREDITED',
        closureNote: null,
        pickupAddress: 'C',
        dropAddress: 'D',
        routeShortLabel: 'C -> D',
        company: 'Apex',
        driver: {
          id: 'd-1',
          driverCode: 'DRV-1',
          fullName: 'Driver One',
          phone: '+919000000001',
          vehicleType: 'Van',
          vehicleNumber: 'KL-01-A-100',
          status: DriverStatus.ACTIVE,
        },
        order: null,
        expenses: [],
        concerns: [
          {
            id: 'c-1',
            type: 'EMERGENCY',
            reason: 'FLAT_TIRE',
            status: 'APPROVED',
            description: 'Flat tire near bridge',
            createdAt: new Date('2026-10-21T14:30:00Z'),
          },
        ],
      };

      repository.seedTrips([trip1, trip2]);

      const report = await service.getDriverDelaysReport({ minDelayMinutes: 30 });
      expect(report.summary.totalTripsEvaluated).toBe(2);
      expect(report.summary.totalDelayedTrips).toBe(2);
      expect(report.summary.slaBreachRate).toBe(100);
      expect(report.summary.criticalDelaysCount).toBe(1);
      expect(report.summary.incidentsCorrelatedCount).toBe(1);

      // Filter by severity CRITICAL
      const criticalReport = await service.getDriverDelaysReport({ severity: 'CRITICAL' });
      expect(criticalReport.items).toHaveLength(1);
      expect(criticalReport.items[0].severity).toBe('CRITICAL');
      expect(criticalReport.items[0].interruptionOccurred).toBe(true);
      expect(criticalReport.items[0].incidentReason).toBe('FLAT_TIRE');
    });
  });

  // ============================================================================
  // ADM-042 (US-091): Client Performance & Volume Report
  // ============================================================================
  describe('ADM-042: Client Performance & Volume Report', () => {
    it('returns platform revenue and completion rate aggregated across companies', async () => {
      const company1: RawCompanyReportEntity = {
        id: 'comp-1',
        companyName: 'Alpha Logistics',
        contactPerson: 'Anand R',
        contactEmail: 'anand@alpha.com',
        contactPhone: '+919876543201',
        isActive: true,
        orders: [
          {
            id: 'ord-1',
            code: 'ORD-A1',
            status: OrderStatus.ACCEPTED,
            source: OrderSource.B2B_PORTAL,
            companyId: 'comp-1',
            scheduledAt: new Date('2026-10-21T10:00:00Z'),
            createdAt: new Date('2026-10-21T09:00:00Z'),
            company: {
              id: 'comp-1',
              companyName: 'Alpha Logistics',
              contactPerson: 'Anand R',
              contactEmail: 'anand@alpha.com',
            },
            trip: {
              id: 't-a1',
              code: 'TRP-A1',
              status: TripStatus.CLOSED,
              outcome: TripOutcome.COMPLETED,
              tripAmount: 2500,
              completedAt: new Date('2026-10-21T11:00:00Z'),
            },
          },
          {
            id: 'ord-2',
            code: 'ORD-A2',
            status: OrderStatus.CANCELLED,
            source: OrderSource.B2B_PORTAL,
            companyId: 'comp-1',
            scheduledAt: new Date('2026-10-21T12:00:00Z'),
            createdAt: new Date('2026-10-21T11:00:00Z'),
            company: null,
            trip: null,
          },
        ],
      };

      repository.seedCompanies([company1]);

      const report = await service.getClientPerformanceReport({});
      expect(report.summary.totalClientsCount).toBe(1);
      expect(report.summary.totalOrdersAllClients).toBe(2);
      expect(report.summary.totalCompletedAllClients).toBe(1);
      expect(report.summary.totalCancelledAllClients).toBe(1);
      expect(report.summary.overallPlatformCompletionRate).toBe(50);
      expect(report.summary.totalPlatformRevenue).toBe(2500);

      const client = report.items[0];
      expect(client.companyName).toBe('Alpha Logistics');
      expect(client.completionRate).toBe(50);
      expect(client.cancellationRate).toBe(50);
      expect(client.averageOrderValue).toBe(2500);
    });

    it('correctly filters by minOrders', async () => {
      const company1: RawCompanyReportEntity = {
        id: 'comp-1',
        companyName: 'Alpha Logistics',
        contactPerson: 'Anand R',
        contactEmail: 'anand@alpha.com',
        contactPhone: '+919876543201',
        isActive: true,
        orders: [],
      };
      repository.seedCompanies([company1]);

      const report = await service.getClientPerformanceReport({ minOrders: 5 });
      expect(report.items).toHaveLength(0);
    });
  });

  // ============================================================================
  // ADM-043 (US-092): Driver Payout & Earnings Report
  // ============================================================================
  describe('ADM-043: Driver Payout & Earnings Report', () => {
    it('aggregates driver trip earnings and approved expenses into net payable', async () => {
      const driver: RawDriverReportEntity = {
        id: 'drv-1',
        driverCode: 'DRV-100',
        fullName: 'Prasad Nair',
        phone: '+919988776655',
        status: DriverStatus.ACTIVE,
        vehicleType: 'Sedan',
        vehicleNumber: 'KL-07-C-5566',
        createdAt: new Date('2026-01-01'),
        trips: [
          {
            id: 't-1',
            code: 'TRP-1',
            orderId: null,
            driverId: 'drv-1',
            status: TripStatus.CLOSED,
            outcome: TripOutcome.COMPLETED,
            scheduledAt: new Date('2026-10-21T09:00:00Z'),
            startedAt: new Date('2026-10-21T09:10:00Z'),
            completedAt: new Date('2026-10-21T10:00:00Z'),
            endedAt: new Date('2026-10-21T10:00:00Z'),
            etaMinutes: 40,
            distanceKm: 22,
            tripAmount: 1200,
            walletCreditAmount: 960,
            companyShareAmount: 240,
            driverSplitPercent: 80,
            companySplitPercent: 20,
            closedBy: 'DRIVER',
            payoutStatus: 'CREDITED',
            closureNote: null,
            pickupAddress: 'P1',
            dropAddress: 'D1',
            routeShortLabel: 'P1 -> D1',
            company: 'HireD Direct',
            driver: {
              id: 'drv-1',
              driverCode: 'DRV-100',
              fullName: 'Prasad Nair',
              phone: '+919988776655',
              vehicleType: 'Sedan',
              vehicleNumber: 'KL-07-C-5566',
              status: DriverStatus.ACTIVE,
            },
            order: null,
            expenses: [],
            concerns: [],
          },
          {
            id: 't-2',
            code: 'TRP-2',
            orderId: null,
            driverId: 'drv-1',
            status: TripStatus.CLOSED,
            outcome: TripOutcome.COMPLETED,
            scheduledAt: new Date('2026-10-21T11:00:00Z'),
            startedAt: new Date('2026-10-21T11:10:00Z'),
            completedAt: new Date('2026-10-21T12:00:00Z'),
            endedAt: new Date('2026-10-21T12:00:00Z'),
            etaMinutes: 40,
            distanceKm: 18,
            tripAmount: 1000,
            walletCreditAmount: 800,
            companyShareAmount: 200,
            driverSplitPercent: 80,
            companySplitPercent: 20,
            closedBy: 'DRIVER',
            payoutStatus: 'NONE', // Pending payout
            closureNote: null,
            pickupAddress: 'P2',
            dropAddress: 'D2',
            routeShortLabel: 'P2 -> D2',
            company: 'HireD Direct',
            driver: {
              id: 'drv-1',
              driverCode: 'DRV-100',
              fullName: 'Prasad Nair',
              phone: '+919988776655',
              vehicleType: 'Sedan',
              vehicleNumber: 'KL-07-C-5566',
              status: DriverStatus.ACTIVE,
            },
            order: null,
            expenses: [],
            concerns: [],
          },
        ],
        tripExpenses: [
          {
            id: 'exp-1',
            amount: 250,
            type: 'TOLL',
            createdAt: new Date('2026-10-21T10:00:00Z'),
          },
        ],
      };

      repository.seedDrivers([driver]);

      const report = await service.getDriverPayoutsReport({});
      expect(report.summary.totalDriversActive).toBe(1);
      expect(report.summary.totalTripsCompleted).toBe(2);
      expect(report.summary.totalGrossEarnings).toBe(1760); // 960 + 800
      expect(report.summary.totalExpensesApproved).toBe(250);
      expect(report.summary.totalNetPayable).toBe(2010); // 1760 + 250
      expect(report.summary.totalPaidOut).toBe(960);
      expect(report.summary.totalPendingSettlement).toBe(1050); // 2010 - 960

      const item = report.items[0];
      expect(item.driverName).toBe('Prasad Nair');
      expect(item.pendingBalance).toBe(1050);
    });

    it('correctly filters by payoutStatus PENDING and CREDITED', async () => {
      const driver: RawDriverReportEntity = {
        id: 'drv-2',
        driverCode: 'DRV-101',
        fullName: 'Suresh Babu',
        phone: '+919988776600',
        status: DriverStatus.ACTIVE,
        vehicleType: 'Sedan',
        vehicleNumber: 'KL-07-C-1122',
        createdAt: new Date('2026-01-01'),
        trips: [
          {
            id: 't-3',
            code: 'TRP-3',
            orderId: null,
            driverId: 'drv-2',
            status: TripStatus.CLOSED,
            outcome: TripOutcome.COMPLETED,
            scheduledAt: new Date('2026-10-21T09:00:00Z'),
            startedAt: new Date('2026-10-21T09:10:00Z'),
            completedAt: new Date('2026-10-21T10:00:00Z'),
            endedAt: new Date('2026-10-21T10:00:00Z'),
            etaMinutes: 40,
            distanceKm: 20,
            tripAmount: 1000,
            walletCreditAmount: 800,
            companyShareAmount: 200,
            driverSplitPercent: 80,
            companySplitPercent: 20,
            closedBy: 'DRIVER',
            payoutStatus: 'CREDITED',
            closureNote: null,
            pickupAddress: 'P',
            dropAddress: 'D',
            routeShortLabel: 'P -> D',
            company: 'HireD Direct',
            driver: {
              id: 'drv-2',
              driverCode: 'DRV-101',
              fullName: 'Suresh Babu',
              phone: '+919988776600',
              vehicleType: 'Sedan',
              vehicleNumber: 'KL-07-C-1122',
              status: DriverStatus.ACTIVE,
            },
            order: null,
            expenses: [],
            concerns: [],
          },
        ],
        tripExpenses: [],
      };

      repository.seedDrivers([driver]);

      const creditedReport = await service.getDriverPayoutsReport({ payoutStatus: 'CREDITED' });
      expect(creditedReport.items).toHaveLength(1);

      const pendingReport = await service.getDriverPayoutsReport({ payoutStatus: 'PENDING' });
      expect(pendingReport.items).toHaveLength(0);
    });
  });

  // ============================================================================
  // ADM-044 (US-093): Central Operational Trip Dashboard
  // ============================================================================
  describe('ADM-044: Central Operational Trip Dashboard', () => {
    it('returns 24-hour volume activity and fleet utilization rate', async () => {
      const trip1: RawTripReportEntity = {
        id: 't-s1',
        code: 'TRP-S1',
        orderId: null,
        driverId: 'd-1',
        status: TripStatus.ONGOING,
        outcome: null,
        scheduledAt: new Date('2026-10-22T08:30:00Z'),
        startedAt: new Date('2026-10-22T08:35:00Z'),
        completedAt: null,
        endedAt: null,
        etaMinutes: 30,
        distanceKm: 15,
        tripAmount: 800,
        walletCreditAmount: 640,
        companyShareAmount: 160,
        driverSplitPercent: 80,
        companySplitPercent: 20,
        closedBy: null,
        payoutStatus: null,
        closureNote: null,
        pickupAddress: 'A',
        dropAddress: 'B',
        routeShortLabel: 'A -> B',
        company: 'Apex',
        driver: {
          id: 'd-1',
          driverCode: 'DRV-1',
          fullName: 'Driver One',
          phone: '+919000000001',
          vehicleType: 'Van',
          vehicleNumber: 'KL-01-A-100',
          status: DriverStatus.ACTIVE,
        },
        order: null,
        expenses: [],
        concerns: [],
      };

      const trip2: RawTripReportEntity = {
        id: 't-s2',
        code: 'TRP-S2',
        orderId: null,
        driverId: 'd-2',
        status: TripStatus.CLOSED,
        outcome: TripOutcome.COMPLETED,
        scheduledAt: new Date('2026-10-22T09:00:00Z'),
        startedAt: new Date('2026-10-22T09:05:00Z'),
        completedAt: new Date('2026-10-22T09:45:00Z'), // Duration 40 min
        endedAt: new Date('2026-10-22T09:45:00Z'),
        etaMinutes: 35,
        distanceKm: 15,
        tripAmount: 800,
        walletCreditAmount: 640,
        companyShareAmount: 160,
        driverSplitPercent: 80,
        companySplitPercent: 20,
        closedBy: 'DRIVER',
        payoutStatus: 'CREDITED',
        closureNote: null,
        pickupAddress: 'C',
        dropAddress: 'D',
        routeShortLabel: 'C -> D',
        company: 'Apex',
        driver: {
          id: 'd-2',
          driverCode: 'DRV-2',
          fullName: 'Driver Two',
          phone: '+919000000002',
          vehicleType: 'Van',
          vehicleNumber: 'KL-01-A-101',
          status: DriverStatus.ACTIVE,
        },
        order: null,
        expenses: [],
        concerns: [],
      };

      repository.seedTrips([trip1, trip2]);
      repository.setActiveDriversCount(2);

      const dashboard = await service.getTripsSummaryReport({ date: '2026-10-22' });
      expect(dashboard.date).toBe('2026-10-22');
      expect(dashboard.overview.todayOrders).toBe(2);
      expect(dashboard.overview.inTransitCount).toBe(1);
      expect(dashboard.overview.completedToday).toBe(1);
      expect(dashboard.overview.avgDurationMinutes).toBe(40);
      expect(dashboard.overview.activeDriversOnline).toBe(2);

      expect(dashboard.hourlyActivity).toHaveLength(24);
      const hour08 = dashboard.hourlyActivity.find((h) => h.hour === '08:00');
      expect(hour08?.ordersCount).toBe(1);
      expect(hour08?.inTransitCount).toBe(1);

      const hour09 = dashboard.hourlyActivity.find((h) => h.hour === '09:00');
      expect(hour09?.ordersCount).toBe(1);
      expect(hour09?.completedCount).toBe(1);

      expect(dashboard.statusDistribution).toHaveLength(6);
    });
  });

  // ============================================================================
  // ADM-045 (US-094): Orders by Status & Intake Source
  // ============================================================================
  describe('ADM-045: Orders Summary & Intake Source Report', () => {
    it('breaks down volume across B2B Portal and Phone/WhatsApp channels', async () => {
      const order1: RawOrderReportEntity = {
        id: 'ord-b1',
        code: 'ORD-B1',
        status: OrderStatus.ACCEPTED,
        source: OrderSource.B2B_PORTAL,
        companyId: 'comp-1',
        scheduledAt: new Date('2026-10-22T10:00:00Z'),
        createdAt: new Date('2026-10-22T09:00:00Z'),
        company: null,
        trip: {
          id: 't-1',
          code: 'TRP-1',
          status: TripStatus.CLOSED,
          outcome: TripOutcome.COMPLETED,
          tripAmount: 1500,
          completedAt: new Date('2026-10-22T11:00:00Z'),
        },
      };

      const order2: RawOrderReportEntity = {
        id: 'ord-b2',
        code: 'ORD-B2',
        status: OrderStatus.RECEIVED,
        source: OrderSource.PHONE_WHATSAPP,
        companyId: 'comp-1',
        scheduledAt: new Date('2026-10-22T12:00:00Z'),
        createdAt: new Date('2026-10-22T11:00:00Z'),
        company: null,
        trip: null,
      };

      repository.seedOrders([order1, order2]);

      const report = await service.getOrdersSummaryReport({});
      expect(report.totalOrders).toBe(2);
      expect(report.channels).toHaveLength(2);

      const portalChannel = report.channels.find((c) => c.channel === OrderSource.B2B_PORTAL);
      expect(portalChannel?.totalOrders).toBe(1);
      expect(portalChannel?.percentage).toBe(50);
      expect(portalChannel?.completedOrders).toBe(1);
      expect(portalChannel?.conversionRate).toBe(100);

      const phoneChannel = report.channels.find((c) => c.channel === OrderSource.PHONE_WHATSAPP);
      expect(phoneChannel?.totalOrders).toBe(1);
      expect(phoneChannel?.percentage).toBe(50);
      expect(phoneChannel?.completedOrders).toBe(0);
      expect(phoneChannel?.conversionRate).toBe(0);

      expect(report.statusBreakdown).toHaveLength(7);
    });
  });

  // ============================================================================
  // ADM-046 (US-095): Driver Work Activity & Shift Report
  // ============================================================================
  describe('ADM-046: Driver Staff Work & Shift Report', () => {
    it('calculates duty hours, success rate, on-time rate, and averages per driver', async () => {
      const driver: RawDriverReportEntity = {
        id: 'drv-w1',
        driverCode: 'DRV-W1',
        fullName: 'Binoy Thomas',
        phone: '+919876543299',
        status: DriverStatus.ACTIVE,
        vehicleType: 'CAR',
        vehicleNumber: 'KL-07-DD-9988',
        createdAt: new Date('2026-01-01'),
        trips: [
          {
            id: 't-w1',
            code: 'TRP-W1',
            orderId: null,
            driverId: 'drv-w1',
            status: TripStatus.CLOSED,
            outcome: TripOutcome.COMPLETED,
            scheduledAt: new Date('2026-10-22T08:00:00Z'),
            startedAt: new Date('2026-10-22T08:00:00Z'),
            completedAt: new Date('2026-10-22T10:00:00Z'), // 2 hours
            endedAt: new Date('2026-10-22T10:00:00Z'),
            etaMinutes: 120,
            distanceKm: 60,
            tripAmount: 2000,
            walletCreditAmount: 1600,
            companyShareAmount: 400,
            driverSplitPercent: 80,
            companySplitPercent: 20,
            closedBy: 'DRIVER',
            payoutStatus: 'CREDITED',
            closureNote: null,
            pickupAddress: 'P',
            dropAddress: 'D',
            routeShortLabel: 'P -> D',
            company: 'Apex',
            driver: {
              id: 'drv-w1',
              driverCode: 'DRV-W1',
              fullName: 'Binoy Thomas',
              phone: '+919876543299',
              vehicleType: 'CAR',
              vehicleNumber: 'KL-07-DD-9988',
              status: DriverStatus.ACTIVE,
            },
            order: null,
            expenses: [],
            concerns: [],
          },
          {
            id: 't-w2',
            code: 'TRP-W2',
            orderId: null,
            driverId: 'drv-w1',
            status: TripStatus.CLOSED,
            outcome: TripOutcome.COMPLETED,
            scheduledAt: new Date('2026-10-22T11:00:00Z'),
            startedAt: new Date('2026-10-22T11:00:00Z'),
            completedAt: new Date('2026-10-22T12:30:00Z'), // 1.5 hours
            endedAt: new Date('2026-10-22T12:30:00Z'),
            etaMinutes: 90,
            distanceKm: 40,
            tripAmount: 1500,
            walletCreditAmount: 1200,
            companyShareAmount: 300,
            driverSplitPercent: 80,
            companySplitPercent: 20,
            closedBy: 'DRIVER',
            payoutStatus: 'CREDITED',
            closureNote: null,
            pickupAddress: 'P',
            dropAddress: 'D',
            routeShortLabel: 'P -> D',
            company: 'Apex',
            driver: {
              id: 'drv-w1',
              driverCode: 'DRV-W1',
              fullName: 'Binoy Thomas',
              phone: '+919876543299',
              vehicleType: 'CAR',
              vehicleNumber: 'KL-07-DD-9988',
              status: DriverStatus.ACTIVE,
            },
            order: null,
            expenses: [],
            concerns: [],
          },
        ],
        tripExpenses: [],
      };

      repository.seedDrivers([driver]);

      const report = await service.getDriverWorkActivityReport({});
      expect(report.summary.totalDriversCount).toBe(1);
      expect(report.summary.totalDutyHoursLogged).toBe(3.5); // 2 + 1.5
      expect(report.summary.totalKmDriven).toBe(100); // 60 + 40
      expect(report.summary.totalTripsExecuted).toBe(2);
      expect(report.summary.averageTripsPerDriver).toBe(2);
      expect(report.summary.averageDutyHoursPerDriver).toBe(3.5);
      expect(report.summary.averageSuccessRate).toBe(100);

      const item = report.items[0];
      expect(item.driverName).toBe('Binoy Thomas');
      expect(item.totalDutyHours).toBe(3.5);
      expect(item.totalKmDriven).toBe(100);
      expect(item.successRate).toBe(100);
      expect(item.onTimeRate).toBe(100);
      expect(item.averageTripDurationMinutes).toBe(105); // (3.5 * 60) / 2
    });

    it('correctly filters by minTrips and vehicleType', async () => {
      const driver1: RawDriverReportEntity = {
        id: 'drv-w2',
        driverCode: 'DRV-W2',
        fullName: 'Jose Kurian',
        phone: '+919876543288',
        status: DriverStatus.ACTIVE,
        vehicleType: 'Sedan',
        vehicleNumber: 'KL-07-EE-1122',
        createdAt: new Date('2026-01-01'),
        trips: [],
        tripExpenses: [],
      };

      repository.seedDrivers([driver1]);

      const reportMin = await service.getDriverWorkActivityReport({ minTrips: 1 });
      expect(reportMin.items).toHaveLength(0);

      const reportVehicle = await service.getDriverWorkActivityReport({ vehicleType: 'Sedan' });
      expect(reportVehicle.items).toHaveLength(1);
    });
  });

  // ============================================================================
  // Revenue & Margin Summary Report
  // ============================================================================
  describe('Revenue & Margin Summary Report', () => {
    it('aggregates gross B2B/B2C revenue, driver payouts, approved expenses, net margin, and top clients', async () => {
      const b2bTrip: RawTripReportEntity = {
        id: 't-rev-1',
        code: 'TRP-REV-1',
        status: TripStatus.CLOSED,
        outcome: TripOutcome.COMPLETED,
        tripAmount: 5000,
        actualTripAmount: 5000,
        walletCreditAmount: 3500,
        payoutStatus: 'CREDITED',
        scheduledAt: new Date('2026-10-21T10:00:00Z'),
        completedAt: new Date('2026-10-21T12:00:00Z'),
        createdAt: new Date('2026-10-21T09:00:00Z'),
        driver: {
          id: 'drv-rev-1',
          driverCode: 'DRV-R1',
          fullName: 'Ramesh Nair',
          phone: '+919876543211',
          vehicleType: 'Sedan',
          vehicleNumber: 'KL-07-AA-1001',
          status: DriverStatus.ACTIVE,
        },
        order: {
          id: 'ord-rev-1',
          code: 'ORD-REV-1',
          status: OrderStatus.ACCEPTED,
          source: OrderSource.B2B_PORTAL,
          companyId: 'comp-rev-1',
          scheduledAt: new Date('2026-10-21T10:00:00Z'),
          createdAt: new Date('2026-10-21T09:00:00Z'),
          company: {
            id: 'comp-rev-1',
            companyName: 'FastTrack Logistics',
            contactPerson: 'Suresh',
            contactEmail: 'ops@fasttrack.com',
          },
          trip: null,
        },
        expenses: [
          {
            id: 'exp-rev-1',
            type: 'TOLL',
            amount: 200,
            status: 'APPROVED',
            description: 'NH Toll',
            createdAt: new Date('2026-10-21T11:00:00Z'),
          },
        ],
        concerns: [],
      };

      const b2cTrip: RawTripReportEntity = {
        id: 't-rev-2',
        code: 'TRP-REV-2',
        status: TripStatus.CLOSED,
        outcome: TripOutcome.COMPLETED,
        tripAmount: 2000,
        actualTripAmount: 2000,
        walletCreditAmount: 1400,
        payoutStatus: 'PENDING',
        scheduledAt: new Date('2026-10-21T14:00:00Z'),
        completedAt: new Date('2026-10-21T15:30:00Z'),
        createdAt: new Date('2026-10-21T13:30:00Z'),
        driver: null,
        order: {
          id: 'ord-rev-2',
          code: 'ORD-REV-2',
          status: OrderStatus.ACCEPTED,
          source: OrderSource.PHONE_WHATSAPP,
          companyId: null,
          scheduledAt: new Date('2026-10-21T14:00:00Z'),
          createdAt: new Date('2026-10-21T13:30:00Z'),
          company: null,
          trip: null,
        },
        expenses: [],
        concerns: [],
      };

      repository.seedTrips([b2bTrip, b2cTrip]);

      const report = await service.getRevenueSummaryReport({});
      expect(report.summary.grossRevenue).toBe(7000);
      expect(report.summary.b2bRevenue).toBe(5000);
      expect(report.summary.b2cRevenue).toBe(2000);
      expect(report.summary.driverPayouts).toBe(4900);
      expect(report.summary.approvedExpenses).toBe(200);
      expect(report.summary.netMargin).toBe(1900);
      expect(report.summary.billedTripsCount).toBe(2);
      expect(report.summary.disbursedPayouts).toBe(3500);
      expect(report.summary.pendingPayouts).toBe(1400);
      expect(report.topClients).toHaveLength(1);
      expect(report.topClients[0].companyName).toBe('FastTrack Logistics');
    });
  });

  // ============================================================================
  // Phase 2 PRD Gap Closures: FR-502, FR-506, FR-607, FR-703, FR-1106
  // ============================================================================
  describe('Phase 2 PRD Financial & Audit Extensions', () => {
    it('returns fixedSalary for salaried drivers and trip-level odometer/chart breakdown (FR-506 / FR-703)', async () => {
      const salariedDriver: RawDriverReportEntity = {
        id: 'drv-sal-1',
        driverCode: 'DRV-S1',
        fullName: 'Kiran Menon',
        phone: '+919876543255',
        status: DriverStatus.ACTIVE,
        driverType: 'SALARIED',
        monthlySalary: 22000,
        vehicleType: 'Sedan',
        vehicleNumber: null,
        createdAt: new Date('2026-01-01'),
        tripExpenses: [],
        trips: [
          {
            id: 't-sal-1',
            code: 'TRP-SAL-1',
            orderId: null,
            driverId: 'drv-sal-1',
            status: TripStatus.CLOSED,
            outcome: TripOutcome.COMPLETED,
            scheduledAt: new Date('2026-10-21T10:00:00Z'),
            startedAt: new Date('2026-10-21T10:05:00Z'),
            completedAt: new Date('2026-10-21T11:30:00Z'),
            endedAt: new Date('2026-10-21T11:30:00Z'),
            etaMinutes: 60,
            distanceKm: 30,
            tripAmount: 2000,
            walletCreditAmount: 300,
            companyShareAmount: 1700,
            driverSplitPercent: 25,
            companySplitPercent: 75,
            closedBy: 'DRIVER',
            payoutStatus: 'CREDITED',
            payoutHoldStatus: 'NONE',
            payoutSnapshot: { chartVersion: 'v2-Salaried', timeBand: 'DAY', percentage: 25 },
            odometerDistanceKm: 31.5,
            gpsDistanceKm: 30.0,
            discrepancyPercent: 5,
            isDiscrepancyHeld: false,
            closureNote: null,
            pickupAddress: 'Kochi',
            dropAddress: 'Aluva',
            routeShortLabel: 'Kochi-Aluva',
            company: 'Direct',
            driver: {
              id: 'drv-sal-1',
              driverCode: 'DRV-S1',
              fullName: 'Kiran Menon',
              phone: '+919876543255',
              vehicleType: 'Sedan',
              vehicleNumber: null,
              status: DriverStatus.ACTIVE,
            },
            order: null,
            expenses: [],
            concerns: [],
          },
        ],
      };

      repository.seedDrivers([salariedDriver]);

      const payouts = await service.getDriverPayoutsReport({});
      expect(payouts.summary.totalFixedSalaries).toBe(22000);
      expect(payouts.items[0].fixedSalary).toBe(22000);

      const trips = await service.getDriverPayoutTrips({ driverId: 'drv-sal-1' });
      expect(trips).toHaveLength(1);
      expect(trips[0].chartVersion).toBe('v2-Salaried');
      expect(trips[0].timeBand).toBe('DAY');
      expect(trips[0].appliedSharePercent).toBe(25);
      expect(trips[0].odometerDistanceKm).toBe(31.5);
      expect(trips[0].gpsDistanceKm).toBe(30);
    });

    it('flags DISTANCE_DISCREPANCY and MANUAL_EVIDENCE_HOLD in Billing Audit (FR-607 / FR-1106)', async () => {
      const distTrip: RawTripReportEntity = {
        id: 't-dist-1',
        code: 'TRP-DIST-1',
        orderId: null,
        driverId: 'drv-1',
        status: TripStatus.CLOSED,
        outcome: TripOutcome.COMPLETED,
        scheduledAt: new Date('2026-10-21T10:00:00Z'),
        startedAt: null,
        completedAt: new Date('2026-10-21T12:00:00Z'),
        endedAt: null,
        etaMinutes: 60,
        distanceKm: 50,
        tripAmount: 3000,
        walletCreditAmount: 2100,
        companyShareAmount: 900,
        driverSplitPercent: 70,
        companySplitPercent: 30,
        closedBy: null,
        payoutStatus: 'PENDING',
        odometerDistanceKm: 70,
        gpsDistanceKm: 50,
        discrepancyPercent: 40,
        isDiscrepancyHeld: true,
        closureNote: null,
        pickupAddress: 'A',
        dropAddress: 'B',
        routeShortLabel: null,
        company: 'Alpha',
        driver: {
          id: 'drv-1',
          driverCode: 'DRV-1',
          fullName: 'Driver One',
          phone: '+919876543200',
          vehicleType: 'Sedan',
          vehicleNumber: null,
          status: DriverStatus.ACTIVE,
        },
        order: null,
        expenses: [],
        concerns: [],
      };

      const manualTrip: RawTripReportEntity = {
        ...distTrip,
        id: 't-man-1',
        code: 'TRP-MAN-1',
        odometerDistanceKm: 50,
        gpsDistanceKm: 50,
        discrepancyPercent: 0,
        isDiscrepancyHeld: false,
        isBackdated: true,
        manualEvidence: true,
      };

      repository.seedTrips([distTrip, manualTrip]);

      const report = await service.getBillingIssuesReport({});
      expect(report.summary.distanceDiscrepanciesCount).toBe(1);
      expect(report.summary.manualEvidenceHoldsCount).toBe(1);
    });
  });
});
