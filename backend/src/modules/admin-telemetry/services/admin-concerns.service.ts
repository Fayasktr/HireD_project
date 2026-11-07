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

export class AdminConcernsService implements IAdminConcernsService {
  constructor(private readonly repository: IAdminConcernsRepository) {}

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

  public async approveConcern(id: string, dto: ApproveConcernDto): Promise<AdminConcernItemDto> {
    const existing = await this.repository.findConcernById(id);
    if (!existing) {
      throw new NotFoundError('Driver concern', id);
    }

    if (existing.status !== 'PENDING_REVIEW') {
      throw new BadRequestError(
        `Cannot approve concern in '${existing.status}' status. Only PENDING_REVIEW concerns can be approved.`
      );
    }

    return this.repository.approveConcern(id, dto.remark);
  }

  public async rejectConcern(id: string, dto: RejectConcernDto): Promise<AdminConcernItemDto> {
    const existing = await this.repository.findConcernById(id);
    if (!existing) {
      throw new NotFoundError('Driver concern', id);
    }

    if (existing.status !== 'PENDING_REVIEW') {
      throw new BadRequestError(
        `Cannot reject concern in '${existing.status}' status. Only PENDING_REVIEW concerns can be rejected.`
      );
    }

    return this.repository.rejectConcern(id, dto.reason);
  }
}

