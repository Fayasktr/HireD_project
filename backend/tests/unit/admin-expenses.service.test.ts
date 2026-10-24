/**
 * ==============================================================================
 * Unit Tests: Admin Expenses Service (ADM-023 / US-055)
 * File: tests/unit/admin-expenses.service.test.ts
 *
 * Verifies domain logic and all 7 invariants for In-Transit Trip Expense Audit desk.
 * ==============================================================================
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { AdminExpensesService } from '../../src/modules/admin-expenses/services/admin-expenses.service.js';
import { InMemoryAdminExpensesRepository } from '../helpers/in-memory-admin-expenses.repository.js';
import { AdminExpenseEntity } from '../../src/modules/admin-expenses/types/admin-expenses.types.js';
import {
  NotFoundError,
  ConflictError,
  BadRequestError,
  UnauthorizedError,
} from '../../src/shared/errors/app.error.js';

describe('AdminExpensesService Unit Tests (ADM-023 / US-055)', () => {
  let repository: InMemoryAdminExpensesRepository;
  let service: AdminExpensesService;

  const adminId = 'a1111111-1111-4111-a111-111111111111';
  const tripId1 = 't1111111-1111-4111-a111-111111111111';
  const tripId2 = 't2222222-2222-4222-a222-222222222222';
  const driverId1 = 'd1111111-1111-4111-a111-111111111111';
  const driverId2 = 'd2222222-2222-4222-a222-222222222222';

  const createSampleExpense = (
    overrides: Partial<AdminExpenseEntity> = {}
  ): AdminExpenseEntity => ({
    id: 'e1111111-1111-4111-a111-111111111111',
    tripId: tripId1,
    driverId: driverId1,
    type: 'TOLL',
    amount: '450.00',
    description: 'Fastag toll charge near Paliyekkara toll plaza',
    receiptPath: 'receipts/toll_01.jpg',
    status: 'SUBMITTED',
    approvedAmount: null,
    rejectionReason: null,
    reviewedBy: null,
    reviewedAt: null,
    auditNotes: null,
    createdAt: new Date('2026-10-20T10:00:00.000Z'),
    updatedAt: new Date('2026-10-20T10:00:00.000Z'),
    trip: {
      id: tripId1,
      code: 'TRP-20261020-001',
      status: 'ONGOING',
      routeShortLabel: 'Kochi to Thrissur',
      company: 'Kerala Logistics Co',
      pickupAddress: 'Kaloor, Kochi',
      dropAddress: 'Round North, Thrissur',
      startedAt: new Date('2026-10-20T08:00:00.000Z'),
      completedAt: null,
    },
    driver: {
      id: driverId1,
      driverCode: 'DRV-1001',
      fullName: 'Antony Varghese',
      phone: '+919846001122',
      vehicleType: 'VAN',
      vehicleNumber: 'KL-07-AA-1001',
    },
    reviewer: null,
    ...overrides,
  });

  beforeEach(() => {
    repository = new InMemoryAdminExpensesRepository();
    service = new AdminExpensesService(repository);
  });

  describe('Invariant 7: Listing, Pagination, and Filters', () => {
    it('returns empty result set when no expenses exist', async () => {
      const result = await service.listExpenses({});
      expect(result.expenses).toHaveLength(0);
      expect(result.pagination.total).toBe(0);
      expect(result.pagination.totalPages).toBe(0);
      expect(result.summary).toEqual({
        totalSubmitted: 0,
        totalApproved: 0,
        totalRejected: 0,
      });
    });

    it('filters expenses by status, tripId, driverId, and type', async () => {
      repository.seedExpenses([
        createSampleExpense({
          id: 'e1111111-1111-4111-a111-111111111111',
          status: 'SUBMITTED',
          type: 'TOLL',
          tripId: tripId1,
          driverId: driverId1,
        }),
        createSampleExpense({
          id: 'e2222222-2222-4222-a222-222222222222',
          status: 'APPROVED',
          type: 'FUEL',
          tripId: tripId1,
          driverId: driverId1,
        }),
        createSampleExpense({
          id: 'e3333333-3333-4333-a333-333333333333',
          status: 'SUBMITTED',
          type: 'PARKING',
          tripId: tripId2,
          driverId: driverId2,
        }),
      ]);

      const statusFiltered = await service.listExpenses({ status: 'SUBMITTED' });
      expect(statusFiltered.expenses).toHaveLength(2);
      expect(statusFiltered.summary).toEqual({
        totalSubmitted: 2,
        totalApproved: 1,
        totalRejected: 0,
      });

      const tripFiltered = await service.listExpenses({ tripId: tripId2 });
      expect(tripFiltered.expenses).toHaveLength(1);
      expect(tripFiltered.expenses[0].id).toBe('e3333333-3333-4333-a333-333333333333');

      const typeFiltered = await service.listExpenses({ type: 'FUEL' });
      expect(typeFiltered.expenses).toHaveLength(1);
      expect(typeFiltered.expenses[0].id).toBe('e2222222-2222-4222-a222-222222222222');
    });

    it('handles pagination and sorting properly', async () => {
      const expenses = [
        createSampleExpense({
          id: 'e1111111-1111-4111-a111-111111111111',
          amount: '100.00',
          createdAt: new Date('2026-10-18T10:00:00Z'),
        }),
        createSampleExpense({
          id: 'e2222222-2222-4222-a222-222222222222',
          amount: '500.00',
          createdAt: new Date('2026-10-19T10:00:00Z'),
        }),
        createSampleExpense({
          id: 'e3333333-3333-4333-a333-333333333333',
          amount: '300.00',
          createdAt: new Date('2026-10-20T10:00:00Z'),
        }),
      ];
      repository.seedExpenses(expenses);

      const page1 = await service.listExpenses({ page: 1, limit: 2, sortBy: 'createdAt', sortOrder: 'desc' });
      expect(page1.expenses).toHaveLength(2);
      expect(page1.expenses[0].id).toBe('e3333333-3333-4333-a333-333333333333');
      expect(page1.pagination.total).toBe(3);
      expect(page1.pagination.totalPages).toBe(2);

      const page2 = await service.listExpenses({ page: 2, limit: 2, sortBy: 'createdAt', sortOrder: 'desc' });
      expect(page2.expenses).toHaveLength(1);
      expect(page2.expenses[0].id).toBe('e1111111-1111-4111-a111-111111111111');
    });
  });

  describe('Invariant 1: Expense Existence Guard', () => {
    it('throws NotFoundError when fetching non-existent expense by ID', async () => {
      await expect(service.getExpenseById('non-existent-uuid')).rejects.toThrow(NotFoundError);
    });

    it('returns expense entity when ID exists', async () => {
      const exp = createSampleExpense();
      repository.seedExpense(exp);

      const found = await service.getExpenseById(exp.id);
      expect(found.id).toBe(exp.id);
      expect(found.trip?.code).toBe('TRP-20261020-001');
      expect(found.driver?.fullName).toBe('Antony Varghese');
    });

    it('throws NotFoundError when reviewing a non-existent expense', async () => {
      await expect(
        service.reviewExpense('00000000-0000-0000-0000-000000000000', adminId, {
          decision: 'APPROVED',
        })
      ).rejects.toThrow(NotFoundError);
    });
  });

  describe('Invariant 2: Review Immutability (Terminal State Machine)', () => {
    it('throws ConflictError when attempting to review an already APPROVED expense', async () => {
      const exp = createSampleExpense({ status: 'APPROVED', approvedAmount: '450.00' });
      repository.seedExpense(exp);

      await expect(
        service.reviewExpense(exp.id, adminId, {
          decision: 'REJECTED',
          rejectionReason: 'Subsequent rejection attempt',
        })
      ).rejects.toThrow(ConflictError);
    });

    it('throws ConflictError when attempting to review an already REJECTED expense', async () => {
      const exp = createSampleExpense({
        status: 'REJECTED',
        rejectionReason: 'Illegible receipt photo',
      });
      repository.seedExpense(exp);

      await expect(
        service.reviewExpense(exp.id, adminId, {
          decision: 'APPROVED',
        })
      ).rejects.toThrow(ConflictError);
    });
  });

  describe('Invariant 3: Decision & Action Validation', () => {
    it('throws BadRequestError when decision is neither APPROVED nor REJECTED', async () => {
      const exp = createSampleExpense();
      repository.seedExpense(exp);

      await expect(
        service.reviewExpense(exp.id, adminId, {
          decision: 'PENDING' as any,
        })
      ).rejects.toThrow(BadRequestError);
    });
  });

  describe('Invariant 4: Approval Rules & Cap Enforcement', () => {
    it('approves expense and defaults approvedAmount to full claimed amount when omitted', async () => {
      const exp = createSampleExpense({ amount: '450.00' });
      repository.seedExpense(exp);

      const reviewed = await service.reviewExpense(exp.id, adminId, {
        decision: 'APPROVED',
        auditNotes: 'Verified toll receipt matches route.',
      });

      expect(reviewed.status).toBe('APPROVED');
      expect(reviewed.approvedAmount).toBe('450.00');
      expect(reviewed.rejectionReason).toBeNull();
      expect(reviewed.reviewedBy).toBe(adminId);
      expect(reviewed.auditNotes).toBe('Verified toll receipt matches route.');
      expect(reviewed.reviewedAt).toBeDefined();
    });

    it('approves expense with partial approvedAmount when less than claimed amount', async () => {
      const exp = createSampleExpense({ amount: '500.00' });
      repository.seedExpense(exp);

      const reviewed = await service.reviewExpense(exp.id, adminId, {
        decision: 'APPROVED',
        approvedAmount: 350.0,
      });

      expect(reviewed.status).toBe('APPROVED');
      expect(reviewed.approvedAmount).toBe('350.00');
    });

    it('throws BadRequestError when approvedAmount exceeds claimed amount', async () => {
      const exp = createSampleExpense({ amount: '300.00' });
      repository.seedExpense(exp);

      await expect(
        service.reviewExpense(exp.id, adminId, {
          decision: 'APPROVED',
          approvedAmount: 350.0,
        })
      ).rejects.toThrow(BadRequestError);
    });

    it('throws BadRequestError when approvedAmount is zero or negative', async () => {
      const exp = createSampleExpense({ amount: '300.00' });
      repository.seedExpense(exp);

      await expect(
        service.reviewExpense(exp.id, adminId, {
          decision: 'APPROVED',
          approvedAmount: 0,
        })
      ).rejects.toThrow(BadRequestError);

      await expect(
        service.reviewExpense(exp.id, adminId, {
          decision: 'APPROVED',
          approvedAmount: -50,
        })
      ).rejects.toThrow(BadRequestError);
    });

    it('throws BadRequestError when rejectionReason is provided with APPROVED decision', async () => {
      const exp = createSampleExpense();
      repository.seedExpense(exp);

      await expect(
        service.reviewExpense(exp.id, adminId, {
          decision: 'APPROVED',
          rejectionReason: 'Should not have reason',
        })
      ).rejects.toThrow(BadRequestError);
    });
  });

  describe('Invariant 5: Rejection Rules & Mandatory Justification', () => {
    it('successfully rejects expense with valid rejectionReason', async () => {
      const exp = createSampleExpense();
      repository.seedExpense(exp);

      const reviewed = await service.reviewExpense(exp.id, adminId, {
        decision: 'REJECTED',
        rejectionReason: 'Receipt image is completely blurred and unreadable.',
        auditNotes: 'Contacted driver Antony to re-upload clear receipt.',
      });

      expect(reviewed.status).toBe('REJECTED');
      expect(reviewed.rejectionReason).toBe(
        'Receipt image is completely blurred and unreadable.'
      );
      expect(reviewed.approvedAmount).toBeNull();
      expect(reviewed.reviewedBy).toBe(adminId);
      expect(reviewed.auditNotes).toBe(
        'Contacted driver Antony to re-upload clear receipt.'
      );
    });

    it('throws BadRequestError when rejectionReason is missing or under 5 characters', async () => {
      const exp = createSampleExpense();
      repository.seedExpense(exp);

      await expect(
        service.reviewExpense(exp.id, adminId, {
          decision: 'REJECTED',
          rejectionReason: '',
        })
      ).rejects.toThrow(BadRequestError);

      await expect(
        service.reviewExpense(exp.id, adminId, {
          decision: 'REJECTED',
          rejectionReason: 'bad',
        })
      ).rejects.toThrow(BadRequestError);
    });

    it('throws BadRequestError when approvedAmount is specified with REJECTED decision', async () => {
      const exp = createSampleExpense();
      repository.seedExpense(exp);

      await expect(
        service.reviewExpense(exp.id, adminId, {
          decision: 'REJECTED',
          approvedAmount: 100,
          rejectionReason: 'Receipt invalid but paying anyway',
        })
      ).rejects.toThrow(BadRequestError);
    });
  });

  describe('Invariant 6: Reviewer Audit Trail', () => {
    it('throws UnauthorizedError if reviewerAdminId is missing or blank', async () => {
      const exp = createSampleExpense();
      repository.seedExpense(exp);

      await expect(
        service.reviewExpense(exp.id, '', {
          decision: 'APPROVED',
        })
      ).rejects.toThrow(UnauthorizedError);

      await expect(
        service.reviewExpense(exp.id, '   ', {
          decision: 'APPROVED',
        })
      ).rejects.toThrow(UnauthorizedError);
    });
  });
});
