import { describe, expect, it, vi } from 'vitest';
import { ConflictError, ForbiddenError } from '@/shared/errors/app.error.js';
import {
  editPreStartTripSchema,
  editTripAmountSchema,
} from '@/modules/admin-orders/validations/admin-trips-day3.validation.js';
import { TripPreStartEditService } from '@/modules/admin-orders/services/trip-prestart-edit.service.js';
import {
  TRIP_AMOUNT_BILLED_LOCK_MESSAGE,
  TripAmountEditService,
} from '@/modules/admin-orders/services/trip-amount-edit.service.js';
import { applyPriceMasking } from '@/modules/trip-logs/services/trip-logs.mapper.js';
import { applyTripAmountEdit } from '@/modules/admin-orders/repositories/admin-orders-trip-edit.repository.js';

const REGION_KOCHI = '11111111-1111-4111-8111-111111111111';
const REGION_TVM = '22222222-2222-4222-8222-222222222222';

function makeNotifier() {
  return {
    sendToDriver: vi.fn().mockResolvedValue(true),
    sendToDrivers: vi.fn().mockResolvedValue(undefined),
    sendToCompany: vi.fn().mockResolvedValue(true),
    sendToAdmin: vi.fn().mockResolvedValue(true),
  };
}

describe('Trip Pre-Start Edit & Activity Logging (FR-1101, FR-1107)', () => {
  it('validates contact, region, and reason fields in editPreStartTripSchema', () => {
    expect(
      editPreStartTripSchema.safeParse({
        pickupRegionId: REGION_KOCHI,
        contactName: 'Suresh Menon',
        contactPhone: '+919876543210',
        customerEmail: 'suresh@example.com',
        extraContactPhone: '+919811122233',
        reason: 'Customer updated pickup gate and contact',
      }).success,
    ).toBe(true);

    expect(
      editPreStartTripSchema.safeParse({
        contactName: 'Suresh',
        reason: 'abc',
      }).success,
    ).toBe(false);

    expect(
      editPreStartTripSchema.safeParse({
        contactName: 'Suresh',
        extraUnknown: 123,
      }).success,
    ).toBe(false);
  });

  it('records atomic TRIP_EDITED + DRIVER_REASSIGNED logs with reason and diffs inside tx', async () => {
    const fakeTx = { __tx: true } as any;
    const existing = {
      id: 'trip-1',
      code: 'TRP-100',
      status: 'ASSIGNED',
      entityType: 'B2C' as const,
      driverId: 'drv-1',
      scheduledAt: new Date('2026-12-01T10:00:00.000Z'),
      notes: 'Old note',
      company: 'Meera (Retail)',
      companyId: null,
      pickupRegionId: REGION_KOCHI,
      editAuditLog: [],
      route: {
        vehicleNeeded: 'Sedan',
        pickupAddress: 'Old Pickup',
        pickupLatitude: 9.9,
        pickupLongitude: 76.2,
        dropAddress: 'Old Drop',
        destinationLatitude: 10.0,
        destinationLongitude: 76.3,
      },
      contact: { contactName: 'Meera', contactPhone: '+919000000001' },
      b2cDetail: {
        customerName: 'Meera',
        customerPhone: '+919000000001',
        customerEmail: null,
        extraContactPhone: null,
      },
    };
    const updated = {
      ...existing,
      driverId: 'drv-2',
      pickupRegionId: REGION_TVM,
      contact: { contactName: 'Meera K', contactPhone: '+919000000002' },
    };

    const repo = {
      findPreStartTripById: vi.fn().mockResolvedValue(existing),
      findReviewerAdminUserIds: vi.fn().mockResolvedValue(['admin-2']),
      applyPreStartTripEdit: vi.fn().mockImplementation(async (_id, _dto, _auditLog, onBeforeCommit) => {
        if (onBeforeCommit) {
          await onBeforeCommit(fakeTx, updated);
        }
        return updated;
      }),
    } as any;
    const dispatch = {
      validateCandidateDriver: vi.fn().mockResolvedValue({ driver: { id: 'drv-2' } }),
    } as any;
    const activityLogger = {
      record: vi.fn().mockResolvedValue(undefined),
      recordSafe: vi.fn().mockResolvedValue(undefined),
    };
    const notifier = makeNotifier();

    const service = new TripPreStartEditService(repo, dispatch, notifier as any, activityLogger);
    await service.editPreStartTrip(
      'trip-1',
      {
        driverId: 'drv-2',
        pickupRegionId: REGION_TVM,
        contactName: 'Meera K',
        contactPhone: '+919000000002',
        customerEmail: 'meera@example.com',
        reason: 'Customer shifted pickup zone and contact number',
      },
      'admin-1',
      { id: 'admin-1', role: 'LEAD_HEAD', regionIds: [REGION_KOCHI, REGION_TVM] },
    );

    expect(activityLogger.record).toHaveBeenCalledTimes(2);
    expect(activityLogger.record).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        tripId: 'trip-1',
        eventType: 'TRIP_EDITED',
        actorUserId: 'admin-1',
        actorRole: 'LEAD_HEAD',
        reason: 'Customer shifted pickup zone and contact number',
        tx: fakeTx,
        metadata: expect.objectContaining({
          tripStatus: 'ASSIGNED',
          activeEdit: false,
          changes: expect.objectContaining({
            driverId: { from: 'drv-1', to: 'drv-2' },
            pickupRegionId: { from: REGION_KOCHI, to: REGION_TVM },
            contactName: { from: 'Meera', to: 'Meera K' },
            contactPhone: { from: '+919000000001', to: '+919000000002' },
            customerEmail: { from: null, to: 'meera@example.com' },
          }),
        }),
      }),
    );
    expect(activityLogger.record).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        tripId: 'trip-1',
        eventType: 'DRIVER_REASSIGNED',
        fromDriverId: 'drv-1',
        toDriverId: 'drv-2',
        reason: 'Customer shifted pickup zone and contact number',
        tx: fakeTx,
      }),
    );
    expect(notifier.sendToAdmin).toHaveBeenCalledWith(
      expect.objectContaining({ userId: 'admin-2', type: 'TRIP_PRESTART_EDITED' }),
    );
  });

  it('rejects pre-start edit when staff lacks access to trip region', async () => {
    const repo = {
      findPreStartTripById: vi.fn().mockResolvedValue({
        id: 'trip-1',
        status: 'ASSIGNED',
        pickupRegionId: REGION_TVM,
        editAuditLog: [],
      }),
      applyPreStartTripEdit: vi.fn(),
    } as any;

    const service = new TripPreStartEditService(repo, {} as any, makeNotifier() as any);
    await expect(
      service.editPreStartTrip(
        'trip-1',
        { contactName: 'Updated Name' },
        'ops-1',
        { id: 'ops-1', role: 'OPERATIONS_EXECUTIVE', regionIds: [REGION_KOCHI] },
      ),
    ).rejects.toThrow(ForbiddenError);
    expect(repo.applyPreStartTripEdit).not.toHaveBeenCalled();
  });

  it('logs edits at pickup before start and sends driverMessage notification to Driver App', async () => {
    const fakeTx = { txId: 'tx-active' } as any;
    const existing = {
      id: 'trip-active',
      code: 'TRP-ACT',
      status: 'DRIVER_REACHED_PICKUP',
      driverId: 'drv-1',
      scheduledAt: new Date('2026-11-10T09:00:00Z'),
      notes: null,
      company: 'BlueWave',
      companyId: 'comp-1',
      pickupRegionId: REGION_KOCHI,
      editAuditLog: [],
      route: {
        vehicleNeeded: 'Sedan',
        pickupAddress: 'Old Pickup',
        pickupLatitude: 9.9,
        pickupLongitude: 76.2,
        dropAddress: 'Old Drop',
        destinationLatitude: 10.0,
        destinationLongitude: 76.3,
      },
      contact: { contactName: 'Meera', contactPhone: '+919000000001' },
      b2cDetail: null,
    };

    const repo = {
      findPreStartTripById: vi.fn().mockResolvedValue(existing),
      findReviewerAdminUserIds: vi.fn().mockResolvedValue([]),
      applyPreStartTripEdit: vi.fn(async (_id, _dto, _log, onBeforeCommit) => {
        if (onBeforeCommit) await onBeforeCommit(fakeTx, existing);
        return existing;
      }),
    } as any;
    const activityLogger = {
      record: vi.fn().mockResolvedValue(undefined),
      recordSafe: vi.fn().mockResolvedValue(undefined),
    };
    const notifier = makeNotifier();

    const service = new TripPreStartEditService(repo, {} as any, notifier as any, activityLogger);
    await service.editPreStartTrip(
      'trip-active',
      {
        driverMessage: 'Please call new SPOC at gate 2',
        reason: 'Driver audit note sent during active pickup',
      },
      'admin-1',
      { id: 'admin-1', role: 'ADMIN', regionIds: [REGION_KOCHI] },
    );

    expect(activityLogger.record).toHaveBeenCalledWith(
      expect.objectContaining({
        tripId: 'trip-active',
        eventType: 'TRIP_EDITED',
        reason: 'Driver audit note sent during active pickup',
        metadata: expect.objectContaining({
          activeEdit: false,
          tripStatus: 'DRIVER_REACHED_PICKUP',
          driverMessage: 'Please call new SPOC at gate 2',
        }),
      }),
    );
    expect(notifier.sendToDriver).toHaveBeenCalledWith(
      expect.objectContaining({
        driverId: 'drv-1',
        type: 'TRIP_PRESTART_EDITED',
        body: expect.stringContaining('Please call new SPOC at gate 2'),
      }),
    );
  });
});

