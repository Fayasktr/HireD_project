import { describe, it, expect, vi } from 'vitest';
import { AdminOrdersService } from '@modules/admin-orders/services/admin-orders.service';
import { OrderStatus, type IAdminOrdersRepository } from '@modules/admin-orders/types/admin-orders.types';
import { AdminStatementsService } from '@modules/admin-statements/services/admin-statements.service';
import type { IAdminStatementsRepository } from '@modules/admin-statements/types/admin-statements.types';
import type { INotificationService } from '@modules/notifications/types/notification.types';
import type { IEmailService } from '@shared/utils/email.util';
import { notifyCreditHoldAdmins } from '@shared/credit/revolving-credit.helper';

function createMockNotifier(): INotificationService & { sendToCompany: ReturnType<typeof vi.fn> } {
  return {
    sendToDriver: vi.fn().mockResolvedValue(true),
    sendToCompany: vi.fn().mockResolvedValue(true),
    sendToAdmin: vi.fn().mockResolvedValue(true),
    getDriverNotifications: vi.fn(),
    getDriverUnreadNotifications: vi.fn(),
    getDriverReadNotifications: vi.fn(),
    markDriverNotificationRead: vi.fn(),
    markAllDriverNotificationsRead: vi.fn(),
    getCompanyNotifications: vi.fn(),
    getCompanyUnreadNotifications: vi.fn(),
    getCompanyReadNotifications: vi.fn(),
    markCompanyNotificationRead: vi.fn(),
    markAllCompanyNotificationsRead: vi.fn(),
    getAdminNotifications: vi.fn(),
    getAdminUnreadNotifications: vi.fn(),
    getAdminReadNotifications: vi.fn(),
    markAdminNotificationRead: vi.fn(),
    markAllAdminNotificationsRead: vi.fn(),
  } as unknown as INotificationService & { sendToCompany: ReturnType<typeof vi.fn> };
}

function createMockEmailService(): IEmailService {
  return {
    sendEmail: vi.fn().mockResolvedValue({ success: true }),
    sendOrderRejectionEmail: vi.fn().mockResolvedValue({ success: true }),
  } as unknown as IEmailService;
}

