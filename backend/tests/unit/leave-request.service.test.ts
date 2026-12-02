import { describe, expect, it, vi } from 'vitest';
import { AvailabilityResponseStatus, LeaveRequestStatus, type PrismaClient } from '@prisma/client';
import { BadRequestError, ForbiddenError } from '../../src/shared/errors/app.error';
import { PrismaLeaveRequestRepository } from '@modules/leave-requests/repositories/leave-request.repository';
import { LeaveRequestService } from '../../src/modules/leave-requests/services/leave-request.service';
import {
  FirstWeekAvailabilityEntryDto,
  ILeaveRequestRepository,
  LeaveRequestRecord,
  PromptCandidate,
} from '../../src/modules/leave-requests/types/leave-request.types';
import { INotificationService } from '../../src/modules/notifications/index';

interface TestDriver {
  id: string;
  driverCode: string;
  fullName: string;
  status: string;
  regionId: string | null;
}

class InMemoryLeaveRequestRepository implements ILeaveRequestRepository {
  public drivers = new Map<string, TestDriver>();
  public rows = new Map<string, LeaveRequestRecord>();
  public staffByRoleRegion = new Map<string, string[]>();
  private seq = 1;

  private key(driverId: string, forDate: string) {
    return `${driverId}:${forDate}`;
  }

  private getByKey(driverId: string, forDate: string) {
    return [...this.rows.values()].find((r) => r.driverId === driverId && r.forDate === forDate) ?? null;
  }

  async findDriverIdentity(driverId: string) {
    return this.drivers.get(driverId) ?? null;
  }

  async findByDriverAndDate(driverId: string, forDate: string) {
    return this.getByKey(driverId, forDate);
  }

  async findById(id: string) {
    return this.rows.get(id) ?? null;
  }

  async findDriverCalendarRows(driverId: string, fromDate: string, checkInDate: string) {
    return [...this.rows.values()]
      .filter((r) => r.driverId === driverId && r.forDate >= fromDate)
      .filter((r) => r.forDate === checkInDate || r.responseStatus === AvailabilityResponseStatus.NO)
      .sort((a, b) => a.forDate.localeCompare(b.forDate));
  }

  async upsertDriverAvailable(driverId: string, forDate: string) {
    const existing = this.getByKey(driverId, forDate);
    const nowIso = new Date().toISOString();
    const driver = this.drivers.get(driverId);
    const row: LeaveRequestRecord = existing
      ? {
          ...existing,
          responseStatus: AvailabilityResponseStatus.YES,
          requestStatus: LeaveRequestStatus.APPROVED,
          updatedAt: nowIso,
        }
      : {
          id: `lr-${this.seq++}`,
          driverId,
          forDate,
          responseStatus: AvailabilityResponseStatus.YES,
          requestStatus: LeaveRequestStatus.APPROVED,
          reason: null,
          reviewedByAdminId: null,
          reviewedAt: null,
          reviewReason: null,
          promptSentAt: null,
          escalatedAt: null,
          createdAt: nowIso,
          updatedAt: nowIso,
          driver: driver
            ? {
                id: driver.id,
                driverCode: driver.driverCode,
                fullName: driver.fullName,
                phone: '+919999999999',
                regionId: driver.regionId,
                zone: null,
              }
            : undefined,
        };
    this.rows.set(row.id, row);
    return row;
  }

  async upsertDriverLeaveRequest(driverId: string, forDate: string, submittedAt: Date, reason?: string) {
    const existing = this.getByKey(driverId, forDate);
    if (existing?.responseStatus === AvailabilityResponseStatus.NO &&
      existing.requestStatus !== LeaveRequestStatus.REJECTED) {
      return { record: existing, submitted: false };
    }
    const nowIso = submittedAt.toISOString();
    const driver = this.drivers.get(driverId);
    const row: LeaveRequestRecord = existing
      ? {
          ...existing,
          responseStatus: AvailabilityResponseStatus.NO,
          requestStatus: LeaveRequestStatus.PENDING,
          reason: reason ?? null,
          reviewedByAdminId: null,
          reviewedAt: null,
          reviewReason: null,
          escalatedAt: null,
          createdAt: nowIso,
          updatedAt: nowIso,
        }
      : {
          id: `lr-${this.seq++}`,
          driverId,
          forDate,
          responseStatus: AvailabilityResponseStatus.NO,
          requestStatus: LeaveRequestStatus.PENDING,
          reason: reason ?? null,
          reviewedByAdminId: null,
          reviewedAt: null,
          reviewReason: null,
          promptSentAt: null,
          escalatedAt: null,
          createdAt: nowIso,
          updatedAt: nowIso,
          driver: driver
            ? {
                id: driver.id,
                driverCode: driver.driverCode,
                fullName: driver.fullName,
                phone: '+919999999999',
                regionId: driver.regionId,
                zone: null,
              }
            : undefined,
        };
    this.rows.set(row.id, row);
    return { record: row, submitted: true };
  }