describe('Trip Amount Edit (FR-1102, FR-1204) & Log Price Masking', () => {
  it('validates editTripAmountSchema strictly', () => {
    expect(editTripAmountSchema.safeParse({ tripAmount: 1500, reason: 'Toll & route update' }).success).toBe(true);
    expect(editTripAmountSchema.safeParse({ tripAmount: -10, reason: 'Valid reason' }).success).toBe(false);
    expect(editTripAmountSchema.safeParse({ tripAmount: 1500, reason: 'bad' }).success).toBe(false);
    expect(editTripAmountSchema.safeParse({ tripAmount: 1500, reason: 'Valid reason', hack: 1 }).success).toBe(false);
  });

  it('updates trip amount, keeps driver payout untouched, logs transactionally, and notifies admins', async () => {
    const fakeTx = { __tx: true } as any;
    const repo = {
      findTripForAmountEdit: vi.fn().mockResolvedValue({
        id: 'trip-2',
        code: 'TRP-202',
        status: 'CLOSED',
        entityType: 'B2B',
        companyId: 'comp-1',
        pickupRegionId: REGION_KOCHI,
        isBilledInStatement: false,
        isB2cInvoiced: false,
        editAuditLog: [],
        commercial: {
          tripAmount: 1200,
          driverSplitPercent: 70,
          companySplitPercent: 30,
          walletCreditAmount: 350,
          companyShareAmount: 850,
        },
      }),
      findReviewerAdminUserIds: vi.fn().mockResolvedValue(['admin-2']),
      applyTripAmountEdit: vi.fn().mockImplementation(async (params) => {
        if (params.onBeforeCommit) {
          await params.onBeforeCommit(fakeTx);
        }
        return {
          id: params.tripId,
          code: params.code,
          previousAmount: params.previousAmount,
          tripAmount: params.newAmount,
          companyShareAmount: params.newAmount - params.walletCreditAmount,
          walletCreditAmount: params.walletCreditAmount,
          reason: params.reason,
          editedByAdminId: params.editorAdminId,
          editedAt: '2026-11-28T15:00:00.000Z',
        };
      }),
    } as any;
    const activityLogger = {
      record: vi.fn().mockResolvedValue(undefined),
      recordSafe: vi.fn().mockResolvedValue(undefined),
    };
    const notifier = makeNotifier();

    const service = new TripAmountEditService(repo, notifier as any, activityLogger);
    const res = await service.editTripAmount(
      'trip-2',
      { tripAmount: 1500, reason: 'Approved highway toll correction' },
      'acc-1',
      { id: 'acc-1', role: 'ACCOUNTS', regionIds: [REGION_KOCHI] },
    );

    expect(res.previousAmount).toBe(1200);
    expect(res.tripAmount).toBe(1500);
    expect(res.walletCreditAmount).toBe(350);
    expect(res.companyShareAmount).toBe(1150);
    expect(activityLogger.record).toHaveBeenCalledWith(
      expect.objectContaining({
        tripId: 'trip-2',
        eventType: 'TRIP_EDITED',
        actorUserId: 'acc-1',
        actorRole: 'ACCOUNTS',
        reason: 'Approved highway toll correction',
        tx: fakeTx,
        metadata: expect.objectContaining({
          amountEdited: true,
          previousAmount: 1200,
          newAmount: 1500,
          changes: { tripAmount: { from: 1200, to: 1500 } },
        }),
      }),
    );
  });

  it('blocks trip amount edit with 409 ConflictError when billed in statement or invoiced', async () => {
    const repo = {
      findTripForAmountEdit: vi.fn().mockResolvedValue({
        id: 'trip-billed',
        code: 'TRP-999',
        status: 'CLOSED',
        entityType: 'B2B',
        companyId: 'comp-1',
        pickupRegionId: REGION_KOCHI,
        isBilledInStatement: true,
        isB2cInvoiced: false,
        editAuditLog: [],
        commercial: null,
      }),
      applyTripAmountEdit: vi.fn(),
    } as any;

    const service = new TripAmountEditService(repo, makeNotifier() as any);
    await expect(
      service.editTripAmount('trip-billed', { tripAmount: 2000, reason: 'Late billing fix' }, 'acc-1'),
    ).rejects.toThrow(new ConflictError(TRIP_AMOUNT_BILLED_LOCK_MESSAGE));
    expect(repo.applyTripAmountEdit).not.toHaveBeenCalled();
  });

  it('syncs B2B company usedCredit delta atomically inside applyTripAmountEdit', async () => {
    const creditUpdate = vi.fn().mockResolvedValue({});
    const ledgerCreate = vi.fn().mockResolvedValue({});
    const commercialUpsert = vi.fn().mockResolvedValue({});
    const tripUpdate = vi.fn().mockResolvedValue({});
    const findAdmins = vi.fn().mockResolvedValue([]);

    const fakeTx = {
      tripCommercial: { upsert: commercialUpsert },
      trip: { update: tripUpdate },
      companyCreditLimit: {
        findUnique: vi.fn().mockResolvedValue({
          creditLimit: 50000,
          usedCredit: 1200,
          reservedCredit: 500,
        }),
        update: creditUpdate,
      },
      companyCreditLedger: { create: ledgerCreate },
      admin: { findMany: findAdmins },
      notification: { createMany: vi.fn() },
    };
    const fakePrisma = {
      $transaction: vi.fn().mockImplementation((fn: any) => fn(fakeTx)),
    } as any;

    const result = await applyTripAmountEdit(fakePrisma, {
      tripId: 'trip-2',
      code: 'TRP-202',
      status: 'CLOSED',
      companyId: 'comp-1',
      previousAmount: 1200,
      newAmount: 1500,
      walletCreditAmount: 350,
      reason: 'Toll adjustment',
      editorAdminId: 'acc-1',
      auditLog: [],
    });

    expect(result.tripAmount).toBe(1500);
    expect(result.companyShareAmount).toBe(1150);
    expect(creditUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { companyId: 'comp-1' },
        data: expect.objectContaining({
          usedCredit: expect.anything(),
        }),
      }),
    );
    const updatedUsed = Number(creditUpdate.mock.calls[0][0].data.usedCredit);
    expect(updatedUsed).toBe(1500);
    expect(ledgerCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          companyId: 'comp-1',
          type: 'TRIP_BILLED',
          referenceId: 'TRP-202',
        }),
      }),
    );
  });

  it('masks tripAmount summary and diff object when canViewPrices is false', () => {
    const rawLog = {
      id: 'log-1',
      tripId: 'trip-2',
      tripCode: 'TRP-202',
      company: 'Acme Corp',
      pickupRegionId: REGION_KOCHI,
      eventType: 'TRIP_EDITED' as const,
      category: 'EDIT' as const,
      actor: { type: 'ADMIN' as const, userId: 'acc-1', name: 'Accounts', role: 'ACCOUNTS' },
      fromDriver: null,
      toDriver: null,
      summary: 'Trip amount updated from ₹1200 to ₹1500',
      reason: 'Toll correction',
      metadata: {
        amountEdited: true,
        previousAmount: 1200,
        newAmount: 1500,
        changes: {
          tripAmount: { from: 1200, to: 1500 },
        },
      },
      isSynthesized: false,
      createdAt: '2026-11-28T15:00:00.000Z',
    };

    const masked = applyPriceMasking(rawLog, false);
    expect(masked.summary).toBe('Trip amount updated from ₹[Restricted] to ₹[Restricted]');
    expect(masked.metadata.previousAmount).toBe('[Restricted]');
    expect(masked.metadata.newAmount).toBe('[Restricted]');
    expect((masked.metadata.changes as any).tripAmount).toEqual({
      from: '[Restricted]',
      to: '[Restricted]',
    });

    const unmasked = applyPriceMasking(rawLog, true);
    expect(unmasked.summary).toBe('Trip amount updated from ₹1200 to ₹1500');
  });
});
