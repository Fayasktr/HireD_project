import type { NextFunction, Request, Response } from 'express';
import { sendSuccess } from '@/shared/utils/response.util.js';
import type { AdminDashboardService } from '../services/admin-dashboard.service.js';
import type {
  DashboardActor,
  DashboardDateRegionQuery,
  DashboardTripsQuery,
} from '../types/admin-dashboard.types.js';

function getActor(req: Request, res: Response): DashboardActor {
  return ((req as unknown as { user?: DashboardActor }).user ?? res.locals.user) as DashboardActor;
}

export class AdminDashboardController {
  constructor(private readonly service: AdminDashboardService) {}

  public getOverview = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const actor = getActor(req, res);
      const query = req.query as unknown as DashboardDateRegionQuery;
      const data = await this.service.getOverview(actor, query);
      sendSuccess(res, data, 'Dashboard overview retrieved successfully.');
    } catch (err) {
      next(err);
    }
  };

  public getAlerts = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const actor = getActor(req, res);
      const query = req.query as unknown as DashboardDateRegionQuery;
      const data = await this.service.getAlerts(actor, query);
      sendSuccess(res, data, 'Dashboard alerts retrieved successfully.');
    } catch (err) {
      next(err);
    }
  };

  public getTrips = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const actor = getActor(req, res);
      const query = req.query as unknown as DashboardTripsQuery;
      const data = await this.service.getTrips(actor, query);
      sendSuccess(res, data, 'Dashboard trips retrieved successfully.');
    } catch (err) {
      next(err);
    }
  };

  public getDriverAvailability = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const actor = getActor(req, res);
      const query = req.query as unknown as DashboardDateRegionQuery;
      const data = await this.service.getDriverAvailability(actor, query);
      sendSuccess(res, data, 'Driver availability summary retrieved successfully.');
    } catch (err) {
      next(err);
    }
  };
}
