/**
 * ==============================================================================
 * Unit Tests: Admin Statements Domain Service (EPIC-16: ADM-035 to ADM-039)
 * File: tests/unit/admin-statements.service.test.ts
 * Rigorously verifies all 7 Core Business Invariants & Dual-Admin Governance Desk
 * ==============================================================================
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { AdminStatementsService } from '../../src/modules/admin-statements/services/admin-statements.service.js';
import { InMemoryAdminStatementsRepository } from '../helpers/in-memory-admin-statements.repository.js';
import {
  DuplicateError,
  BadRequestError,
  ForbiddenError,
  ConflictError,
  NotFoundError,
} from '../../src/shared/errors/app.error.js';
import {
  EligibleTripEntity,
  CompanyBillingInfoEntity,
} from '../../src/modules/admin-statements/types/admin-statements.types.js';
import { IEmailService } from '../../src/shared/utils/email.util.js';

describe('AdminStatementsService Unit Tests (EPIC-16: ADM-035 to ADM-039)', () => {
  let repository: InMemoryAdminStatementsRepository;
  let mockEmailService: IEmailService;
  let service: AdminStatementsService;

  const creatorAdminId = 'adm-00000000-0000-0000-0000-000000000001';
  const verifierAdminId = 'adm-00000000-0000-0000-0000-000000000002';
  const testCompanyId = 'cmp-00000000-0000-0000-0000-000000000001';
  const testMonth = '2026-10';

  const defaultCompany: CompanyBillingInfoEntity = {
    id: testCompanyId,
    companyName: 'Apex Logistics Corp',
    contactPerson: 'Suresh Kumar',
    contactEmail: 'suresh@apexlogistics.com',
    contactPhone: '+919876543210',
    driverSplitPercent: '80.00',
    companySplitPercent: '20.00',
  };

  const createSampleTrip = (overrides: Partial<EligibleTripEntity> = {}): EligibleTripEntity => ({
    id: 'trp-00000000-0000-0000-0000-000000000001',
    code: 'TRP-202610-001',
    driverId: 'drv-00000000-0000-0000-0000-000000000001',
    driverName: 'Rajesh Nair',
    driverCode: 'DRV-101',
    tripAmount: '1000.00',
    driverSplitPercent: '80.00',
    companySplitPercent: '20.00',
    companyShareAmount: '200.00',
    walletCreditAmount: '800.00',
    completedAt: new Date('2026-10-15T12:00:00.000Z'),
    ...overrides,
  });

  beforeEach(() => {
    repository = new InMemoryAdminStatementsRepository();
    repository.seedCompany(defaultCompany);

    mockEmailService = {
      sendEmail: vi.fn().mockResolvedValue({ success: true, messageId: 'msg-mock-123' }),
      sendCompanyWelcomeEmail: vi.fn().mockResolvedValue({ success: true }),
      sendCompanyPasswordResetEmail: vi.fn().mockResolvedValue({ success: true }),
      sendOrderRejectionEmail: vi.fn().mockResolvedValue({ success: true }),
    };

    service = new AdminStatementsService(repository, mockEmailService);
  });

  // ----------------------------------------------------------------------------
  // INV-1: Uniqueness Invariant
  // ----------------------------------------------------------------------------
  it('UT-STMT-001 (INV-1): throws DuplicateError (409) if statement for (companyId, month) already exists', async () => {
    repository.seedTrips([createSampleTrip()]);

    // First generation succeeds
    await service.generateStatementDraft(creatorAdminId, {
      companyId: testCompanyId,
      month: testMonth,
    });

    // Attempt duplicate generation
    await expect(
      service.generateStatementDraft(creatorAdminId, {
        companyId: testCompanyId,
        month: testMonth,
      })
    ).rejects.toThrowError(DuplicateError);
  });

  // ----------------------------------------------------------------------------
  // INV-2: Closed Trips Only & Calendar Month Range
  // ----------------------------------------------------------------------------
  it('UT-STMT-002 (INV-2): filters trips so that only trips completed within the target month calendar boundary are billed', async () => {
    const tripSept = createSampleTrip({
      id: 'trp-sept',
      code: 'TRP-SEPT',
      completedAt: new Date('2026-09-30T23:59:59.000Z'), // Outside Oct
    });
    const tripOct1 = createSampleTrip({
      id: 'trp-oct-1',
      code: 'TRP-OCT-1',
      completedAt: new Date('2026-10-01T00:00:00.000Z'), // First second of Oct
    });
    const tripOctEnd = createSampleTrip({
      id: 'trp-oct-end',
      code: 'TRP-OCT-END',
      completedAt: new Date('2026-10-31T23:59:59.000Z'), // Last day of Oct
    });
    const tripNov = createSampleTrip({
      id: 'trp-nov',
      code: 'TRP-NOV',
      completedAt: new Date('2026-11-01T00:00:00.000Z'), // Outside Oct
    });

    repository.seedTrips([tripSept, tripOct1, tripOctEnd, tripNov]);

    const statement = await service.generateStatementDraft(creatorAdminId, {
      companyId: testCompanyId,
      month: testMonth,
    });

    expect(statement.tripsCount).toBe(2);
    expect(statement.lineItems.map((li) => li.tripCode)).toEqual(['TRP-OCT-1', 'TRP-OCT-END']);
  });

  // ----------------------------------------------------------------------------
  // INV-3: Non-Empty Batch Invariant
  // ----------------------------------------------------------------------------
  it('UT-STMT-003 (INV-3): throws BadRequestError (400) when zero eligible trips exist for billing period', async () => {
    // Zero trips seeded
    await expect(
      service.generateStatementDraft(creatorAdminId, {
        companyId: testCompanyId,
        month: testMonth,
      })
    ).rejects.toThrowError(BadRequestError);
  });

  it('throws NotFoundError (404) when generating statement for non-existent company', async () => {
    repository.seedTrips([createSampleTrip()]);

    await expect(
      service.generateStatementDraft(creatorAdminId, {
        companyId: 'cmp-00000000-0000-0000-0000-000000000999',
        month: testMonth,
      })
    ).rejects.toThrowError(NotFoundError);
  });

  // ----------------------------------------------------------------------------
  // INV-4: Dual-Admin Two-Person Verification Rule
  // ----------------------------------------------------------------------------
  it('UT-STMT-004 (INV-4): throws ForbiddenError (403) when creator admin attempts self-approval', async () => {
    repository.seedTrips([createSampleTrip()]);

    const draft = await service.generateStatementDraft(creatorAdminId, {
      companyId: testCompanyId,
      month: testMonth,
    });

    await service.signOffStatement(draft.id, creatorAdminId, { notes: 'Creator ready' });

    // Self-approval attack attempt by creatorAdminId
    await expect(
      service.verifyStatement(draft.id, creatorAdminId, {
        action: 'APPROVE',
        notes: 'Self approval attempt',
      })
    ).rejects.toThrowError(ForbiddenError);
  });

  it('UT-STMT-005 (INV-4): successfully verifies statement when second admin approves', async () => {
    repository.seedTrips([createSampleTrip()]);

    const draft = await service.generateStatementDraft(creatorAdminId, {
      companyId: testCompanyId,
      month: testMonth,
    });

    await service.signOffStatement(draft.id, creatorAdminId, {});

    const verified = await service.verifyStatement(draft.id, verifierAdminId, {
      action: 'APPROVE',
      notes: 'Second admin ledger inspection passed',
    });

    expect(verified.status).toBe('PUBLISHED');
    expect(verified.verifierAdminId).toBe(verifierAdminId);
    expect(verified.secondVerifiedAt).toBeDefined();
  });

  // ----------------------------------------------------------------------------
  // INV-5: Sequential State Transitions & Rejection Rollback
  // ----------------------------------------------------------------------------
  it('UT-STMT-006 (INV-5): reverts status to DRAFT and clears firstVerifiedAt upon rejection', async () => {
    repository.seedTrips([createSampleTrip()]);

    const draft = await service.generateStatementDraft(creatorAdminId, {
      companyId: testCompanyId,
      month: testMonth,
    });

    await service.signOffStatement(draft.id, creatorAdminId, {});

    const rejected = await service.verifyStatement(draft.id, verifierAdminId, {
      action: 'REJECT',
      notes: 'Discrepancy detected in trip amounts',
    });

    expect(rejected.status).toBe('DRAFT');
    expect(rejected.firstVerifiedAt).toBeNull();
    expect(rejected.verifierAdminId).toBeNull();
    expect(rejected.secondVerifiedAt).toBeNull();
    expect(rejected.notes).toBe('Discrepancy detected in trip amounts');
  });

  it('UT-STMT-007 (INV-5): throws ConflictError (409) if publishing a statement not in VERIFIED status', async () => {
    repository.seedTrips([createSampleTrip()]);

    const draft = await service.generateStatementDraft(creatorAdminId, {
      companyId: testCompanyId,
      month: testMonth,
    });

    // Attempt publish from DRAFT
    await expect(
      service.publishStatement(draft.id, creatorAdminId, {})
    ).rejects.toThrowError(ConflictError);

    // Sign off to PENDING_VERIFICATION
    await service.signOffStatement(draft.id, creatorAdminId, {});

    // Attempt publish from PENDING_VERIFICATION
    await expect(
      service.publishStatement(draft.id, creatorAdminId, {})
    ).rejects.toThrowError(ConflictError);
  });

  it('UT-STMT-008 (INV-5): throws ConflictError (409) if sign-off attempted on non-DRAFT statement', async () => {
    repository.seedTrips([createSampleTrip()]);

    const draft = await service.generateStatementDraft(creatorAdminId, {
      companyId: testCompanyId,
      month: testMonth,
    });

    await service.signOffStatement(draft.id, creatorAdminId, {});

    // Second sign-off on PENDING_VERIFICATION
    await expect(
      service.signOffStatement(draft.id, creatorAdminId, {})
    ).rejects.toThrowError(ConflictError);
  });

  // ----------------------------------------------------------------------------
  // INV-6: Decimal Arithmetic Precision & Exact Penny Conservation
  // ----------------------------------------------------------------------------
  it('UT-STMT-009 (INV-6): verifies exact penny conservation across odd trip amounts with zero rounding drift', async () => {
    // 3 trips with odd amounts $333.33 with 70%/30% split
    // $333.33 = 33333 cents
    // Driver 70%: round(33333 * 0.7) = round(23333.1) = 23333 cents ($233.33)
    // Company: 33333 - 23333 = 10000 cents ($100.00)
    // Driver share + company share = 233.33 + 100.00 = 333.33 exactly
    const trips = [
      createSampleTrip({ id: 't1', code: 'TRP-1', tripAmount: '333.33', driverSplitPercent: '70.00', companySplitPercent: '30.00' }),
      createSampleTrip({ id: 't2', code: 'TRP-2', tripAmount: '333.33', driverSplitPercent: '70.00', companySplitPercent: '30.00' }),
      createSampleTrip({ id: 't3', code: 'TRP-3', tripAmount: '333.33', driverSplitPercent: '70.00', companySplitPercent: '30.00' }),
    ];
    repository.seedTrips(trips);

    const statement = await service.generateStatementDraft(creatorAdminId, {
      companyId: testCompanyId,
      month: testMonth,
    });

    expect(statement.totalTripAmount).toBe(999.99);
    expect(statement.totalDriverShare).toBe(699.99);
    expect(statement.totalCompanyShare).toBe(300.0);

    // Exact conservation: totalTripAmount === totalDriverShare + totalCompanyShare
    const totalCalc = Math.round((statement.totalDriverShare + statement.totalCompanyShare) * 100);
    const expectedCalc = Math.round(statement.totalTripAmount * 100);
    expect(totalCalc).toBe(expectedCalc);

    // Inspect individual line items
    for (const item of statement.lineItems) {
      expect(Math.round((item.driverShare + item.companyShare) * 100)).toBe(Math.round(item.tripAmount * 100));
    }
  });

  // ----------------------------------------------------------------------------
  // INV-7: Resilient Brevo Email Dispatch
  // ----------------------------------------------------------------------------
  it('UT-STMT-010 (INV-7): statement publishes successfully even if Brevo email dispatch fails with network timeout', async () => {
    repository.seedTrips([createSampleTrip()]);

    const draft = await service.generateStatementDraft(creatorAdminId, {
      companyId: testCompanyId,
      month: testMonth,
    });
    await service.signOffStatement(draft.id, creatorAdminId, {});
    // Simulate Brevo throwing timeout/network error
    vi.mocked(mockEmailService.sendEmail).mockRejectedValueOnce(new Error('Brevo REST API Connection Timeout'));

    const result = await service.verifyStatement(draft.id, verifierAdminId, { action: 'APPROVE' }) as import('../../src/modules/admin-statements/types/admin-statements.types.js').PublishStatementResultDto;

    // State MUST be PUBLISHED despite email failure
    expect(result.status).toBe('PUBLISHED');
    expect(result.publishedAt).toBeDefined();
    expect(result.emailDispatched).toBe(false);
    expect(result.emailRecipient).toBe(defaultCompany.contactEmail);
  });

  it('UT-STMT-011 (INV-7): statement publishes successfully when Brevo API responds with success', async () => {
    repository.seedTrips([createSampleTrip()]);

    const draft = await service.generateStatementDraft(creatorAdminId, {
      companyId: testCompanyId,
      month: testMonth,
    });
    await service.signOffStatement(draft.id, creatorAdminId, {});

    const result = await service.verifyStatement(draft.id, verifierAdminId, { action: 'APPROVE' }) as import('../../src/modules/admin-statements/types/admin-statements.types.js').PublishStatementResultDto;

    expect(result.status).toBe('PUBLISHED');
    expect(result.emailDispatched).toBe(true);
    expect(mockEmailService.sendEmail).toHaveBeenCalledTimes(1);
  });

  // ----------------------------------------------------------------------------
  // Querying & Line Items Ledger Auditing
  // ----------------------------------------------------------------------------
  it('lists statements with pagination and filters', async () => {
    repository.seedTrips([createSampleTrip({ id: 't1', code: 'T1' }), createSampleTrip({ id: 't2', code: 'T2', completedAt: new Date('2026-11-15T00:00:00.000Z') })]);

    await service.generateStatementDraft(creatorAdminId, { companyId: testCompanyId, month: '2026-10' });
    await service.generateStatementDraft(creatorAdminId, { companyId: testCompanyId, month: '2026-11' });

    const listAll = await service.listStatements({ page: 1, limit: 10 });
    expect(listAll.total).toBe(2);
    expect(listAll.statements.length).toBe(2);

    const filtered = await service.listStatements({ month: '2026-10' });
    expect(filtered.total).toBe(1);
    expect(filtered.statements[0].month).toBe('2026-10');
  });

  it('retrieves paginated line items for a statement', async () => {
    repository.seedTrips([
      createSampleTrip({ id: 't1', code: 'TRP-1' }),
      createSampleTrip({ id: 't2', code: 'TRP-2' }),
    ]);

    const draft = await service.generateStatementDraft(creatorAdminId, {
      companyId: testCompanyId,
      month: testMonth,
    });

    const page1 = await service.getStatementLineItems(draft.id, { page: 1, limit: 1 });
    expect(page1.total).toBe(2);
    expect(page1.lineItems.length).toBe(1);
    expect(page1.totalPages).toBe(2);
  });

  it('throws NotFoundError (404) for non-existent statement IDs', async () => {
    const invalidId = '00000000-0000-0000-0000-000000000404';

    await expect(service.getStatementById(invalidId)).rejects.toThrowError(NotFoundError);
    await expect(service.getStatementLineItems(invalidId)).rejects.toThrowError(NotFoundError);
    await expect(service.signOffStatement(invalidId, creatorAdminId, {})).rejects.toThrowError(NotFoundError);
    await expect(service.verifyStatement(invalidId, verifierAdminId, { action: 'APPROVE' })).rejects.toThrowError(NotFoundError);
    await expect(service.publishStatement(invalidId, verifierAdminId, {})).rejects.toThrowError(NotFoundError);
  });
  it('records any first approver and allows the creator to provide the distinct second approval', async () => {
    repository.seedTrips([createSampleTrip()]);
    const draft = await service.generateStatementDraft(creatorAdminId, { companyId: testCompanyId, month: testMonth });
    const pending = await service.signOffStatement(draft.id, verifierAdminId, {});
    expect(pending.firstApproverAdminId).toBe(verifierAdminId);
    await expect(service.verifyStatement(draft.id, verifierAdminId, { action: 'APPROVE' })).rejects.toThrow(ForbiddenError);
    const published = await service.verifyStatement(draft.id, creatorAdminId, { action: 'APPROVE' });
    expect(published.status).toBe('PUBLISHED');
    expect(published.publishedAt).toBeTruthy();
    expect(published.verifierAdminId).toBe(creatorAdminId);
  });

  it('requires a rejection reason and resets both approvals before another review', async () => {
    repository.seedTrips([createSampleTrip()]);
    const draft = await service.generateStatementDraft(null, { companyId: testCompanyId, month: testMonth });
    await service.signOffStatement(draft.id, creatorAdminId, {});
    await expect(service.verifyStatement(draft.id, verifierAdminId, { action: 'REJECT', notes: ' ' })).rejects.toThrow(BadRequestError);
    const rejected = await service.verifyStatement(draft.id, verifierAdminId, { action: 'REJECT', notes: 'Check expense receipt' });
    expect(rejected.status).toBe('DRAFT');
    expect(rejected.firstApproverAdminId).toBeNull();
    expect(rejected.firstVerifiedAt).toBeNull();
    expect(rejected.verifierAdminId).toBeNull();
    expect(rejected.secondVerifiedAt).toBeNull();
    await expect(service.verifyStatement(draft.id, verifierAdminId, { action: 'APPROVE' })).rejects.toThrow(ConflictError);
    await service.signOffStatement(draft.id, verifierAdminId, {});
    expect((await service.verifyStatement(draft.id, creatorAdminId, { action: 'APPROVE' })).status).toBe('PUBLISHED');
  });

  it('snapshots all expense statuses, totals approved amounts, and groups trips by driver', async () => {
    repository.seedTrips([createSampleTrip({ expenses: [
      { id: 'expense1', type: 'FUEL', amount: '10.50', approvedAmount: '8.25', status: 'APPROVED', description: 'Fuel' },
      { id: 'expense2', type: 'TOLL', amount: '3.00', approvedAmount: null, status: 'SUBMITTED', description: null },
      { id: 'expense3', type: 'TOLL', amount: '2.00', approvedAmount: null, status: 'REJECTED', description: null },
    ] }), createSampleTrip({ id: 'trip2', code: 'TRIP2' })]);
    const draft = await service.generateStatementDraft(null, { companyId: testCompanyId, month: testMonth });
    expect(draft.totalExpenses).toBe(8.25);
    expect(draft.submittedExpenses).toBe(3);
    expect(draft.lineItems[0].submittedExpenses).toBe(3);
    const listing = await service.listStatements({ page: 1, limit: 20 });
    expect(listing.statements[0].submittedExpenses).toBe(3);
    expect(draft.lineItems[0].expenses).toHaveLength(3);
    expect(draft.drivers).toHaveLength(1);
    expect(draft.drivers[0].tripsCount).toBe(2);
    expect(draft.drivers[0].expenseAmount).toBe(8.25);
  });

  it('enforces region-wise billing access in getStatementById when regionIds are provided', async () => {
    repository.seedTrips([createSampleTrip()]);
    const draft = await service.generateStatementDraft(creatorAdminId, {
      companyId: testCompanyId,
      month: testMonth,
    });

    (repository as any).companyHasRegionAccess = vi.fn().mockResolvedValueOnce(false).mockResolvedValueOnce(true);

    await expect(service.getStatementById(draft.id, ['region-other'])).rejects.toThrow(ForbiddenError);
    const allowed = await service.getStatementById(draft.id, ['region-allowed']);
    expect(allowed.id).toBe(draft.id);
  });

  it('submits an approval request on sign-off and resolves it on verification when approvalsService is wired', async () => {
    repository.seedTrips([createSampleTrip()]);
    const mockApprovalsService = {
      createApprovalRequest: vi.fn().mockResolvedValue({ id: 'apr-1' }),
      listApprovals: vi.fn(),
      getApprovalById: vi.fn(),
      decideApproval: vi.fn(),
      resolvePendingByTarget: vi.fn().mockResolvedValue(undefined),
    };

    const wiredService = new AdminStatementsService(
      repository,
      mockEmailService,
      undefined,
      undefined,
      undefined,
      undefined,
      mockApprovalsService as any
    );

    const draft = await wiredService.generateStatementDraft(creatorAdminId, {
      companyId: testCompanyId,
      month: testMonth,
    });

    await wiredService.signOffStatement(draft.id, creatorAdminId, { notes: 'Ready for review' });

    expect(mockApprovalsService.createApprovalRequest).toHaveBeenCalledWith(creatorAdminId, {
      requestType: 'GENERAL',
      targetType: 'STATEMENT',
      targetId: draft.id,
      payloadJson: expect.objectContaining({
        statementNumber: draft.statementNumber,
        companyId: testCompanyId,
        firstApproverAdminId: creatorAdminId,
      }),
    });

    await wiredService.verifyStatement(draft.id, verifierAdminId, { action: 'APPROVE' });

    expect(mockApprovalsService.resolvePendingByTarget).toHaveBeenCalledWith(
      'STATEMENT',
      draft.id,
      verifierAdminId,
      'APPROVE'
    );
  });

  it('auto-submits statement to PENDING_VERIFICATION and creates approval request when generated by ACCOUNTS', async () => {
    repository.seedTrips([createSampleTrip()]);
    const mockApprovalsService = {
      createApprovalRequest: vi.fn().mockResolvedValue({ id: 'apr-auto' }),
      listApprovals: vi.fn(),
      getApprovalById: vi.fn(),
      decideApproval: vi.fn(),
    };

    const wiredService = new AdminStatementsService(
      repository,
      mockEmailService,
      undefined,
      undefined,
      undefined,
      undefined,
      mockApprovalsService as any
    );

    const created = await wiredService.generateStatementDraft(
      creatorAdminId,
      { companyId: testCompanyId, month: testMonth },
      'ACCOUNTS'
    );

    expect(created.status).toBe('PENDING_VERIFICATION');
    expect(created.firstApproverAdminId).toBe(creatorAdminId);
    expect(mockApprovalsService.createApprovalRequest).toHaveBeenCalledWith(creatorAdminId, {
      requestType: 'GENERAL',
      targetType: 'STATEMENT',
      targetId: created.id,
      payloadJson: expect.objectContaining({
        statementNumber: created.statementNumber,
        companyId: testCompanyId,
        firstApproverAdminId: creatorAdminId,
      }),
    });
  });

});
