import { Request, Response } from 'express';
import { UnauthorizedError } from '@/shared/errors/app.error.js';
import { sendSuccess } from '@/shared/utils/response.util.js';
import {
  ILeaveRequestService,
  ListLeaveRequestsQueryDto,
  ReviewLeaveRequestDto,
  SetFirstWeekAvailabilityDto,
  StaffActorContext,
} from '../types/leave-request.types.js';

function getStaffActor(res: Response): StaffActorContext {
  const user = res.locals.user as { userId?: string; id?: string; sub?: string; role?: string; regionIds?: string[] } | undefined;
  const userId = user?.userId ?? user?.id ?? user?.sub;
  if (!userId || !user?.role) {
    throw new UnauthorizedError('Please sign in to continue.');
  }
  return {
    userId,
    role: user.role,
    regionIds: Array.isArray(user.regionIds) ? user.regionIds : [],
  };
}

export class LeaveRequestController {
  constructor(private readonly service: ILeaveRequestService) {}

  async list(req: Request, res: Response): Promise<void> {
    const actor = getStaffActor(res);
    const result = await this.service.listLeaveRequests(actor, req.query as unknown as ListLeaveRequestsQueryDto);
    sendSuccess(res, result);
  }

  async setFirstWeek(req: Request, res: Response): Promise<void> {
    const actor = getStaffActor(res);
    const result = await this.service.setFirstWeekAvailability(actor, req.body as SetFirstWeekAvailabilityDto);
    sendSuccess(res, { entries: result });
  }

  async review(req: Request, res: Response): Promise<void> {
    const actor = getStaffActor(res);
    const result = await this.service.reviewLeaveRequest(
      actor,
      req.params.id,
      req.body as ReviewLeaveRequestDto,
    );
    sendSuccess(res, result);
  }
}