  async upsertFirstWeekAvailability(
    driverId: string,
    adminId: string,
    entries: FirstWeekAvailabilityEntryDto[],
    now: Date,
  ) {
    for (const entry of entries) {
      const existing = this.getByKey(driverId, entry.forDate);
      if (
        existing &&
        existing.responseStatus === AvailabilityResponseStatus.NO &&
        existing.requestStatus === LeaveRequestStatus.PENDING
      ) {
        throw new BadRequestError(`Cannot overwrite pending leave request on ${entry.forDate}; review it first`);
      }
    }

    const driver = this.drivers.get(driverId);
    const out: LeaveRequestRecord[] = [];
    for (const entry of entries) {
      const existing = this.getByKey(driverId, entry.forDate);
      const responseStatus = entry.available
        ? AvailabilityResponseStatus.YES
        : AvailabilityResponseStatus.NO;
      const promptSentAt = entry.available ? null : now.toISOString();
      const row: LeaveRequestRecord = {
        id: existing?.id ?? `lr-${this.seq++}`,
        driverId,
        forDate: entry.forDate,
        responseStatus,
        requestStatus: LeaveRequestStatus.APPROVED,
        reason: null,
        reviewedByAdminId: adminId,
        reviewedAt: now.toISOString(),
        reviewReason: null,
        promptSentAt,
        escalatedAt: null,
        createdAt: existing?.createdAt ?? now.toISOString(),
        updatedAt: now.toISOString(),
        driver: driver
          ? {
              id: driver.id,
              driverCode: driver.driverCode,
              fullName: driver.fullName,
              phone: '+919999999999',
              regionId: driver.regionId,
              zone: null,
            }
          : undefined,
      };
      this.rows.set(row.id, row);
      out.push(row);
    }
    return out;
  }

  async findLeaveRequests(filter: {
    regionIds?: string[];
    status?: LeaveRequestStatus;
    forDate?: string;
    driverId?: string;
    escalatedOnly?: boolean;
    skip: number;
    take: number;
  }) {
    const filtered = [...this.rows.values()].filter((r) => {
      if (r.responseStatus !== AvailabilityResponseStatus.NO) return false;
      if (filter.status && r.requestStatus !== filter.status) return false;
      if (filter.forDate && r.forDate !== filter.forDate) return false;
      if (filter.driverId && r.driverId !== filter.driverId) return false;
      if (filter.escalatedOnly && !r.escalatedAt) return false;
      if (filter.regionIds !== undefined) {
        const reg = r.driver?.regionId ?? null;
        if (!reg || !filter.regionIds.includes(reg)) return false;
      }
      return true;
    });
    return {
      items: filtered.slice(filter.skip, filter.skip + filter.take),
      total: filtered.length,
    };
  }

  async reviewLeaveRequest(
    id: string,
    input: {
      requestStatus: LeaveRequestStatus;
      reviewedByAdminId: string;
      reviewedAt: Date;
      reviewReason?: string;
    },
  ) {
    const row = this.rows.get(id)!;
    const updated: LeaveRequestRecord = {
      ...row,
      requestStatus: input.requestStatus,
      reviewedByAdminId: input.reviewedByAdminId,
      reviewedAt: input.reviewedAt.toISOString(),
      reviewReason: input.reviewReason ?? null,
      updatedAt: input.reviewedAt.toISOString(),
    };
    this.rows.set(id, updated);
    return updated;
  }

