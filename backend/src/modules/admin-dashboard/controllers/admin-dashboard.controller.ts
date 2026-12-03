import type { NextFunction, Request, Response } from 'express';
import { sendSuccess } from '@shared/utils/response.util';
import type { AdminDashboardService } from '../services/admin-dashboard.service';
import { HTTP_STATUS } from '@shared/constants/http-status';
import { ADMIN_DASHBOARD_MESSAGES } from '../constants/admin-dashboard.constants';
import type {
  DashboardActor,
  DashboardDateRegionQuery,
  DashboardTripsQuery,
} from '../types/admin-dashboard.types';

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
      sendSuccess(res, data, ADMIN_DASHBOARD_MESSAGES.OVERVIEW_RETRIEVED, HTTP_STATUS.OK);
    } catch (err) {
      next(err);
    }
  };

  public getAlerts = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const actor = getActor(req, res);
      const query = req.query as unknown as DashboardDateRegionQuery;
      const data = await this.service.getAlerts(actor, query);
      sendSuccess(res, data, ADMIN_DASHBOARD_MESSAGES.ALERTS_RETRIEVED, HTTP_STATUS.OK);
    } catch (err) {
      next(err);
    }
  };

  public getTrips = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const actor = getActor(req, res);
      const query = req.query as unknown as DashboardTripsQuery;
      const data = await this.service.getTrips(actor, query);
      sendSuccess(res, data, ADMIN_DASHBOARD_MESSAGES.TRIPS_RETRIEVED, HTTP_STATUS.OK);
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
      sendSuccess(res, data, ADMIN_DASHBOARD_MESSAGES.DRIVER_AVAILABILITY_RETRIEVED, HTTP_STATUS.OK);
    } catch (err) {
      next(err);
    }
  };
}
