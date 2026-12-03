import { NextFunction, Request, Response } from 'express';
import { sendSuccess } from '@shared/utils/response.util';
import type { ITripLogsService, TripLogsActorContext } from '../types/trip-logs.types';

export class TripLogsController {
  constructor(private readonly service: ITripLogsService) {}

  private extractActor(req: Request, res: Response): TripLogsActorContext {
    const user = (req as any).admin ?? (req as any).user ?? (res.locals as any)?.user ?? {};
    return {
      id: user.id ?? user.sub,
      role: user.role,
      canViewPrices: user.canViewPrices,
      regionIds: Array.isArray(user.regionIds) ? user.regionIds : undefined,
    };
  }

  public async getTripTimeline(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const actor = this.extractActor(req, res);
      const result = await this.service.getTripTimeline(req.params.id, actor);
      sendSuccess(res, result);
    } catch (err) {
      next(err);
    }
  }
}
