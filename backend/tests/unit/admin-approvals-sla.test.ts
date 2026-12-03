import { randomUUID } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import { ApprovalsService } from '@modules/admin-approvals/services/approvals.service';
import {
  ApprovalRequestRecord,
  ApprovalRequestType,
  ApprovalStatus,
  IApprovalEscalationNotifier,
  IApprovalsRepository,
} from '@modules/admin-approvals/types/approvals.types';
import { calculateOperatingDueAt, OperatingHoursConfig } from '@shared/utils/operating-hours.util';

const IST_CONFIG: OperatingHoursConfig = {
  startTime: '09:00',
  endTime: '21:00',
  timeZone: 'Asia/Kolkata',
};
const THREE_HOURS_MS = 180 * 60 * 1000;

describe('Approval Operating-Hours SLA & Escalation', () => {
  it('computes operating-hours due timestamps across same-day, overnight rollover, and after-hours creation', () => {
    // 10:00 IST -> 13:00 IST same day
    const morning = new Date('2026-11-29T04:30:00.000Z');
    expect(calculateOperatingDueAt(morning, THREE_HOURS_MS, IST_CONFIG).toISOString()).toBe(
      '2026-11-29T07:30:00.000Z',
    );

    // 19:30 IST -> 1.5h left today + 1.5h next day -> 10:30 IST next day
    const evening = new Date('2026-11-29T14:00:00.000Z');
    expect(calculateOperatingDueAt(evening, THREE_HOURS_MS, IST_CONFIG).toISOString()).toBe(
      '2026-11-30T05:00:00.000Z',
    );

    // 22:00 IST (after hours) -> starts 09:00 IST next day -> 12:00 IST next day
    const afterHours = new Date('2026-11-29T16:30:00.000Z');
    expect(calculateOperatingDueAt(afterHours, THREE_HOURS_MS, IST_CONFIG).toISOString()).toBe(
      '2026-11-30T06:30:00.000Z',
    );
  });

  it('escalates breached pending approvals atomically and notifies regional LEAD_HEAD once', async () => {
    const makerId = randomUUID();
    const leadHeadId = randomUUID();
    const breachedId = randomUUID();
    const freshId = randomUUID();

    // 09:30 IST creation; sweep at 13:00 IST (3.5 operating hours elapsed -> breached)
    const breachedCreatedAt = new Date('2026-11-29T04:00:00.000Z');
    // 11:30 IST creation; sweep at 13:00 IST (1.5 operating hours elapsed -> not breached)
    const freshCreatedAt = new Date('2026-11-29T06:00:00.000Z');
    const sweepNow = new Date('2026-11-29T07:30:00.000Z');

    const records: ApprovalRequestRecord[] = [
      {
        id: breachedId,
        requestType: ApprovalRequestType.COMPANY_CREDIT_LIMIT,
        targetType: 'COMPANY',
        targetId: randomUUID(),
        requestedById: makerId,
        requestedByName: 'Bharth Nair',
        targetName: 'Apex Motors',
        regionId: 'region-kochi',
        reviewedById: null,
        status: ApprovalStatus.PENDING,
        payloadJson: { creditLimit: 90000 },
        rejectionReason: null,
        reviewedAt: null,
        slaEscalatedAt: null,
        createdAt: breachedCreatedAt,
        updatedAt: breachedCreatedAt,
      },
      {
        id: freshId,
        requestType: ApprovalRequestType.COMPANY_CREDIT_LIMIT,
        targetType: 'COMPANY',
        targetId: randomUUID(),
        requestedById: makerId,
        requestedByName: 'Bharth Nair',
        targetName: 'Nova Fleet',
        regionId: 'region-kochi',
        reviewedById: null,
        status: ApprovalStatus.PENDING,
        payloadJson: { creditLimit: 50000 },
        rejectionReason: null,
        reviewedAt: null,
        slaEscalatedAt: null,
        createdAt: freshCreatedAt,
        updatedAt: freshCreatedAt,
      },
    ];

    const notifier: IApprovalEscalationNotifier = {
      sendToAdmin: vi.fn().mockResolvedValue({}),
    };

    const repository: IApprovalsRepository = {
      statementHasRegionAccess: vi.fn(),
      targetHasRegionAccess: vi.fn(),
      findById: vi.fn(),
      findAndCount: vi.fn(),
      create: vi.fn(),
      decide: vi.fn(),
      findPendingUnescalated: vi.fn().mockResolvedValue(records),
      markEscalatedAtomic: vi.fn().mockResolvedValue(true),
      findEscalationRecipients: vi.fn().mockResolvedValue([leadHeadId]),
    };

    const service = new ApprovalsService(repository, {
      notifier,
      operatingHours: IST_CONFIG,
      slaMinutes: 180,
      clock: () => sweepNow,
    });

    const result = await service.runEscalationSweep(sweepNow);

    expect(result).toEqual({ checkedCount: 2, escalatedCount: 1 });
    expect(repository.markEscalatedAtomic).toHaveBeenCalledTimes(1);
    expect(repository.markEscalatedAtomic).toHaveBeenCalledWith(breachedId, sweepNow);
    expect(repository.findEscalationRecipients).toHaveBeenCalledWith('region-kochi', makerId);
    expect(notifier.sendToAdmin).toHaveBeenCalledTimes(1);
    expect(notifier.sendToAdmin).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: leadHeadId,
        type: 'APPROVAL_SLA_ESCALATION',
        title: 'Approval SLA Breached',
      }),
    );
  });
});
