import { Request, Response, NextFunction } from 'express';
import { CompanyTripRequestsService } from '../services/company-trip-requests.service.js';
import { sendSuccess, sendError } from '../../../shared/utils/response.util.js';
import { AppError, UnauthorizedError } from '../../../shared/errors/app.error.js';

export class CompanyTripRequestsController {
  constructor(private readonly service: CompanyTripRequestsService) {}

  // get authenticated company id
  private getCompanyId(req: Request, res: Response): string {
    const companyId = res.locals.companyId || (req as any).company?.companyId;
    if (!companyId) {
      throw new UnauthorizedError('Company access token is required');
    }
    return companyId;
  }

  // create trip request
  public async createTripRequest(req: Request, res: Response, next?: NextFunction): Promise<void> {
    try {
      const companyId = this.getCompanyId(req, res);
      const result = await this.service.createTripRequest(companyId, req.body);

      sendSuccess(
        res,
        { tripRequest: result.toJSON() },
        'Trip request submitted successfully.',
        201
      );
    } catch (error) {
      if (error instanceof AppError) {
        sendError(res, error.errorCode, error.message, error.statusCode, error.details);
        return;
      }
      if (next) {
        next(error);
      } else {
        sendError(res, 'INTERNAL_SERVER_ERROR', 'Internal server error occurred.', 500);
      }
    }
  }

  // list trip requests for company
  public async listTripRequests(req: Request, res: Response, next?: NextFunction): Promise<void> {
    try {
      const companyId = this.getCompanyId(req, res);
      const result = await this.service.listTripRequests(companyId, req.query as any);

      sendSuccess(
        res,
        {
          tripRequests: result.items.map((item) => item.toJSON()),
          pagination: {
            total: result.total,
            page: result.page,
            limit: result.limit,
            totalPages: result.totalPages,
          },
        },
        'Trip requests retrieved successfully.',
        200
      );
    } catch (error) {
      if (error instanceof AppError) {
        sendError(res, error.errorCode, error.message, error.statusCode, error.details);
        return;
      }
      if (next) {
        next(error);
      } else {
        sendError(res, 'INTERNAL_SERVER_ERROR', 'Internal server error occurred.', 500);
      }
    }
  }

  // get trip request details
  public async getTripRequestById(req: Request, res: Response, next?: NextFunction): Promise<void> {
    try {
      const companyId = this.getCompanyId(req, res);
      const { id } = req.params;
      const result = await this.service.getTripRequestById(companyId, id);

      sendSuccess(
        res,
        { tripRequest: result.toJSON() },
        'Trip request retrieved successfully.',
        200
      );
    } catch (error) {
      if (error instanceof AppError) {
        sendError(res, error.errorCode, error.message, error.statusCode, error.details);
        return;
      }
      if (next) {
        next(error);
      } else {
        sendError(res, 'INTERNAL_SERVER_ERROR', 'Internal server error occurred.', 500);
      }
    }
  }
}