  async seedEveningPromptsForDate(forDate: string) {
    let seededCount = 0;
    const activeDrivers = [...this.drivers.values()].filter((d) => d.status === 'ACTIVE');
    const nowIso = new Date().toISOString();

    for (const d of activeDrivers) {
      if (!this.getByKey(d.id, forDate)) {
        seededCount += 1;
        const row: LeaveRequestRecord = {
          id: `lr-${this.seq++}`,
          driverId: d.id,
          forDate,
          responseStatus: AvailabilityResponseStatus.NOT_MARKED,
          requestStatus: LeaveRequestStatus.PENDING,
          reason: null,
          reviewedByAdminId: null,
          reviewedAt: null,
          reviewReason: null,
          promptSentAt: null,
          escalatedAt: null,
          createdAt: nowIso,
          updatedAt: nowIso,
          driver: {
            id: d.id,
            driverCode: d.driverCode,
            fullName: d.fullName,
            phone: '+919999999999',
            regionId: d.regionId,
            zone: null,
          },
        };
        this.rows.set(row.id, row);
      }
    }

    const candidates: PromptCandidate[] = [...this.rows.values()]
      .filter(
        (r) =>
          r.forDate === forDate &&
          r.promptSentAt === null &&
          !(r.responseStatus === AvailabilityResponseStatus.NO && r.requestStatus === LeaveRequestStatus.APPROVED),
      )
      .map((r) => ({
        id: r.id,
        driverId: r.driverId,
        forDate: r.forDate,
        responseStatus: r.responseStatus,
      }));

    return { seededCount, candidates };
  }

  async markPromptsSent(ids: string[], sentAt: Date) {
    for (const id of ids) {
      const row = this.rows.get(id);
      if (row && !row.promptSentAt) {
        this.rows.set(id, { ...row, promptSentAt: sentAt.toISOString() });
      }
    }
  }

  async findPendingUnescalatedLeaves() {
    return [...this.rows.values()].filter(
      (r) =>
        r.responseStatus === AvailabilityResponseStatus.NO &&
        r.requestStatus === LeaveRequestStatus.PENDING &&
        r.escalatedAt === null,
    );
  }

  async markEscalatedAtomic(id: string, createdAt: string, escalatedAt: Date) {
    const row = this.rows.get(id);
    if (!row || row.createdAt !== createdAt || row.escalatedAt !== null || row.requestStatus !== LeaveRequestStatus.PENDING) {
      return false;
    }
    this.rows.set(id, { ...row, escalatedAt: escalatedAt.toISOString() });
    return true;
  }

  async findStaffRecipientsByRolesAndRegion(roles: string[], regionId: string | null) {
    const key = `${roles.join(',')}:${regionId ?? 'ALL'}`;
    return this.staffByRoleRegion.get(key) ?? [];
  }
}

function createMockNotifications() {
  return {
    sendToDriver: vi.fn().mockResolvedValue(true),
    sendToDrivers: vi.fn().mockResolvedValue(1),
    sendToCompany: vi.fn().mockResolvedValue(true),
    sendToAdmin: vi.fn().mockResolvedValue(true),
  } as unknown as INotificationService & {
    sendToDriver: ReturnType<typeof vi.fn>;
    sendToDrivers: ReturnType<typeof vi.fn>;
    sendToAdmin: ReturnType<typeof vi.fn>;
  };
}

it('writes the submission time when a seeded availability row becomes a leave request', async () => {
  const submittedAt = new Date('2026-11-23T14:30:00.000Z');
  const forDate = new Date('2026-11-24T00:00:00.000Z');
  const leaveRequest = {
    createMany: vi.fn().mockResolvedValue({ count: 0 }),
    updateMany: vi.fn().mockResolvedValue({ count: 1 }),
    findUniqueOrThrow: vi.fn().mockResolvedValue({ forDate, createdAt: submittedAt, updatedAt: submittedAt }),
  };
  const prisma = {
    $transaction: vi.fn((work: (tx: { leaveRequest: typeof leaveRequest }) => unknown) => work({ leaveRequest })),
  };
  const repo = new PrismaLeaveRequestRepository(prisma as unknown as PrismaClient);

  const result = await repo.upsertDriverLeaveRequest('drv-1', '2026-11-24', submittedAt, 'Fever');

  expect(leaveRequest.updateMany).toHaveBeenCalledWith({
    where: {
      driverId: 'drv-1',
      forDate,
      NOT: { responseStatus: 'NO', requestStatus: { in: ['PENDING', 'APPROVED'] } },
    },
    data: {
      responseStatus: 'NO',
      requestStatus: 'PENDING',
      reason: 'Fever',
      createdAt: submittedAt,
      reviewedByAdminId: null,
      reviewedAt: null,
      reviewReason: null,
      escalatedAt: null,
    },
  });
  expect(result.submitted).toBe(true);
});

