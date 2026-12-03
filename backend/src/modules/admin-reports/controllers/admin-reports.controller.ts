/**
 * ==============================================================================
 * Admin Reports HTTP Controller (EPIC-17: ADM-040 to ADM-046)
 * File: src/modules/admin-reports/controllers/admin-reports.controller.ts
 * Translates HTTP requests, calls domain service, and formats standard JSON envelopes
 * ==============================================================================
 */

import { AdminRole } from '@prisma/client';
import { Request, Response, NextFunction } from 'express';
import { hasPriceVisibility } from '@shared/constants/staff-roles';
import { resolveRegionScope } from '@shared/utils/region-scope.util';
import { HTTP_STATUS } from '@shared/constants/http-status';
import { ADMIN_REPORTS_MESSAGES } from '../constants/admin-reports.constants';
import {
  IAdminReportsController,
  IAdminReportsService,
} from '../types/admin-reports.types';
import { sendSuccess } from '../../../shared/utils/response.util';

export class AdminReportsController implements IAdminReportsController {
  constructor(private readonly service: IAdminReportsService) {}

  private operationalQuery(req: Request, res: Response) {
    const actor = res.locals.user ?? (req as Request & { user?: typeof res.locals.user }).user;
    if (actor?.role !== AdminRole.OPERATIONS_EXECUTIVE) return req.query;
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
      sendSuccess(res, result, ADMIN_REPORTS_MESSAGES.BILLING_ISSUES_FETCHED, HTTP_STATUS.OK);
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
      sendSuccess(res, result, ADMIN_REPORTS_MESSAGES.DRIVER_DELAYS_FETCHED, HTTP_STATUS.OK);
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
      sendSuccess(res, result, ADMIN_REPORTS_MESSAGES.CLIENT_PERFORMANCE_FETCHED, HTTP_STATUS.OK);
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
      sendSuccess(res, result, ADMIN_REPORTS_MESSAGES.DRIVER_PAYOUTS_FETCHED, HTTP_STATUS.OK);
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
      sendSuccess(res, result, ADMIN_REPORTS_MESSAGES.TRIPS_SUMMARY_FETCHED, HTTP_STATUS.OK);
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
      sendSuccess(res, result, ADMIN_REPORTS_MESSAGES.ORDERS_SUMMARY_FETCHED, HTTP_STATUS.OK);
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
      sendSuccess(res, result, ADMIN_REPORTS_MESSAGES.DRIVER_WORK_ACTIVITY_FETCHED, HTTP_STATUS.OK);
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
      sendSuccess(res, result, ADMIN_REPORTS_MESSAGES.REVENUE_SUMMARY_FETCHED, HTTP_STATUS.OK);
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
      sendSuccess(res, result, ADMIN_REPORTS_MESSAGES.DRIVER_PAYOUT_BREAKDOWN_FETCHED, HTTP_STATUS.OK);
    } catch (error) {
      next(error);
    }
  }
}
