/**
 * ==============================================================================
 * Admin Concerns Service: Business Logic Layer
 * File: admin-concerns.service.ts (Full Dot Notation per agent.md)
 * Pure domain logic: orchestrates repository, calculates pagination, enforces state transitions
 * ==============================================================================
 */

import {
  IAdminConcernsService,
  IAdminConcernsRepository,
  AdminConcernsQueryDto,
  AdminConcernsListResultDto,
  ApproveConcernDto,
  RejectConcernDto,
  AdminConcernItemDto,
} from '../types/admin-concerns.types.js';
import { NotFoundError, BadRequestError } from '../../../shared/errors/app.error.js';
import {
  ITripActivityLogger,
  noopTripActivityLogger,
} from '@shared/ports/trip-activity-logger.port.js';

export class AdminConcernsService implements IAdminConcernsService {
  constructor(
    private readonly repository: IAdminConcernsRepository,
    private readonly activityLogger: ITripActivityLogger = noopTripActivityLogger,
  ) {}

  public async acknowledgeConcern(id: string, actorId: string, regionIds?: string[]): Promise<void> {
    if (!this.repository.acknowledgeConcern) throw new BadRequestError('Incident acknowledgement is unavailable.');
    await this.repository.acknowledgeConcern(id, actorId, regionIds);
  }

  public async getConcerns(query: AdminConcernsQueryDto): Promise<AdminConcernsListResultDto> {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.max(1, Math.min(100, Number(query.limit) || 10));

    const { items, total, summary } = await this.repository.findConcerns(query);

    const totalPages = Math.max(1, Math.ceil(total / limit));
    const hasNextPage = page < totalPages;
    const hasPreviousPage = page > 1;

    return {
      concerns: items,
      summary,
      pagination: {
        page,
        limit,
        total,
        totalPages,
        hasNextPage,
        hasPreviousPage,
      },
    };
  }

  public async approveConcern(
    id: string,
    dto: ApproveConcernDto,
    actorAdminId?: string,
  ): Promise<AdminConcernItemDto> {
    const existing = await this.repository.findConcernById(id);
    if (!existing) {
      throw new NotFoundError('Driver concern', id);
    }

    if (existing.status !== 'PENDING_REVIEW') {
      throw new BadRequestError(
        `Cannot approve concern in '${existing.status}' status. Only PENDING_REVIEW concerns can be approved.`
      );
    }

    const updated = await this.repository.approveConcern(id, dto.remark);
    await this.activityLogger.recordSafe({
      tripId: updated.tripId,
      eventType: 'CONCERN_APPROVED',
      actorType: actorAdminId ? 'ADMIN' : 'SYSTEM',
      actorUserId: actorAdminId ?? null,
      summary: `Concern approved (${updated.reason})`,
      reason: dto.remark ?? null,
      metadata: { concernId: updated.id, concernType: updated.type },
    });
    return updated;
  }

  public async rejectConcern(
    id: string,
    dto: RejectConcernDto,
    actorAdminId?: string,
  ): Promise<AdminConcernItemDto> {
    const existing = await this.repository.findConcernById(id);
    if (!existing) {
      throw new NotFoundError('Driver concern', id);
    }

    if (existing.status !== 'PENDING_REVIEW') {
      throw new BadRequestError(
        `Cannot reject concern in '${existing.status}' status. Only PENDING_REVIEW concerns can be rejected.`
      );
    }

    const updated = await this.repository.rejectConcern(id, dto.reason);
    await this.activityLogger.recordSafe({
      tripId: updated.tripId,
      eventType: 'CONCERN_REJECTED',
      actorType: actorAdminId ? 'ADMIN' : 'SYSTEM',
      actorUserId: actorAdminId ?? null,
      summary: `Concern rejected (${updated.reason})`,
      reason: dto.reason,
      metadata: { concernId: updated.id, concernType: updated.type },
    });
    return updated;
  }
}

