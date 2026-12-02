import { NextFunction, Request, Response } from 'express';
import { AppError } from '../../../shared/errors/app.error.js';
import { sendError, sendSuccess } from '../../../shared/utils/response.util.js';
import { PriceChartsService } from '../services/price-charts.service.js';
import { EstimateClientFareQuery } from '../types/price-charts.types.js';

function parseOptionalQueryNumber(val: unknown): number | undefined {
  if (val === undefined || val === null || val === '') return undefined;
  const num = Number(val);
  return Number.isFinite(num) ? num : undefined;
}

export class PriceChartsController {
  constructor(private readonly service: PriceChartsService) {}

  private async execute(
    res: Response,
    next: NextFunction,
    action: () => Promise<unknown>,
    message: string,
    statusCode = 200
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
      'Client price chart retrieved successfully.'
    );

  upsertClientPriceChart = (req: Request, res: Response, next: NextFunction) => {
    const user = (req as any).user;
    const companyId = (req.params.id || req.body.companyId || null) as string | null;
    return this.execute(
      res,
      next,
      () => this.service.upsertClientPriceChart(companyId, req.body, user),
      'Price chart saved successfully.'
    );
  };

  getDriverPayoutChart = (_req: Request, res: Response, next: NextFunction) =>
    this.execute(
      res,
      next,
      () => this.service.getDriverPayoutChart(),
      'Driver payout chart retrieved successfully.'
    );

  upsertDriverPayoutChart = (req: Request, res: Response, next: NextFunction) => {
    const user = (req as any).user;
    return this.execute(
      res,
      next,
      () => this.service.upsertDriverPayoutChart(req.body, user),
      'Driver payout chart saved successfully.'
    );
  };

  getCompanyCreditStatus = (req: Request, res: Response, next: NextFunction) =>
    this.execute(
      res,
      next,
      () => this.service.getCompanyCreditStatus(req.params.id),
      'Company credit status retrieved successfully.'
    );

  updateCompanyCreditLimit = (req: Request, res: Response, next: NextFunction) => {
    const user = (req as any).user;
    return this.execute(
      res,
      next,
      () => this.service.updateCompanyCreditLimit(req.params.id, req.body.creditLimit, user),
      'Company credit limit updated successfully.'
    );
  };

  // B2B Partner Portal Endpoints
  getCompanyOwnPriceChart = (req: Request, res: Response, next: NextFunction) => {
    const companyId =
      (req as any).company?.companyId ??
      (req as any).company?.sub ??
      res.locals.companyId ??
      (req as any).user?.companyId;
    return this.execute(
      res,
      next,
      () => this.service.getClientPriceChart(companyId),
      'Price chart retrieved successfully.'
    );
  };

  estimateCompanyTripFare = (req: Request, res: Response, next: NextFunction) => {
    const companyId =
      res.locals.companyId ??
      (req as any).company?.companyId ??
      (req as any).company?.sub ??
      (req as any).user?.companyId;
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
      'Trip fare estimated successfully.'
    );
  };

  getCompanyOwnCreditStatus = (req: Request, res: Response, next: NextFunction) => {
    const companyId =
      (req as any).company?.companyId ??
      (req as any).company?.sub ??
      res.locals.companyId ??
      (req as any).user?.companyId;
    return this.execute(
      res,
      next,
      () => this.service.getCompanyCreditStatus(companyId),
      'Credit status retrieved successfully.'
    );
  };

  updateOutsourcedShare = (req: Request, res: Response, next: NextFunction) => {
    const user = (req as any).user;
    return this.execute(
      res,
      next,
      () => this.service.updateOutsourcedShare(req.params.id, req.body, user),
      'Outsourced driver share updated successfully.'
    );
  };

  recordStaffEvidence = (req: Request, res: Response, next: NextFunction) => {
    const user = (req as any).user;
    return this.execute(
      res,
      next,
      () => this.service.recordStaffEvidence(req.params.id, req.body, user),
      'Staff trip evidence recorded successfully.',
      201
    );
  };
}