describe('LeaveRequestService', () => {
  it('runs 6 PM prompt with Option B first-week overlap and prevents duplicate pushes on retry', async () => {
    const repo = new InMemoryLeaveRequestRepository();
    const notifications = createMockNotifications();
    // 2026-11-23 18:00 IST -> tomorrow is 2026-11-24
    const now = new Date('2026-11-23T12:30:00.000Z');
    const service = new LeaveRequestService(repo, notifications, { now: () => now });

    repo.drivers.set('drv-1', { id: 'drv-1', driverCode: 'DRV-1', fullName: 'A', status: 'ACTIVE', regionId: 'reg-1' });
    repo.drivers.set('drv-2', { id: 'drv-2', driverCode: 'DRV-2', fullName: 'B', status: 'ACTIVE', regionId: 'reg-1' });
    repo.drivers.set('drv-3', { id: 'drv-3', driverCode: 'DRV-3', fullName: 'C', status: 'ACTIVE', regionId: 'reg-1' });
    repo.drivers.set('drv-4', { id: 'drv-4', driverCode: 'DRV-4', fullName: 'D', status: 'SUSPENDED', regionId: 'reg-1' });

    // Admin sets first-week availability: drv-2 available, drv-3 off for 2026-11-24
    await service.setFirstWeekAvailability(
      { userId: 'adm-1', role: 'ADMIN', regionIds: ['reg-1'] },
      { driverId: 'drv-2', entries: [{ forDate: '2026-11-24', available: true }] },
    );
    await service.setFirstWeekAvailability(
      { userId: 'adm-1', role: 'ADMIN', regionIds: ['reg-1'] },
      { driverId: 'drv-3', entries: [{ forDate: '2026-11-24', available: false }] },
    );

    const firstRun = await service.runEveningAvailabilityPrompt(now);
    expect(firstRun).toEqual({ forDate: '2026-11-24', seededCount: 1, promptedCount: 2 });

    // drv-1 got NOT_MARKED prompt, drv-2 got YES confirmation prompt, drv-3 (off) & drv-4 (suspended) skipped
    expect(notifications.sendToDrivers).toHaveBeenCalledTimes(2);
    expect(notifications.sendToDrivers).toHaveBeenCalledWith(
      ['drv-1'],
      'Are you available tomorrow?',
      expect.stringContaining('2026-11-24'),
      { type: 'DAILY_AVAILABILITY_PROMPT', forDate: '2026-11-24', currentStatus: 'NOT_MARKED' },
      'DAILY_AVAILABILITY_PROMPT',
    );
    expect(notifications.sendToDrivers).toHaveBeenCalledWith(
      ['drv-2'],
      'Confirm tomorrow’s shift',
      expect.stringContaining('2026-11-24'),
      { type: 'DAILY_AVAILABILITY_PROMPT', forDate: '2026-11-24', currentStatus: 'YES' },
      'DAILY_AVAILABILITY_PROMPT',
    );

    // Re-running the same evening sends zero duplicate pushes
    const secondRun = await service.runEveningAvailabilityPrompt(now);
    expect(secondRun).toEqual({ forDate: '2026-11-24', seededCount: 0, promptedCount: 0 });
    expect(notifications.sendToDrivers).toHaveBeenCalledTimes(2);

    // If drv-3 (admin-marked off) tries to tap YES, rejected
    await expect(service.markDriverAvailable('drv-3', { forDate: '2026-11-24' })).rejects.toThrow(
      BadRequestError,
    );
  });

  it('allows driver NO on first-week available day, notifies HR/Admin, and blocks first-week overwrite of pending leave', async () => {
    const repo = new InMemoryLeaveRequestRepository();
    const notifications = createMockNotifications();
    const now = new Date('2026-11-23T12:30:00.000Z');
    const service = new LeaveRequestService(repo, notifications, { now: () => now });

    repo.drivers.set('drv-1', { id: 'drv-1', driverCode: 'DRV-1', fullName: 'Ravi', status: 'ACTIVE', regionId: 'reg-1' });
    repo.staffByRoleRegion.set('HR,ADMIN:reg-1', ['hr-1', 'adm-1']);

    await service.setFirstWeekAvailability(
      { userId: 'adm-1', role: 'ADMIN', regionIds: ['reg-1'] },
      { driverId: 'drv-1', entries: [{ forDate: '2026-11-24', available: true }] },
    );

    const leave = await service.submitLeaveRequest('drv-1', { forDate: '2026-11-24', reason: 'Fever' });
    expect(leave.responseStatus).toBe('NO');
    expect(leave.requestStatus).toBe('PENDING');
    expect(leave.reason).toBe('Fever');
    expect(notifications.sendToAdmin).toHaveBeenCalledTimes(2);

    // Admin cannot overwrite a pending leave request via first-week endpoint
    await expect(
      service.setFirstWeekAvailability(
        { userId: 'adm-1', role: 'ADMIN', regionIds: ['reg-1'] },
        { driverId: 'drv-1', entries: [{ forDate: '2026-11-24', available: true }] },
      ),
    ).rejects.toThrow(BadRequestError);
  });

  it('enforces regional isolation on list & review and sends FCM push to driver on decision', async () => {
    const repo = new InMemoryLeaveRequestRepository();
    const notifications = createMockNotifications();
    const now = new Date('2026-11-23T10:00:00.000Z');
    const service = new LeaveRequestService(repo, notifications, { now: () => now });

    repo.drivers.set('drv-r1', { id: 'drv-r1', driverCode: 'DRV-1', fullName: 'Kiran', status: 'ACTIVE', regionId: 'reg-1' });
    repo.drivers.set('drv-r2', { id: 'drv-r2', driverCode: 'DRV-2', fullName: 'Arun', status: 'ACTIVE', regionId: 'reg-2' });

    const leave1 = await service.submitLeaveRequest('drv-r1', { forDate: '2026-11-24' });
    const leave2 = await service.submitLeaveRequest('drv-r2', { forDate: '2026-11-24' });
    repo.rows.set(leave1.id, { ...leave1, createdAt: '2026-11-23T14:30:00.000Z' });

    // HR with no regions fails closed
    const emptyRes = await service.listLeaveRequests(
      { userId: 'hr-0', role: 'HR', regionIds: [] },
      {},
    );
    expect(emptyRes.items).toHaveLength(0);

    // HR in reg-1 sees only reg-1
    const reg1Res = await service.listLeaveRequests(
      { userId: 'hr-1', role: 'HR', regionIds: ['reg-1'] },
      {},
    );
    expect(reg1Res.items.map((i) => ({ id: i.id, slaDueAt: i.slaDueAt }))).toEqual([
      { id: leave1.id, slaDueAt: '2026-11-24T05:30:00.000Z' },
    ]);

    // HR in reg-1 cannot review reg-2 leave
    await expect(
      service.reviewLeaveRequest(
        { userId: 'hr-1', role: 'HR', regionIds: ['reg-1'] },
        leave2.id,
        { action: 'APPROVE' },
      ),
    ).rejects.toThrow(ForbiddenError);

    // SUPER_ADMIN sees both and can approve leave1
    const superRes = await service.listLeaveRequests(
      { userId: 'sa-1', role: 'SUPER_ADMIN', regionIds: [] },
      {},
    );
    expect(superRes.items).toHaveLength(2);

    const approved = await service.reviewLeaveRequest(
      { userId: 'hr-1', role: 'HR', regionIds: ['reg-1'] },
      leave1.id,
      { action: 'APPROVE', reviewReason: 'Approved' },
    );
    expect(approved.requestStatus).toBe('APPROVED');
    expect(approved.reviewedByAdminId).toBe('hr-1');
    expect(notifications.sendToDriver).toHaveBeenCalledWith(
      expect.objectContaining({ driverId: 'drv-r1', type: 'LEAVE_APPROVED' }),
    );

    // Re-reviewing an already approved leave fails with 400
    await expect(
      service.reviewLeaveRequest(
        { userId: 'hr-1', role: 'HR', regionIds: ['reg-1'] },
        leave1.id,
        { action: 'REJECT' },
      ),
    ).rejects.toThrow(BadRequestError);
  });

  it('includes rejection reason in driver notification when provided and omits it when absent', async () => {
    const repo = new InMemoryLeaveRequestRepository();
    const notifications = createMockNotifications();
    const now = new Date('2026-11-23T10:00:00.000Z');
    const service = new LeaveRequestService(repo, notifications, { now: () => now });

    repo.drivers.set('drv-1', { id: 'drv-1', driverCode: 'DRV-1', fullName: 'Kiran', status: 'ACTIVE', regionId: 'reg-1' });
    repo.drivers.set('drv-2', { id: 'drv-2', driverCode: 'DRV-2', fullName: 'Arun', status: 'ACTIVE', regionId: 'reg-1' });

    const leaveWithReason = await service.submitLeaveRequest('drv-1', { forDate: '2026-11-24' });
    const leaveWithoutReason = await service.submitLeaveRequest('drv-2', { forDate: '2026-11-24' });

    await service.reviewLeaveRequest(
      { userId: 'hr-1', role: 'HR', regionIds: ['reg-1'] },
      leaveWithReason.id,
      { action: 'REJECT', reviewReason: 'High demand tomorrow' },
    );

    expect(notifications.sendToDriver).toHaveBeenCalledWith({
      driverId: 'drv-1',
      title: 'Leave Request Rejected',
      body: 'Your leave request for 2026-11-24 was rejected. You remain available for dispatch. Reason: High demand tomorrow',
      type: 'LEAVE_REJECTED',
      data: {
        type: 'LEAVE_REJECTED',
        leaveRequestId: leaveWithReason.id,
        forDate: '2026-11-24',
        requestStatus: 'REJECTED',
        reviewReason: 'High demand tomorrow',
      },
    });

    await service.reviewLeaveRequest(
      { userId: 'hr-1', role: 'HR', regionIds: ['reg-1'] },
      leaveWithoutReason.id,
      { action: 'REJECT' },
    );

    expect(notifications.sendToDriver).toHaveBeenCalledWith({
      driverId: 'drv-2',
      title: 'Leave Request Rejected',
      body: 'Your leave request for 2026-11-24 was rejected. You remain available for dispatch.',
      type: 'LEAVE_REJECTED',
      data: {
        type: 'LEAVE_REJECTED',
        leaveRequestId: leaveWithoutReason.id,
        forDate: '2026-11-24',
        requestStatus: 'REJECTED',
      },
    });
  });

  it('escalates pending leaves only after 3 operating hours and notifies regional LEAD_HEAD once', async () => {
    const repo = new InMemoryLeaveRequestRepository();
    const notifications = createMockNotifications();
    const submittedAt = new Date('2026-11-23T14:30:00.000Z'); // 20:00 IST (1h left in day)
    let now = submittedAt;
    const service = new LeaveRequestService(repo, notifications, { now: () => now });

    repo.drivers.set('drv-1', { id: 'drv-1', driverCode: 'DRV-1', fullName: 'Manoj', status: 'ACTIVE', regionId: 'reg-1' });
    repo.staffByRoleRegion.set('LEAD_HEAD:reg-1', ['lead-1']);
    repo.staffByRoleRegion.set('HR,ADMIN:reg-1', ['hr-1']);

    await repo.seedEveningPromptsForDate('2026-11-24');
    const seeded = (await repo.findByDriverAndDate('drv-1', '2026-11-24'))!;
    repo.rows.set(seeded.id, { ...seeded, createdAt: '2026-11-23T08:30:00.000Z' });
    const leave = await service.submitLeaveRequest('drv-1', { forDate: '2026-11-24' });
    expect(leave).toMatchObject({ id: seeded.id, createdAt: submittedAt.toISOString() });
    now = new Date('2026-11-23T14:40:00.000Z');
    expect(await service.submitLeaveRequest('drv-1', { forDate: '2026-11-24' })).toEqual(leave);
    const list = await service.listLeaveRequests({ userId: 'hr-1', role: 'HR', regionIds: ['reg-1'] }, {});
    expect(list.items).toMatchObject([{ id: leave.id, slaDueAt: '2026-11-24T05:30:00.000Z' }]);
    expect(notifications.sendToAdmin).toHaveBeenCalledTimes(1);

    // Next morning 10:30 IST -> 1h + 1.5h = 2.5h operating time -> NOT escalated
    const earlySweep = await service.runEscalationSweep(new Date('2026-11-24T05:00:00.000Z'));
    expect(earlySweep).toEqual({ checkedCount: 1, escalatedCount: 0 });
    expect(notifications.sendToAdmin).not.toHaveBeenCalledWith(
      expect.objectContaining({ type: 'LEAVE_REQUEST_ESCALATED' }),
    );

    // Next morning 11:00 IST -> 1h + 2h = 3.0h operating time -> ESCALATED
    const dueSweep = await service.runEscalationSweep(new Date('2026-11-24T05:30:00.000Z'));
    expect(dueSweep).toEqual({ checkedCount: 1, escalatedCount: 1 });
    expect(notifications.sendToAdmin).toHaveBeenCalledWith(
      expect.objectContaining({ userId: 'lead-1', type: 'LEAVE_REQUEST_ESCALATED' }),
    );

    // Subsequent sweep does not re-escalate
    const repeatSweep = await service.runEscalationSweep(new Date('2026-11-24T06:00:00.000Z'));
    expect(repeatSweep).toEqual({ checkedCount: 0, escalatedCount: 0 });
  });

  it.each([
    ['2026-11-30T18:29:59.000Z', '18:00', '2026-12-01'],
    ['2026-11-30T18:30:00.000Z', '18:00', '2026-12-01'],
    ['2026-12-01T12:29:59.000Z', '18:00', '2026-12-01'],
    ['2026-12-01T12:30:00.000Z', '18:00', '2026-12-02'],
    ['2026-12-01T12:30:00.000Z', '19:15', '2026-12-01'],
    ['2026-12-01T13:45:00.000Z', '19:15', '2026-12-02'],
  ])('matches calendar and undated responses at %s with cutoff %s', async (timestamp, promptTime, forDate) => {
    const repo = new InMemoryLeaveRequestRepository();
    const now = new Date(timestamp);
    const service = new LeaveRequestService(repo, createMockNotifications(), { now: () => now, promptTime });
    repo.drivers.set('drv-1', { id: 'drv-1', driverCode: 'DRV-1', fullName: 'Ravi', status: 'ACTIVE', regionId: 'reg-1' });

    const calendar = await service.getDriverCalendar('drv-1');
    expect(calendar.tomorrow).toEqual({
      forDate,
      status: 'NOT_MARKED',
      shouldPrompt: true,
      promptSentAt: null,
    });

    const available = await service.markDriverAvailable('drv-1', {});
    expect(available).toMatchObject({ forDate, responseStatus: 'YES' });
    expect((await service.getDriverCalendar('drv-1')).tomorrow).toMatchObject({
      forDate,
      status: 'YES',
      shouldPrompt: false,
    });

    const leave = await service.submitLeaveRequest('drv-1', {});
    expect(leave).toMatchObject({ forDate, responseStatus: 'NO', requestStatus: 'PENDING' });
    const updatedCalendar = await service.getDriverCalendar('drv-1');
    expect(updatedCalendar.pendingLeaveDates).toEqual([forDate]);
    expect(updatedCalendar.tomorrow).toMatchObject({ forDate, status: 'LEAVE_PENDING', shouldPrompt: false });
  });

  it('keeps the evening prompt after midnight and honors an explicitly selected date', async () => {
    const repo = new InMemoryLeaveRequestRepository();
    const evening = new Date('2026-11-30T12:30:00.000Z');
    let now = evening;
    const service = new LeaveRequestService(repo, createMockNotifications(), { now: () => now });
    repo.drivers.set('drv-1', { id: 'drv-1', driverCode: 'DRV-1', fullName: 'Ravi', status: 'ACTIVE', regionId: 'reg-1' });
    await service.runEveningAvailabilityPrompt();

    now = new Date('2026-11-30T19:30:00.000Z');
    expect((await service.getDriverCalendar('drv-1')).tomorrow).toEqual({
      forDate: '2026-12-01',
      status: 'NOT_MARKED',
      shouldPrompt: true,
      promptSentAt: evening.toISOString(),
    });

    now = new Date('2026-12-01T12:30:00.000Z');
    const leave = await service.submitLeaveRequest('drv-1', { forDate: '2026-12-01' });
    expect(leave.forDate).toBe('2026-12-01');
    const calendar = await service.getDriverCalendar('drv-1');
    expect(calendar.pendingLeaveDates).toEqual(['2026-12-01']);
    expect(calendar.tomorrow).toEqual({
      forDate: '2026-12-02',
      status: 'NOT_MARKED',
      shouldPrompt: true,
      promptSentAt: null,
    });
  });
});
