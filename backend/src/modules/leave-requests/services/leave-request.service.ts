import { AvailabilityResponseStatus, LeaveRequestStatus } from '@prisma/client';
import { BadRequestError, ForbiddenError, NotFoundError } from '@shared/errors/app.error.js';
import { logger } from '@shared/utils/logger.util.js';
import {
  calculateOperatingDueAt,
  calculateOperatingElapsedMs,
  getTomorrowIsoDate,
  isAtOrPastLocalTime,
  OperatingHoursConfig,
  toLocalIsoDate,
} from '@shared/utils/operating-hours.util.js';
import { INotificationService } from '@modules/notifications/index.js';
import { resolveRegionScope } from '@shared/utils/region-scope.util.js';
import {
  DriverCalendarData,
  EscalationSweepResult,
  EveningPromptResult,
  ILeaveRequestRepository,
  ILeaveRequestService,
  LeaveRequestRecord,
  ListLeaveRequestsQueryDto,
  MarkAvailableDto,
  PaginatedLeaveRequestsResponse,
  ReviewLeaveRequestDto,
  SetFirstWeekAvailabilityDto,
  StaffActorContext,
  SubmitLeaveRequestDto,
  TomorrowCalendarStatus,
} from '../types/leave-request.types.js';

export interface LeaveRequestServiceConfig {
  operatingHours: OperatingHoursConfig;
  escalationSlaMinutes: number;
  promptTime?: string;
  now?: () => Date;
}

const DEFAULT_CONFIG: LeaveRequestServiceConfig = {
  operatingHours: {
    startTime: '09:00',
    endTime: '21:00',
    timeZone: 'Asia/Kolkata',
  },
  escalationSlaMinutes: 180,
  promptTime: '18:00',
};

export class LeaveRequestService implements ILeaveRequestService {
  private readonly operatingHours: OperatingHoursConfig;
  private readonly escalationSlaMs: number;
  private readonly promptTime: string;
  private readonly clock: () => Date;

  constructor(
    private readonly repository: ILeaveRequestRepository,
    private readonly notificationService: INotificationService,
    config: Partial<LeaveRequestServiceConfig> = {},
  ) {
    this.operatingHours = config.operatingHours ?? DEFAULT_CONFIG.operatingHours;
    this.escalationSlaMs = (config.escalationSlaMinutes ?? DEFAULT_CONFIG.escalationSlaMinutes) * 60 * 1000;
    this.promptTime = config.promptTime ?? DEFAULT_CONFIG.promptTime ?? '18:00';
    this.clock = config.now ?? (() => new Date());
  }

  // read driver calendar dates and tomorrow prompt status
  async getDriverCalendar(driverId: string): Promise<DriverCalendarData> {
    const driver = await this.requireDriver(driverId);
    const now = this.clock();
    const todayIso = toLocalIsoDate(now, this.operatingHours.timeZone);
    const tomorrowIso = getTomorrowIsoDate(now, this.operatingHours.timeZone);

    const rows = await this.repository.findDriverCalendarRows(driverId, todayIso);
    const unavailableDates: string[] = [];
    const pendingLeaveDates: string[] = [];
    const rejectedLeaveDates: string[] = [];
    let tomorrowStatus: TomorrowCalendarStatus = 'NOT_MARKED';
    let tomorrowRow: LeaveRequestRecord | null = null;

    for (const row of rows) {
      if (row.responseStatus === AvailabilityResponseStatus.NO) {
        if (row.requestStatus === LeaveRequestStatus.APPROVED) {
          unavailableDates.push(row.forDate);
        } else if (row.requestStatus === LeaveRequestStatus.PENDING) {
          pendingLeaveDates.push(row.forDate);
        } else if (row.requestStatus === LeaveRequestStatus.REJECTED) {
          rejectedLeaveDates.push(row.forDate);
        }
      }

      if (row.forDate === tomorrowIso) {
        tomorrowStatus = this.toTomorrowStatus(row);
        tomorrowRow = row;
      }
    }

    const promptSentAt = tomorrowRow?.promptSentAt ?? null;
    const isPastPromptTime = isAtOrPastLocalTime(now, this.promptTime, this.operatingHours.timeZone);
    const shouldPrompt =
      tomorrowStatus === 'NOT_MARKED' && (promptSentAt !== null || isPastPromptTime);

    return {
      driverId: driver.id,
      driverCode: driver.driverCode,
      unavailableDates,
      pendingLeaveDates,
      rejectedLeaveDates,
      tomorrow: {
        forDate: tomorrowIso,
        status: tomorrowStatus,
        shouldPrompt,
        promptSentAt,
      },
    };
  }

