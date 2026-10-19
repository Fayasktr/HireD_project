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
        {
          tripRequest: result.toJSON(),
          order: result.toJSON(),
        },
        'Order submitted successfully.',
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
          orders: result.items.map((item) => item.toJSON()),
          tripRequests: result.items.map((item) => item.toJSON()),
          pagination: {
            total: result.total,
            page: result.page,
            limit: result.limit,
            totalPages: result.totalPages,
          },
        },
        'Orders retrieved successfully.',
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

  // create draft
  public async createDraft(req: Request, res: Response, next?: NextFunction): Promise<void> {
    try {
      const companyId = this.getCompanyId(req, res);
      const result = await this.service.createDraft(companyId, req.body);

      sendSuccess(
        res,
        { tripRequest: result.toJSON() },
        'Draft trip request created successfully.',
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

  // update draft
  public async updateDraft(req: Request, res: Response, next?: NextFunction): Promise<void> {
    try {
      const companyId = this.getCompanyId(req, res);
      const { id } = req.params;
      const result = await this.service.updateDraft(companyId, id, req.body);

      sendSuccess(
        res,
        { tripRequest: result.toJSON() },
        'Draft trip request updated successfully.',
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

  // submit draft
  public async submitDraft(req: Request, res: Response, next?: NextFunction): Promise<void> {
    try {
      const companyId = this.getCompanyId(req, res);
      const { id } = req.params;
      const result = await this.service.submitDraft(companyId, id, req.body);

      sendSuccess(
        res,
        { tripRequest: result.toJSON() },
        'Trip request submitted successfully.',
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

  // delete draft
  public async deleteDraft(req: Request, res: Response, next?: NextFunction): Promise<void> {
    try {
      const companyId = this.getCompanyId(req, res);
      const { id } = req.params;
      await this.service.deleteDraft(companyId, id);

      sendSuccess(
        res,
        null,
        'Draft trip request deleted successfully.',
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

  // track order live stepper and telemetry
  public async trackOrder(req: Request, res: Response, next?: NextFunction): Promise<void> {
    try {
      const companyId = this.getCompanyId(req, res);
      const { id } = req.params;
      const tracking = await this.service.trackOrder(companyId, id);

      sendSuccess(
        res,
        { tracking },
        'Order tracking telemetry retrieved successfully.',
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

  // retrieve 4-digit delivery OTP for active in-transit order (CMP-007 / US-057)
  public async getOrderDeliveryOtp(req: Request, res: Response, next?: NextFunction): Promise<void> {
    try {
      const companyId = this.getCompanyId(req, res);
      const { id } = req.params;
      const result = await this.service.getOrderDeliveryOtp(companyId, id);

      sendSuccess(
        res,
        result,
        'Delivery OTP retrieved successfully.',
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

  // cancel order with tiered fee calculation (CMP-008 / US-064)
  public async cancelOrder(req: Request, res: Response, next?: NextFunction): Promise<void> {
    try {
      const companyId = this.getCompanyId(req, res);
      const { id } = req.params;
      const result = await this.service.cancelOrder(companyId, id, req.body);

      sendSuccess(
        res,
        result,
        'Order cancelled successfully.',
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




