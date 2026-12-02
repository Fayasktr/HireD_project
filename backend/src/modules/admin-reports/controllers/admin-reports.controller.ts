/**
 * ==============================================================================
 * Admin Reports HTTP Controller (EPIC-17: ADM-040 to ADM-046)
 * File: src/modules/admin-reports/controllers/admin-reports.controller.ts
 * Translates HTTP requests, calls domain service, and formats standard JSON envelopes
 * ==============================================================================
 */

import { Request, Response, NextFunction } from 'express';
import { hasPriceVisibility } from '@shared/constants/staff-roles.js';
import { resolveRegionScope } from '@shared/utils/region-scope.util.js';
import {
  IAdminReportsController,
  IAdminReportsService,
} from '../types/admin-reports.types.js';
import { sendSuccess } from '../../../shared/utils/response.util.js';

export class AdminReportsController implements IAdminReportsController {
  constructor(private readonly service: IAdminReportsService) {}

  private operationalQuery(req: Request, res: Response) {
    const actor = res.locals.user ?? (req as Request & { user?: typeof res.locals.user }).user;
    if (actor?.role !== 'OPERATIONS_EXECUTIVE') return req.query;
    return {
      ...req.query,
      regionIds: resolveRegionScope(actor).regionIds,
      includePrices: hasPriceVisibility(actor),
    };
  }

  /**
   * GET /api/v1/admin/reports/billing-issues
   * ADM-040 (US-089)
   */
  public async getBillingIssues(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await this.service.getBillingIssuesReport(req.query as any);
      sendSuccess(res, result, 'Billing issues report fetched successfully', 200);
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/v1/admin/reports/driver-delays
   * ADM-041 (US-090)
   */
  public async getDriverDelays(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await this.service.getDriverDelaysReport(this.operationalQuery(req, res) as any);
      sendSuccess(res, result, 'Driver delays report fetched successfully', 200);
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/v1/admin/reports/client-performance
   * ADM-042 (US-091)
   */
  public async getClientPerformance(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await this.service.getClientPerformanceReport(this.operationalQuery(req, res) as any);
      sendSuccess(res, result, 'Client performance report fetched successfully', 200);
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/v1/admin/reports/driver-payouts
   * ADM-043 (US-092)
   */
  public async getDriverPayouts(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await this.service.getDriverPayoutsReport(req.query as any);
      sendSuccess(res, result, 'Driver payouts report fetched successfully', 200);
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/v1/admin/reports/trips-summary
   * ADM-044 (US-093)
   */
  public async getTripsSummary(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await this.service.getTripsSummaryReport(this.operationalQuery(req, res) as any);
      sendSuccess(res, result, 'Trips summary dashboard metrics fetched successfully', 200);
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/v1/admin/reports/orders-summary
   * ADM-045 (US-094)
   */
  public async getOrdersSummary(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await this.service.getOrdersSummaryReport(this.operationalQuery(req, res) as any);
      sendSuccess(res, result, 'Orders summary report fetched successfully', 200);
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/v1/admin/reports/driver-work-activity
   * ADM-046 (US-095)
   */
  public async getDriverWorkActivity(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await this.service.getDriverWorkActivityReport(this.operationalQuery(req, res) as any);
      sendSuccess(res, result, 'Driver work activity report fetched successfully', 200);
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/v1/staff/reports/revenue-summary
   */
  public async getRevenueSummary(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await this.service.getRevenueSummaryReport(req.query as any);
      sendSuccess(res, result, 'Revenue summary report fetched successfully', 200);
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/v1/staff/reports/driver-payouts/:driverId/trips
   */
  public async getDriverPayoutTrips(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await this.service.getDriverPayoutTrips({
        ...(req.query as any),
        driverId: req.params.driverId,
      });
      sendSuccess(res, result, 'Driver payout trip breakdown fetched successfully', 200);
    } catch (error) {
      next(error);
    }
  }
}
