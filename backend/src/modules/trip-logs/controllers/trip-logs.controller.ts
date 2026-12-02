import { NextFunction, Request, Response } from 'express';
import { sendSuccess } from '@/shared/utils/response.util.js';
import type {
  ITripLogsService,
  TripLogsActorContext,
  TripLogsQueryDto,
} from '../types/trip-logs.types.js';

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

  public async listTripLogs(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const actor = this.extractActor(req, res);
      const result = await this.service.listLogs(req.query as unknown as TripLogsQueryDto, actor);
      sendSuccess(res, result);
    } catch (err) {
      next(err);
    }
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

  public async exportTripLogsCsv(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const actor = this.extractActor(req, res);
      const csv = await this.service.exportLogsCsv(req.query as unknown as TripLogsQueryDto, actor);
      const dateStr = new Date().toISOString().slice(0, 10);
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="trip-logs-${dateStr}.csv"`);
      res.status(200).send(csv);
    } catch (err) {
      next(err);
    }
  }
}
