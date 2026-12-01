/**
 * ==============================================================================
 * Unit Tests: Admin Statements Settle Bank Payment & UTR Desk (ADM-033 / US-073)
 * File: tests/unit/admin-statements.settle-bank-payment.service.test.ts
 * Rigorously verifies all 6 Domain Invariants for External B2B Bank Payment Settlement
 * ==============================================================================
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { AdminStatementsService } from '../../src/modules/admin-statements/services/admin-statements.service.js';
import { InMemoryAdminStatementsRepository } from '../helpers/in-memory-admin-statements.repository.js';
import {
  ConflictError,
  NotFoundError,
} from '../../src/shared/errors/app.error.js';
import {
  EligibleTripEntity,
  CompanyBillingInfoEntity,
  StatementDetailWithRelations,
  SettleBankPaymentDto,
} from '../../src/modules/admin-statements/types/admin-statements.types.js';
import { IEmailService } from '../../src/shared/utils/email.util.js';

describe('AdminStatementsService.settleBankPayment Unit Tests (ADM-033 / US-073)', () => {
  let repository: InMemoryAdminStatementsRepository;
  let mockEmailService: IEmailService;
  let service: AdminStatementsService;

  const creatorAdminId = 'adm-00000000-0000-0000-0000-000000000001';
  const verifierAdminId = 'adm-00000000-0000-0000-0000-000000000002';
  const settlerAdminId = 'adm-00000000-0000-0000-0000-000000000003';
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

  const setupPublishedStatement = async (overrides: Partial<EligibleTripEntity> = {}): Promise<StatementDetailWithRelations> => {
    repository.seedTrips([createSampleTrip(overrides)]);
    const draft = await service.generateStatementDraft(creatorAdminId, {
      companyId: testCompanyId,
      month: testMonth,
    });
    await service.signOffStatement(draft.id, creatorAdminId, {});
    await service.verifyStatement(draft.id, verifierAdminId, { action: 'APPROVE' });
    await service.publishStatement(draft.id, verifierAdminId, {});
    const published = await repository.findById(draft.id);
    return published!;
  };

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
  // INVARIANT 1: Missing Statement -> 404 NotFoundError
  // ----------------------------------------------------------------------------
  it('INV-1: throws NotFoundError when statement does not exist', async () => {
    const invalidId = 'stm-nonexistent-0001';
    const dto: SettleBankPaymentDto = {
      utrNumber: 'HDFC202610230001',
      paymentDate: '2026-10-23T10:00:00.000Z',
      bankName: 'HDFC Bank',
      amountPaid: 1000.0,
    };

    await expect(service.settleBankPayment(invalidId, settlerAdminId, dto)).rejects.toThrowError(
      NotFoundError
    );
  });

  // ----------------------------------------------------------------------------
  // INVARIANT 2: FSM Preconditions (Only PUBLISHED can be settled; cannot re-settle PAID)
  // ----------------------------------------------------------------------------
  it('INV-2: throws BadRequestError when statement is in DRAFT status', async () => {
    repository.seedTrips([createSampleTrip()]);
    const draft = await service.generateStatementDraft(creatorAdminId, {
      companyId: testCompanyId,
      month: testMonth,
    });

    const dto: SettleBankPaymentDto = {
      utrNumber: 'HDFC202610230001',
      paymentDate: '2026-10-23T10:00:00.000Z',
      bankName: 'HDFC Bank',
      amountPaid: 1000.0,
    };

    await expect(service.settleBankPayment(draft.id, settlerAdminId, dto)).rejects.toThrowError(
      'Bank payment can only be settled for published statements'
    );
  });

  it('INV-2: throws BadRequestError when statement is in PENDING_VERIFICATION status', async () => {
    repository.seedTrips([createSampleTrip()]);
    const draft = await service.generateStatementDraft(creatorAdminId, {
      companyId: testCompanyId,
      month: testMonth,
    });
    await service.signOffStatement(draft.id, creatorAdminId, {});

    const dto: SettleBankPaymentDto = {
      utrNumber: 'HDFC202610230001',
      paymentDate: '2026-10-23T10:00:00.000Z',
      bankName: 'HDFC Bank',
      amountPaid: 1000.0,
    };

    await expect(service.settleBankPayment(draft.id, settlerAdminId, dto)).rejects.toThrowError(
      'Bank payment can only be settled for published statements'
    );
  });

  it('INV-2: throws BadRequestError when statement is in VERIFIED status but not yet PUBLISHED', async () => {
    repository.seedTrips([createSampleTrip()]);
    const draft = await service.generateStatementDraft(creatorAdminId, {
      companyId: testCompanyId,
      month: testMonth,
    });
    await service.signOffStatement(draft.id, creatorAdminId, {});
    await repository.updateStatus(draft.id, { status: 'VERIFIED', verifierAdminId, secondVerifiedAt: new Date() });

    const dto: SettleBankPaymentDto = {
      utrNumber: 'HDFC202610230001',
      paymentDate: '2026-10-23T10:00:00.000Z',
      bankName: 'HDFC Bank',
      amountPaid: 1000.0,
    };

    await expect(service.settleBankPayment(draft.id, settlerAdminId, dto)).rejects.toThrowError(
      'Bank payment can only be settled for published statements'
    );
  });

  it('INV-2: throws BadRequestError when statement has already been marked as PAID', async () => {
    const published = await setupPublishedStatement();
    const dto: SettleBankPaymentDto = {
      utrNumber: 'HDFC202610230001',
      paymentDate: '2026-10-23T10:00:00.000Z',
      bankName: 'HDFC Bank',
      amountPaid: 1000.0,
    };

    // First settlement succeeds
    await service.settleBankPayment(published.id, settlerAdminId, dto);

    // Second settlement attempt must fail with explicit terminal error
    await expect(service.settleBankPayment(published.id, settlerAdminId, dto)).rejects.toThrowError(
      'Statement has already been marked as paid'
    );
  });

  // ----------------------------------------------------------------------------
  // INVARIANT 3: Exact Penny Conservation & Billed Amount Match
  // ----------------------------------------------------------------------------
  it('bills approved expenses and records two bank receipts against the invoice', async () => {
    const published = await setupPublishedStatement({
      tripAmount: '1500.00',
      expenses: [
        { id: 'approved', type: 'TOLL', amount: '220', approvedAmount: '200', status: 'APPROVED' },
        { id: 'pending', type: 'FUEL', amount: '100', status: 'SUBMITTED' },
      ],
    });
    expect(published.invoiceTotal).toBe('1700.00');
    const dto: SettleBankPaymentDto = {
      utrNumber: 'HDFC202610230001',
      paymentDate: '2026-10-23T10:00:00.000Z',
      bankName: 'HDFC Bank',
      amountPaid: 1000,
    };
    await expect(service.settleBankPayment(published.id, settlerAdminId, dto))
      .resolves.toMatchObject({ status: 'PUBLISHED', invoiceTotal: 1700, amountPaid: 1000 });
    await expect(service.settleBankPayment(published.id, settlerAdminId, { ...dto, amountPaid: 700 }))
      .rejects.toThrow(ConflictError);
    await expect(service.settleBankPayment(published.id, settlerAdminId, {
      ...dto, utrNumber: 'HDFC202610230002', amountPaid: 700,
    })).resolves.toMatchObject({ status: 'PAID', amountPaid: 1700 });
  });

  it('INV-3: throws BadRequestError when amountPaid exceeds total statement amount', async () => {
    const published = await setupPublishedStatement(); // total amount = 1000.00
    const dto: SettleBankPaymentDto = {
      utrNumber: 'HDFC202610230001',
      paymentDate: '2026-10-23T10:00:00.000Z',
      bankName: 'HDFC Bank',
      amountPaid: 1000.01, // Overpayment by 1 paisa
    };

    await expect(service.settleBankPayment(published.id, settlerAdminId, dto)).rejects.toThrowError(
      'Payment must be positive and at most the outstanding balance (₹1000.00)'
    );
  });

  // ----------------------------------------------------------------------------
  // INVARIANT 4: Duplicate UTR Defense
  // ----------------------------------------------------------------------------
  it('INV-4: throws ConflictError (409) when UTR number was already used on another statement', async () => {
    // Statement 1
    const published1 = await setupPublishedStatement();
    const dto1: SettleBankPaymentDto = {
      utrNumber: 'SBIN202610238888',
      paymentDate: '2026-10-23T10:00:00.000Z',
      bankName: 'State Bank of India',
      amountPaid: 1000.0,
    };
    await service.settleBankPayment(published1.id, settlerAdminId, dto1);

    // Create Statement 2 for month 2026-11
    repository.seedTrips([
      createSampleTrip({
        id: 'trp-00000000-0000-0000-0000-000000000002',
        code: 'TRP-202611-001',
        completedAt: new Date('2026-11-15T12:00:00.000Z'),
      }),
    ]);
    const draft2 = await service.generateStatementDraft(creatorAdminId, {
      companyId: testCompanyId,
      month: '2026-11',
    });
    await service.signOffStatement(draft2.id, creatorAdminId, {});
    await service.verifyStatement(draft2.id, verifierAdminId, { action: 'APPROVE' });
    await service.publishStatement(draft2.id, verifierAdminId, {});

    // Attempt to settle Statement 2 with the same UTR number (case-insensitive test)
    const dto2: SettleBankPaymentDto = {
      utrNumber: 'sbin202610238888', // lowercase
      paymentDate: '2026-11-20T10:00:00.000Z',
      bankName: 'SBI Commercial Branch',
      amountPaid: 1000.0,
    };

    await expect(service.settleBankPayment(draft2.id, settlerAdminId, dto2)).rejects.toThrowError(
      ConflictError
    );
  });

  // ----------------------------------------------------------------------------
  // INVARIANT 5: Audit Trail Formatting & Truncation
  // ----------------------------------------------------------------------------
  it('INV-5: correctly formats audit stamp and appends to notes', async () => {
    const published = await setupPublishedStatement();
    const dto: SettleBankPaymentDto = {
      utrNumber: 'ICIC202610239999',
      paymentDate: '2026-10-23T11:00:00.000Z',
      bankName: 'ICICI Bank',
      amountPaid: 1000.0,
      notes: 'Payment confirmed via corporate net banking portal',
    };

    const result = await service.settleBankPayment(published.id, settlerAdminId, dto);

    expect(result.status).toBe('PAID');
    expect(result.notes).toContain('[SETTLED |');
    expect(result.notes).toContain(`Admin: ${settlerAdminId}`);
    expect(result.notes).toContain('Bank: ICICI Bank');
    expect(result.notes).toContain('UTR: ICIC202610239999');
    expect(result.notes).toContain('Notes: Payment confirmed via corporate net banking portal');
  });

  it('INV-5: gracefully truncates audit notes to 2000 chars when long text is appended', async () => {
    const published = await setupPublishedStatement();
    // Pre-populate statement notes with 1950 characters
    const existingNotes = 'A'.repeat(1950);
    await repository.updateStatus(published.id, {
      status: 'PUBLISHED',
      notes: existingNotes,
    });

    const dto: SettleBankPaymentDto = {
      utrNumber: 'ICIC202610239999',
      paymentDate: '2026-10-23T11:00:00.000Z',
      bankName: 'ICICI Bank',
      amountPaid: 1000.0,
      notes: 'Some notes here',
    };

    const result = await service.settleBankPayment(published.id, settlerAdminId, dto);
    expect(result.notes).toBeDefined();
    expect(result.notes!.length).toBeLessThanOrEqual(2000);
  });

  // ----------------------------------------------------------------------------
  // INVARIANT 6: Sanitized DTO Returned with Settlement Details
  // ----------------------------------------------------------------------------
  it('INV-6: successfully settles payment, updates status to PAID, and returns populated fields', async () => {
    const published = await setupPublishedStatement();
    const paymentDateIso = '2026-10-23T08:30:00.000Z';
    const dto: SettleBankPaymentDto = {
      utrNumber: '  axis202610237777  ', // Whitespace check & uppercase normalization
      paymentDate: paymentDateIso,
      bankName: ' Axis Bank Ltd ',
      amountPaid: 1000.0,
      notes: 'NEFT transfer verified by treasury desk',
    };

    const result = await service.settleBankPayment(published.id, settlerAdminId, dto);

    expect(result.id).toBe(published.id);
    expect(result.status).toBe('PAID');
    expect(result.utrNumber).toBe('AXIS202610237777'); // Normalized uppercase & trimmed
    expect(result.bankName).toBe('Axis Bank Ltd');
    expect(result.amountPaid).toBe(1000.0);
    expect(result.settledAt).toBeDefined();
    expect(result.settledByAdminId).toBe(settlerAdminId);
    expect(result.settledByAdminEmail).toBeDefined();
    expect(result.totalTripAmount).toBe(1000.0);
    expect(result.tripsCount).toBe(1);
    expect(result.lineItems).toHaveLength(1);
  });
});