  // driver taps YES for tomorrow (or target future date)
  async markDriverAvailable(driverId: string, dto: MarkAvailableDto): Promise<LeaveRequestRecord> {
    const driver = await this.requireActiveDriver(driverId);
    const targetDate = this.resolveTargetDate(dto.forDate);
    this.assertNotPastDate(targetDate);

    const existing = await this.repository.findByDriverAndDate(driver.id, targetDate);
    if (
      existing &&
      existing.responseStatus === AvailabilityResponseStatus.NO &&
      existing.requestStatus === LeaveRequestStatus.APPROVED
    ) {
      throw new BadRequestError('Approved leave cannot be overwritten by driver; contact HR or Admin');
    }

    return this.repository.upsertDriverAvailable(driver.id, targetDate);
  }

  // driver taps NO to submit a leave request
  async submitLeaveRequest(driverId: string, dto: SubmitLeaveRequestDto): Promise<LeaveRequestRecord> {
    const driver = await this.requireActiveDriver(driverId);
    const targetDate = this.resolveTargetDate(dto.forDate);
    this.assertNotPastDate(targetDate);

    const existing = await this.repository.findByDriverAndDate(driver.id, targetDate);
    if (
      existing &&
      existing.responseStatus === AvailabilityResponseStatus.NO &&
      (existing.requestStatus === LeaveRequestStatus.PENDING ||
        existing.requestStatus === LeaveRequestStatus.APPROVED)
    ) {
      return existing;
    }

    const record = await this.repository.upsertDriverLeaveRequest(driver.id, targetDate, dto.reason);
    await this.notifyStaffOfNewLeave(driver, record);
    return record;
  }

  // admin/HR sets initial first-week availability after activation (FR-401)
  async setFirstWeekAvailability(
    actor: StaffActorContext,
    dto: SetFirstWeekAvailabilityDto,
  ): Promise<LeaveRequestRecord[]> {
    const driver = await this.requireActiveDriver(dto.driverId);
    this.assertRegionalAccess(actor, driver.regionId);

    for (const entry of dto.entries) {
      this.assertNotPastDate(entry.forDate);
    }

    return this.repository.upsertFirstWeekAvailability(
      driver.id,
      actor.userId,
      dto.entries,
      this.clock(),
    );
  }

  // region-scoped leave desk listing
  async listLeaveRequests(
    actor: StaffActorContext,
    query: ListLeaveRequestsQueryDto,
  ): Promise<PaginatedLeaveRequestsResponse> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;

    const scope = resolveRegionScope(actor, query.regionId);
    if (scope.empty) {
      return {
        items: [],
        pagination: { page, limit, total: 0, totalPages: 0 },
      };
    }

    const { items, total } = await this.repository.findLeaveRequests({
      regionIds: scope.regionIds,
      status: query.status,
      forDate: query.forDate,
      driverId: query.driverId,
      escalatedOnly: query.escalatedOnly,
      skip: (page - 1) * limit,
      take: limit,
    });

