import { Prisma, TripPayoutStatus } from '@prisma/client';
import { describe, expect, it, vi } from 'vitest';
import { TripOdometerService } from '@/modules/trip-odometer/services/trip-odometer.service.js';
import { TripOdometerRepository } from '@/modules/trip-odometer/repositories/trip-odometer.repository.js';
import { StatementBillingCalculator } from '@/modules/admin-statements/services/statement-billing-calculator.js';
import { presentMonthlyPayout } from '@/modules/admin-drivers/payouts/monthly-payout.service.js';
import { PriceChartsService } from '@/modules/admin-price-charts/services/price-charts.service.js';
import { liveTripsQuerySchema } from '@/modules/admin-telemetry/validations/admin-telemetry.validation.js';
import { listTriageOrdersQuerySchema } from '@/modules/admin-orders/validations/admin-orders.validation.js';
import { BadRequestError } from '@/shared/errors/app.error.js';

describe('Phase 2 Workstreams 3, 4, 5, 6', () => {
  describe('Workstream 3: Odometer Hold, Adjustment Audit & Chart Billing', () => {
    it('holds trip for review when GPS distance is missing or GPS signal is poor', async () => {
      const repo: any = {
        findTripById: vi.fn().mockResolvedValue({
          id: 'trip-1',
          driverId: 'drv-1',
          status: 'ONGOING',
          gpsSignalPoor: true,
        }),
        findVerificationByTripId: vi.fn().mockResolvedValue({
          id: 'odo-1',
          tripId: 'trip-1',
          startOdometerReading: new Prisma.Decimal(1000),
        }),
        updateEndOdometer: vi.fn().mockResolvedValue({
          id: 'odo-1',
          tripId: 'trip-1',
          startOdometerReading: new Prisma.Decimal(1000),
          endOdometerReading: new Prisma.Decimal(1080),
          odometerDistanceKm: new Prisma.Decimal(80),
          gpsDistanceKm: null,
          discrepancyPercent: null,
          isDiscrepancyHeld: true,
          createdAt: new Date(),
          updatedAt: new Date(),
        }),
        updateTripCommercialPayoutStatus: vi.fn().mockResolvedValue(undefined),
      };

      const service = new TripOdometerService(repo);
      const res = await service.recordEndOdometer('drv-1', 'trip-1', {
        readingKm: 1080,
        photoKey: 'photos/end.jpg',
      });

      expect(res.isDiscrepancyHeld).toBe(true);
      expect(repo.updateEndOdometer).toHaveBeenCalledWith(
        'trip-1',
        expect.objectContaining({ isDiscrepancyHeld: true }),
      );
      expect(repo.updateTripCommercialPayoutStatus).toHaveBeenCalledWith(
        'trip-1',
        TripPayoutStatus.HELD_FOR_REVIEW,
      );
    });

    it('preserves original odometer distance in editAuditLog and recalculates payout snapshot on ADJUST', async () => {
      const tx: any = {
        $queryRaw: vi.fn(),
        tripOdometerVerification: {
          update: vi.fn().mockResolvedValue({
            id: 'odo-1',
            tripId: 'trip-1',
            odometerDistanceKm: new Prisma.Decimal(40),
            isDiscrepancyHeld: false,
          }),
        },
        trip: {
          findUnique: vi.fn().mockResolvedValue({
            id: 'trip-1',
            driverId: 'drv-1',
            editAuditLog: [],
            driver: { driverType: 'COMMISSION', salaryPayoutPercent: new Prisma.Decimal(25) },
            odometerVerification: { isDiscrepancyHeld: true },
            execution: { startedAt: new Date('2026-11-24T05:00:00.000Z'), completedAt: null },
            payoutSnapshot: { id: 'snap-1' },
            commercial: { tripId: 'trip-1' },
          }),
          update: vi.fn().mockResolvedValue({}),
        },
        driverPayoutChart: {
          findFirst: vi.fn().mockResolvedValue({
            id: 'chart-1',
            bands: [
              {
                minDistanceKm: new Prisma.Decimal(0),
                maxDistanceKm: new Prisma.Decimal(50),
                standardRate: new Prisma.Decimal(450),
                afterEightRate: new Prisma.Decimal(550),
              },
            ],
          }),
        },
        tripPayoutSnapshot: {
          upsert: vi.fn().mockResolvedValue({}),
          updateMany: vi.fn().mockResolvedValue({ count: 1 }),
        },
        tripCommercial: {
          findUnique: vi.fn().mockResolvedValue({ walletCreditAmount: new Prisma.Decimal(450) }),
          updateMany: vi.fn().mockResolvedValue({ count: 1 }),
        },
        financialTransaction: {
          createMany: vi.fn().mockResolvedValue({ count: 1 }),
          findUnique: vi.fn().mockImplementation(async () =>
            tx.financialTransaction.createMany.mock.calls[0][0].data[0]),
        },
      };
      const prisma: any = {
        $transaction: vi.fn().mockImplementation(async (cb: any) => cb(tx)),
      };

      const repo = new TripOdometerRepository(prisma);
      await repo.resolveDiscrepancy('trip-1', {
        resolvedById: 'admin-1',
        resolutionNote: 'Adjusted to verified GPS distance',
        resolvedAt: new Date('2026-11-24T10:00:00.000Z'),
        adjustedDistanceKm: 40,
        originalDistanceKm: 95,
      });

      expect(tx.trip.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'trip-1' },
          data: {
            editAuditLog: [
              expect.objectContaining({
                type: 'ODOMETER_ADJUSTMENT',
                originalDistanceKm: 95,
                adjustedDistanceKm: 40,
                editorAdminId: 'admin-1',
              }),
            ],
          },
        }),
      );
      expect(tx.tripPayoutSnapshot.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tripId: 'trip-1' },
          update: expect.objectContaining({
            distanceKm: new Prisma.Decimal(40),
            calculatedAmount: new Prisma.Decimal(450),
            isHeldForReview: false,
          }),
        }),
      );
      expect(tx.tripCommercial.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tripId: 'trip-1' },
          data: expect.objectContaining({
            walletCreditAmount: new Prisma.Decimal(450),
          }),
        }),
      );
      expect(tx.tripCommercial.updateMany).toHaveBeenCalledWith(expect.objectContaining({
        where: expect.objectContaining({ tripId: 'trip-1', payoutCreditedAt: null }),
        data: expect.objectContaining({ payoutHoldStatus: 'APPROVED', payoutStatus: 'CREDITED' }),
      }));
      expect(tx.financialTransaction.createMany).toHaveBeenCalledWith({
        data: [expect.objectContaining({ category: 'TRIP_EARNING', driverId: 'drv-1', amount: '450.00' })],
        skipDuplicates: true,
      });
    });

    it('calculates client statement tripAmount from reviewed odometerDistanceKm when override is unset', () => {
      const calc = new StatementBillingCalculator();
      const bands = [
        { minDistanceKm: 0, maxDistanceKm: 50, baseFare: 200, ratePerKm: 15 },
        { minDistanceKm: 50, maxDistanceKm: null, baseFare: 300, ratePerKm: 12 },
      ];

      // default EXCESS_KM: 300 + (60 - 50) * 12 = 420.00
      const excessAmount = calc.resolveTripAmount(
        {
          tripAmount: null,
          walletCreditAmount: '300.00',
          companyShareAmount: null,
          driverSplitPercent: '80.00',
          odometerDistanceKm: '60.00',
          clientPriceChartBands: bands,
        },
        '80.00',
      );
      expect(excessAmount).toBe('420.00');

      // TOTAL_KM legacy: 300 + 60 * 12 = 1020.00
      const totalAmount = calc.resolveTripAmount(
        {
          tripAmount: null,
          walletCreditAmount: '300.00',
          companyShareAmount: null,
          driverSplitPercent: '80.00',
          odometerDistanceKm: '60.00',
          clientPricingMode: 'TOTAL_KM',
          clientPriceChartBands: bands,
        },
        '80.00',
      );
      expect(totalAmount).toBe('1020.00');

      // PROGRESSIVE: 300 flat for 0-10 + 10*20 for 10-20 + 5*15 for 20-25 = 575.00
      const progAmount = calc.resolveTripAmount(
        {
          tripAmount: null,
          walletCreditAmount: '300.00',
          companyShareAmount: null,
          driverSplitPercent: '80.00',
          odometerDistanceKm: '25.00',
          clientPricingMode: 'PROGRESSIVE',
          clientPriceChartBands: [
            { minDistanceKm: 0, maxDistanceKm: 10, baseFare: 300, ratePerKm: 0 },
            { minDistanceKm: 10, maxDistanceKm: 20, baseFare: 0, ratePerKm: 20 },
            { minDistanceKm: 20, maxDistanceKm: null, baseFare: 0, ratePerKm: 15 },
          ],
        },
        '80.00',
      );
      expect(progAmount).toBe('575.00');
    });
  });

  describe('Workstream 4: Monthly Payout Enrichment', () => {
    it('includes driverType, salaryAccrual, odometer verification, and payoutSnapshot breakdown', () => {
      const presented = presentMonthlyPayout(
        {
          driver: {
            id: 'drv-1',
            driverType: 'SALARIED',
            monthlySalary: new Prisma.Decimal(18000),
            salaryPayoutPercent: new Prisma.Decimal(25),
            user: { fullName: 'Ravi Kumar' },
          },
          salaryAccrual: {
            id: 'acc-1',
            month: '2026-11',
            amount: new Prisma.Decimal(18000),
            status: 'ACCRUED',
          },
          state: null,
          wallet: new Prisma.Decimal(450),
          trips: [
            {
              id: 'trip-1',
              execution: { completedAt: new Date('2026-11-10T10:00:00Z') },
              commercial: {
                walletCreditAmount: new Prisma.Decimal(150),
                payoutBatchId: null,
                payoutStatus: 'CREDITED',
              },
              expenses: [],
              odometerVerification: {
                startOdometerReading: new Prisma.Decimal(1000),
                endOdometerReading: new Prisma.Decimal(1050),
                startOdometerPhotoKey: 'k1',
                endOdometerPhotoKey: 'k2',
                odometerDistanceKm: new Prisma.Decimal(50),
                gpsDistanceKm: new Prisma.Decimal(49),
                discrepancyPercent: new Prisma.Decimal(2),
                isDiscrepancyHeld: false,
                resolutionNote: null,
              },
              payoutSnapshot: {
                driverType: 'SALARIED',
                baseRate: new Prisma.Decimal(600),
                applicablePercent: new Prisma.Decimal(25),
                isAfterEightPm: false,
                calculatedAmount: new Prisma.Decimal(150),
                outsourcedAmount: null,
                isHeldForReview: false,
              },
            },
          ],
        } as any,
        '2026-11',
      );

      expect(presented.driverType).toBe('SALARIED');
      expect(presented.monthlySalary).toBe('18000.00');
      expect(presented.salaryAccrual).toEqual({
        id: 'acc-1',
        month: '2026-11',
        amount: '18000.00',
        status: 'ACCRUED',
      });
      expect(presented.trips[0].odometerDistanceKm).toBe(50);
      expect(presented.trips[0].payoutSnapshot).toEqual({
        driverType: 'SALARIED',
        baseRate: 600,
        applicablePercent: 25,
        isAfterEightPm: false,
        calculatedAmount: 150,
        outsourcedAmount: null,
        isHeldForReview: false,
      });
    });
  });

  describe('Workstream 5: Outsourced Share & Staff Evidence', () => {
    it('queues approval for OPERATIONS_EXECUTIVE or >1000 ADMIN outsourced share and rejects non-outsourced drivers', async () => {
      const repo: any = {
        findTripWithDriver: vi.fn().mockResolvedValue({
          id: 'trip-1',
          code: 'TRP-1',
          driverId: 'drv-1',
          pickupRegionId: 'region-1',
          editAuditLog: [],
          driver: { id: 'drv-1', driverType: 'OUTSOURCED' },
          odometerVerification: { odometerDistanceKm: new Prisma.Decimal(45) },
          execution: { startedAt: new Date() },
        }),
        saveOutsourcedShareUpdate: vi.fn().mockResolvedValue({ snapshot: { id: 'snap-1' }, approvalRequestId: 'appr-1' }),
        saveStaffTripEvidence: vi.fn().mockResolvedValue({ id: 'odo-1' }),
      };
      const approvals: any = {
        createApprovalRequest: vi.fn().mockResolvedValue({ id: 'appr-1' }),
      };

      const service = new PriceChartsService(repo, approvals);

      const held = await service.updateOutsourcedShare(
        'trip-1',
        { outsourcedAmount: 1200, notes: 'Long highway run' },
        { sub: 'admin-1', role: 'ADMIN', regionIds: ['region-1'] },
      );
      expect(held.isHeldForReview).toBe(true);
      expect(held.approvalRequestId).toBe('appr-1');
      expect(repo.saveOutsourcedShareUpdate).toHaveBeenCalledWith(expect.objectContaining({
        tripId: 'trip-1',
        reviewStage: 'LEAD_HEAD_SIGN_OFF',
        editorAdminId: 'admin-1',
      }));

      // non-outsourced driver rejected
      repo.findTripWithDriver.mockResolvedValueOnce({
        id: 'trip-2',
        pickupRegionId: 'region-1',
        driver: { id: 'drv-2', driverType: 'COMMISSION' },
      });
      await expect(
        service.updateOutsourcedShare('trip-2', { outsourcedAmount: 500 }, { sub: 'admin-1', role: 'ADMIN', regionIds: ['region-1'] }),
      ).rejects.toThrow(BadRequestError);

      // staff evidence entry sets manualEvidence = true
      const evidence = await service.recordStaffEvidence(
        'trip-1',
        { startOdometerReading: 1000, endOdometerReading: 1045, notes: 'Entered via WhatsApp photos' },
        { sub: 'ops-1', role: 'OPERATIONS_EXECUTIVE' },
      );
      expect(evidence.manualEvidence).toBe(true);
      expect(evidence.odometerDistanceKm).toBe(45);
    });
  });

  describe('Workstream 6: Phase 2 Filters Validation', () => {
    it('accepts Phase 2 filters on liveTripsQuerySchema and listTriageOrdersQuerySchema and rejects unknown keys', () => {
      const regionId = '11111111-1111-4111-8111-111111111111';
      const tripQuery = liveTripsQuerySchema.parse({
        entityType: 'B2C',
        category: 'B2C',
        b2cType: 'ROUND_TRIP',
        regionId,
        date: '2026-11-24',
        includeCompleted: 'true',
        isBackdated: 'false',
        hasDiscrepancy: 'true',
      });
      expect(tripQuery.includeCompleted).toBe(true);
      expect(tripQuery.isBackdated).toBe(false);
      expect(tripQuery.hasDiscrepancy).toBe(true);

      const orderQuery = listTriageOrdersQuerySchema.parse({
        entityType: 'B2B',
        category: 'RETURN',
        regionId,
        isBackdated: 'true',
        isDiscrepancyHeld: 'true',
      });
      expect(orderQuery.isBackdated).toBe(true);
      expect(orderQuery.isDiscrepancyHeld).toBe(true);

      // strict rejects unknown keys
      expect(() => liveTripsQuerySchema.parse({ unknownField: 'bad' })).toThrow();
      expect(() => listTriageOrdersQuerySchema.parse({ unknownField: 'bad' })).toThrow();
    });
  });
});
