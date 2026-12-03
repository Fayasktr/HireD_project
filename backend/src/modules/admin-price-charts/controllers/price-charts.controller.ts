import { NextFunction, Request, Response } from 'express';
import { AppError } from '../../../shared/errors/app.error';
import { sendError, sendSuccess } from '../../../shared/utils/response.util';
import { getRequestActor, getRequestCompanyId } from '../../../shared/utils/request-actor.util';
import { PriceChartsService } from '../services/price-charts.service';
import { EstimateClientFareQuery } from '../types/price-charts.types';
import { HTTP_STATUS } from '@shared/constants/http-status';
import { PRICE_CHARTS_MESSAGES } from '../constants/price-charts.constants';

function parseOptionalQueryNumber(val: unknown): number | undefined {
  if (val === undefined || val === null || val === '') return undefined;
  const num = Number(val);
  return Number.isFinite(num) ? num : undefined;
}

function getPriceChartActor(req: Request, res: Response) {
  const raw = getRequestActor(req, res);
  return {
    sub: raw?.sub ?? raw?.id ?? '',
    role: raw?.role ?? '',
    ...(raw?.id ? { id: raw.id } : {}),
    ...(raw?.regionIds ? { regionIds: raw.regionIds } : {}),
    ...(raw?.canViewPrices !== undefined ? { canViewPrices: raw.canViewPrices } : {}),
  };
}

export class PriceChartsController {
  constructor(private readonly service: PriceChartsService) {}

  private async execute(
    res: Response,
    next: NextFunction,
    action: () => Promise<unknown>,
    message: string,
    statusCode: number = HTTP_STATUS.OK
  ): Promise<void> {
    try {
      sendSuccess(res, await action(), message, statusCode);
    } catch (error) {
      if (error instanceof AppError) {
        sendError(res, error.errorCode, error.message, error.statusCode, error.details);
        return;
      }
      next(error);
    }
  }

  getClientPriceChart = (req: Request, res: Response, next: NextFunction) =>
    this.execute(
      res,
      next,
      () => this.service.getClientPriceChart(req.query.companyId as string | undefined),
      PRICE_CHARTS_MESSAGES.CLIENT_CHART_RETRIEVED
    );

  upsertClientPriceChart = (req: Request, res: Response, next: NextFunction) => {
    const user = getPriceChartActor(req, res);
    const companyId = (req.params.id || req.body.companyId || null) as string | null;
    return this.execute(
      res,
      next,
      () => this.service.upsertClientPriceChart(companyId, req.body, user),
      PRICE_CHARTS_MESSAGES.CLIENT_CHART_SAVED
    );
  };

  getDriverPayoutChart = (_req: Request, res: Response, next: NextFunction) =>
    this.execute(
      res,
      next,
      () => this.service.getDriverPayoutChart(),
      PRICE_CHARTS_MESSAGES.DRIVER_CHART_RETRIEVED
    );

  upsertDriverPayoutChart = (req: Request, res: Response, next: NextFunction) => {
    const user = getPriceChartActor(req, res);
    return this.execute(
      res,
      next,
      () => this.service.upsertDriverPayoutChart(req.body, user),
      PRICE_CHARTS_MESSAGES.DRIVER_CHART_SAVED
    );
  };

  getCompanyCreditStatus = (req: Request, res: Response, next: NextFunction) =>
    this.execute(
      res,
      next,
      () => this.service.getCompanyCreditStatus(req.params.id),
      PRICE_CHARTS_MESSAGES.COMPANY_CREDIT_RETRIEVED
    );

  updateCompanyCreditLimit = (req: Request, res: Response, next: NextFunction) => {
    const user = getPriceChartActor(req, res);
    return this.execute(
      res,
      next,
      () => this.service.updateCompanyCreditLimit(req.params.id, req.body.creditLimit, user),
      PRICE_CHARTS_MESSAGES.CREDIT_LIMIT_UPDATED
    );
  };

  // B2B Partner Portal Endpoints
  getCompanyOwnPriceChart = (req: Request, res: Response, next: NextFunction) => {
    const companyId = res.locals.companyId ?? getRequestCompanyId(req, res);
    return this.execute(
      res,
      next,
      () => this.service.getClientPriceChart(companyId),
      PRICE_CHARTS_MESSAGES.OWN_CHART_RETRIEVED
    );
  };

  estimateCompanyTripFare = (req: Request, res: Response, next: NextFunction) => {
    const companyId = res.locals.companyId ?? getRequestCompanyId(req, res);
    const query: EstimateClientFareQuery = {
      distanceKm: parseOptionalQueryNumber(req.query.distanceKm),
      pickupLat: parseOptionalQueryNumber(req.query.pickupLat),
      pickupLng: parseOptionalQueryNumber(req.query.pickupLng),
      dropLat: parseOptionalQueryNumber(req.query.dropLat),
      dropLng: parseOptionalQueryNumber(req.query.dropLng),
    };
    return this.execute(
      res,
      next,
      () => this.service.estimateCompanyTripFare(companyId, query),
      PRICE_CHARTS_MESSAGES.TRIP_FARE_ESTIMATED
    );
  };

  getCompanyOwnCreditStatus = (req: Request, res: Response, next: NextFunction) => {
    const companyId = res.locals.companyId ?? getRequestCompanyId(req, res);
    return this.execute(
      res,
      next,
      () => this.service.getCompanyCreditStatus(companyId),
      PRICE_CHARTS_MESSAGES.OWN_CREDIT_RETRIEVED
    );
  };

  updateOutsourcedShare = (req: Request, res: Response, next: NextFunction) => {
    const user = getPriceChartActor(req, res);
    return this.execute(
      res,
      next,
      () => this.service.updateOutsourcedShare(req.params.id, req.body, user),
      PRICE_CHARTS_MESSAGES.OUTSOURCED_SHARE_UPDATED
    );
  };

  recordStaffEvidence = (req: Request, res: Response, next: NextFunction) => {
    const user = getPriceChartActor(req, res);
    return this.execute(
      res,
      next,
      () => this.service.recordStaffEvidence(req.params.id, req.body, user),
      PRICE_CHARTS_MESSAGES.STAFF_EVIDENCE_RECORDED,
      HTTP_STATUS.CREATED
    );
  };
}