    return {
      items: items.map(item => ({
        ...item,
        slaDueAt: item.requestStatus === LeaveRequestStatus.PENDING
          ? calculateOperatingDueAt(new Date(item.createdAt), this.escalationSlaMs, this.operatingHours).toISOString()
          : null,
      })),
      pagination: {
        page,
        limit,
        total,
        totalPages: total === 0 ? 0 : Math.ceil(total / limit),
      },
    };
  }

  // HR/Admin/Lead approves or rejects a pending leave request
  async reviewLeaveRequest(
    actor: StaffActorContext,
    id: string,
    dto: ReviewLeaveRequestDto,
  ): Promise<LeaveRequestRecord> {
    const existing = await this.repository.findById(id);
    if (!existing) {
      throw new NotFoundError('LeaveRequest', id);
    }

    this.assertRegionalAccess(actor, existing.driver?.regionId ?? null);

    if (existing.responseStatus !== AvailabilityResponseStatus.NO) {
      throw new BadRequestError('Only driver leave requests can be reviewed');
    }
    if (existing.requestStatus !== LeaveRequestStatus.PENDING) {
      throw new BadRequestError(`Leave request has already been ${existing.requestStatus.toLowerCase()}`);
    }

    const nextStatus =
      dto.action === 'APPROVE' ? LeaveRequestStatus.APPROVED : LeaveRequestStatus.REJECTED;

    const updated = await this.repository.reviewLeaveRequest(id, {
      requestStatus: nextStatus,
      reviewedByAdminId: actor.userId,
      reviewedAt: this.clock(),
      reviewReason: dto.reviewReason,
    });

    await this.notifyDriverOfReview(updated);
    return updated;
  }

  // 6 PM daily prompt job (Option B: prompt NOT_MARKED and first-week YES; skip approved off)
  async runEveningAvailabilityPrompt(now: Date = this.clock()): Promise<EveningPromptResult> {
    const forDate = getTomorrowIsoDate(now, this.operatingHours.timeZone);
    const { seededCount, candidates } = await this.repository.seedEveningPromptsForDate(forDate);

    if (candidates.length === 0) {
      return { forDate, seededCount, promptedCount: 0 };
    }

    const notMarked = candidates.filter((c) => c.responseStatus === AvailabilityResponseStatus.NOT_MARKED);
    const scheduledYes = candidates.filter((c) => c.responseStatus === AvailabilityResponseStatus.YES);

    if (notMarked.length > 0) {
      await this.notificationService.sendToDrivers(
        notMarked.map((c) => c.driverId),
        'Are you available tomorrow?',
        `Please confirm your availability for ${forDate}.`,
        {
          type: 'DAILY_AVAILABILITY_PROMPT',
          forDate,
          currentStatus: 'NOT_MARKED',
        },
        'DAILY_AVAILABILITY_PROMPT',
      );
    }

    if (scheduledYes.length > 0) {
      await this.notificationService.sendToDrivers(
        scheduledYes.map((c) => c.driverId),
        'Confirm tomorrow’s shift',
        `You are scheduled for ${forDate}. Are you still available?`,
        {
          type: 'DAILY_AVAILABILITY_PROMPT',
          forDate,
          currentStatus: 'YES',
        },
        'DAILY_AVAILABILITY_PROMPT',
      );
    }

    await this.repository.markPromptsSent(
      candidates.map((c) => c.id),
      now,
    );

    return {
      forDate,
      seededCount,
      promptedCount: candidates.length,
    };
  }

  // 3-hour operating-hours SLA escalation worker
  async runEscalationSweep(now: Date = this.clock()): Promise<EscalationSweepResult> {
    const pending = await this.repository.findPendingUnescalatedLeaves();
    let escalatedCount = 0;

    for (const leave of pending) {
      const elapsedMs = calculateOperatingElapsedMs(
        new Date(leave.createdAt),
        now,
        this.operatingHours,
      );

      if (elapsedMs < this.escalationSlaMs) continue;

      const claimed = await this.repository.markEscalatedAtomic(leave.id, now);
      if (!claimed) continue;

      escalatedCount += 1;
      await this.notifyLeadOfEscalation(leave);
    }

    return { checkedCount: pending.length, escalatedCount };
  }

  private async requireDriver(driverId: string) {
    const driver = await this.repository.findDriverIdentity(driverId);
    if (!driver) throw new NotFoundError('Driver', driverId);
    return driver;
  }

  private async requireActiveDriver(driverId: string) {
    const driver = await this.requireDriver(driverId);
    if (driver.status !== 'ACTIVE') {
      throw new BadRequestError('Driver must be active to manage availability');
    }
    return driver;
  }

  private resolveTargetDate(forDate?: string): string {
    return forDate ?? getTomorrowIsoDate(this.clock(), this.operatingHours.timeZone);
  }

  private assertNotPastDate(isoDate: string): void {
    const todayIso = toLocalIsoDate(this.clock(), this.operatingHours.timeZone);
    if (isoDate < todayIso) {
      throw new BadRequestError(`Date ${isoDate} cannot be in the past`);
    }
  }

  private assertRegionalAccess(actor: StaffActorContext, driverRegionId: string | null): void {
    if (actor.role === 'SUPER_ADMIN') return;
    if (!driverRegionId || !actor.regionIds.includes(driverRegionId)) {
      throw new ForbiddenError('You do not have access to drivers outside your assigned regions');
    }
  }

  private toTomorrowStatus(row: LeaveRequestRecord): TomorrowCalendarStatus {
    if (row.responseStatus === AvailabilityResponseStatus.YES) return 'YES';
    if (row.responseStatus === AvailabilityResponseStatus.NO) {
      if (row.requestStatus === LeaveRequestStatus.APPROVED) return 'UNAVAILABLE';
      if (row.requestStatus === LeaveRequestStatus.PENDING) return 'LEAVE_PENDING';
      return 'YES';
    }
    return 'NOT_MARKED';
  }

  private async notifyStaffOfNewLeave(
    driver: { id: string; driverCode: string; fullName: string; regionId: string | null },
    leave: LeaveRequestRecord,
  ): Promise<void> {
    try {
      const recipients = await this.repository.findStaffRecipientsByRolesAndRegion(
        ['HR', 'ADMIN'],
        driver.regionId,
      );
      await Promise.allSettled(
        recipients.map((userId) =>
          this.notificationService.sendToAdmin({
            userId,
            title: 'New Driver Leave Request',
            body: `${driver.fullName || driver.driverCode} requested leave for ${leave.forDate}.`,
            type: 'DRIVER_LEAVE_REQUESTED',
            data: {
              type: 'DRIVER_LEAVE_REQUESTED',
              leaveRequestId: leave.id,
              driverId: driver.id,
              forDate: leave.forDate,
            },
          }),
        ),
      );
    } catch (err) {
      logger.error({ err, leaveRequestId: leave.id }, 'Failed to notify staff of new leave request');
    }
  }

  private async notifyDriverOfReview(leave: LeaveRequestRecord): Promise<void> {
    const approved = leave.requestStatus === LeaveRequestStatus.APPROVED;
    const type = approved ? 'LEAVE_APPROVED' : 'LEAVE_REJECTED';
    const title = approved ? 'Leave Request Approved' : 'Leave Request Rejected';
    const reason = leave.reviewReason?.trim();
    const body = approved
      ? `Your leave for ${leave.forDate} has been approved.`
      : reason
        ? `Your leave request for ${leave.forDate} was rejected. You remain available for dispatch. Reason: ${reason}`
        : `Your leave request for ${leave.forDate} was rejected. You remain available for dispatch.`;

    try {
      await this.notificationService.sendToDriver({
        driverId: leave.driverId,
        title,
        body,
        type,
        data: {
          type,
          leaveRequestId: leave.id,
          forDate: leave.forDate,
          requestStatus: leave.requestStatus,
          ...(reason ? { reviewReason: reason } : {}),
        },
      });
    } catch (err) {
      logger.error({ err, leaveRequestId: leave.id }, 'Failed to notify driver of leave review');
    }
  }

  private async notifyLeadOfEscalation(leave: LeaveRequestRecord): Promise<void> {
    try {
      const recipients = await this.repository.findStaffRecipientsByRolesAndRegion(
        ['LEAD_HEAD'],
        leave.driver?.regionId ?? null,
      );
      const driverLabel = leave.driver?.fullName || leave.driver?.driverCode || leave.driverId;
      await Promise.allSettled(
        recipients.map((userId) =>
          this.notificationService.sendToAdmin({
            userId,
            title: 'Leave Request SLA Escalation',
            body: `Pending leave request for ${driverLabel} (${leave.forDate}) exceeded the 3-hour SLA.`,
            type: 'LEAVE_REQUEST_ESCALATED',
            data: {
              type: 'LEAVE_REQUEST_ESCALATED',
              leaveRequestId: leave.id,
              driverId: leave.driverId,
              forDate: leave.forDate,
            },
          }),
        ),
      );
    } catch (err) {
      logger.error({ err, leaveRequestId: leave.id }, 'Failed to send leave escalation alert');
    }
  }
}