describe('Backend Company Notification Emitters', () => {
  it('emits ORDER_ACCEPTED, ORDER_REJECTED, and CREDIT_HOLD_APPROVED via sendToCompany', async () => {
    const notifier = createMockNotifier();
    const emailService = createMockEmailService();

    const baseOrder = {
      id: 'ord-1',
      code: 'ORD-1001',
      status: OrderStatus.RECEIVED,
      companyId: 'comp-1',
      company: {
        companyName: 'Acme Logistics',
        contactPerson: 'Ops Lead',
        contactEmail: 'ops@acme.com',
      },
      amount: null,
      trip: null,
      distanceKm: 12,
      pickupAddress: 'Kochi',
      dropAddress: 'Thrissur',
      scheduledAt: new Date('2026-12-01T10:00:00Z'),
      deliveryOtp: null,
      fareConfirmedAt: null,
      fareAdjustmentNote: null,
    };

    const mockRepo = {
      findOrderById: vi.fn().mockResolvedValue(baseOrder),
      findOrderDetailsById: vi.fn().mockResolvedValue(baseOrder),
      estimateOrderClientCharge: vi.fn().mockResolvedValue(0),
      checkCompanyCredit: vi.fn().mockResolvedValue({ exceedsCredit: false, estimatedCharge: 1200, availableCredit: 0 }),
      reserveCompanyCredit: vi.fn().mockResolvedValue(undefined),
      acceptOrder: vi.fn().mockResolvedValue({
        toAcceptedJSON: () => ({
          id: 'ord-1',
          code: 'ORD-1001',
          status: OrderStatus.ACCEPTED,
          amount: 1200,
        }),
      }),
      rejectOrder: vi.fn().mockResolvedValue({
        toRejectedJSON: (emailDispatched: boolean) => ({
          id: 'ord-1',
          code: 'ORD-1001',
          status: OrderStatus.REJECTED,
          emailDispatched,
        }),
      }),
      decideCreditHoldOrder: vi.fn().mockResolvedValue({
        id: 'ord-held-1',
        code: 'ORD-HOLD-1',
        status: OrderStatus.ACCEPTED,
        isCreditHeld: false,
        creditHeldReason: null,
      }),
    } as unknown as IAdminOrdersRepository;

    const service = new AdminOrdersService(mockRepo, emailService, notifier);

    await service.acceptOrder('ord-1', { amount: 1200 });
    expect(notifier.sendToCompany).toHaveBeenCalledWith(
      expect.objectContaining({
        companyId: 'comp-1',
        type: 'ORDER_ACCEPTED',
      })
    );

    await service.rejectOrder('ord-1', { reason: 'No drivers available' });
    expect(notifier.sendToCompany).toHaveBeenCalledWith(
      expect.objectContaining({
        companyId: 'comp-1',
        type: 'ORDER_REJECTED',
      })
    );

    (mockRepo.findOrderById as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      ...baseOrder,
      id: 'ord-held-1',
      code: 'ORD-HOLD-1',
      status: OrderStatus.HELD_FOR_CREDIT_APPROVAL,
      amount: 5000,
    });
    await service.decideCreditHold('ord-held-1', { action: 'APPROVE', reason: 'VIP override' }, 'adm-1');
    expect(notifier.sendToCompany).toHaveBeenCalledWith(
      expect.objectContaining({
        companyId: 'comp-1',
        type: 'CREDIT_HOLD_APPROVED',
      })
    );
  });

  it('creates a company-level CREDIT_LIMIT_EXCEEDED notification in notifyCreditHoldAdmins', async () => {
    const createMany = vi.fn().mockResolvedValue({ count: 1 });
    const mockDb = {
      admin: { findMany: vi.fn().mockResolvedValue([]) },
      notification: { createMany },
    };

    await notifyCreditHoldAdmins(mockDb as never, 'comp-9', 'ORD-9001', 1500, 300);

    expect(createMany).toHaveBeenCalledWith({
      data: expect.arrayContaining([
        expect.objectContaining({
          userId: null,
          companyId: 'comp-9',
          type: 'CREDIT_LIMIT_EXCEEDED',
        }),
      ]),
    });
  });

  it('emits STATEMENT_PUBLISHED via sendToCompany when publishing a verified statement', async () => {
    const notifier = createMockNotifier();
    const emailService = createMockEmailService();

    const verifiedStatement = {
      id: 'stm-1',
      statementNumber: 'STM-2026-11-001',
      companyId: 'comp-1',
      month: '2026-11',
      status: 'VERIFIED',
      firstApproverAdminId: 'adm-1',
      verifierAdminId: 'adm-2',
      firstVerifiedAt: new Date('2026-11-26T10:00:00Z'),
      secondVerifiedAt: new Date('2026-11-26T11:00:00Z'),
      createdAt: new Date('2026-11-25T10:00:00Z'),
      updatedAt: new Date('2026-11-26T11:00:00Z'),
      totalTripAmount: 25000,
      company: {
        id: 'comp-1',
        companyName: 'Acme Logistics',
        contactPerson: 'Ops Lead',
        contactEmail: 'ops@acme.com',
      },
      lineItems: [],
    };

    const mockRepo = {
      findById: vi.fn().mockResolvedValue(verifiedStatement),
      updateStatus: vi.fn().mockResolvedValue({
        ...verifiedStatement,
        status: 'PUBLISHED',
        publishedAt: new Date('2026-11-27T10:00:00Z'),
      }),
    } as unknown as IAdminStatementsRepository;

    const service = new AdminStatementsService(
      mockRepo,
      emailService,
      undefined,
      undefined,
      undefined,
      notifier
    );

    await service.publishStatement('stm-1', 'adm-2', { notes: 'Ready' });

    expect(notifier.sendToCompany).toHaveBeenCalledWith(
      expect.objectContaining({
        companyId: 'comp-1',
        type: 'STATEMENT_PUBLISHED',
      })
    );
  });
});
