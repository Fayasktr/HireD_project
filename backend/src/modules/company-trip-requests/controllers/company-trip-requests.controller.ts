import { Request, Response, NextFunction } from 'express';
import { AppError, getUserFriendlyErrorMessage, UnauthorizedError } from '@/shared/errors/app.error.js';
import { sendError, sendSuccess } from '@/shared/utils/response.util.js';
import { CompanyTripRequestsService } from '../services/company-trip-requests.service.js';
import { CompanyTripRequestEntity, OrderStatus } from '../types/company-trip-requests.types.js';
import {
  presentTripRequestDetailItem,
  presentTripRequestListItem,
} from './company-trip-requests.presenter.js';

export class CompanyTripRequestsController {
  constructor(private readonly service: CompanyTripRequestsService) {}

  private toListItem(item: CompanyTripRequestEntity) {
    return presentTripRequestListItem(item);
  }

  private toDetailItem(item: CompanyTripRequestEntity) {
    return presentTripRequestDetailItem(item);
  }

  private getCompanyId(req: Request, res: Response): string {
    const companyId = res.locals.companyId || (req as any).company?.companyId;
    if (!companyId) throw new UnauthorizedError();
    return companyId;
  }

  private handleError(res: Response, error: unknown, next?: NextFunction, friendly = true): void {
    if (error instanceof AppError) {
      const msg = friendly ? getUserFriendlyErrorMessage(error) : error.message;
      sendError(res, error.errorCode, msg, error.statusCode, error.details);
      return;
    }
    if (next) {
      next(error);
      return;
    }
    const fallback = friendly
      ? 'Something went wrong on our side. Please try again shortly.'
      : 'Internal server error occurred.';
    sendError(res, 'INTERNAL_SERVER_ERROR', fallback, 500);
  }

  public async createTripRequest(req: Request, res: Response, next?: NextFunction): Promise<void> {
    try {
      const result = await this.service.createTripRequest(this.getCompanyId(req, res), req.body);
      sendSuccess(
        res,
        { tripRequest: result.toJSON(), order: result.toJSON() },
        'Your driver request has been sent. We will update you when a driver is assigned.',
        201
      );
    } catch (error) {
      this.handleError(res, error, next);
    }
  }

  public async listTripRequests(req: Request, res: Response, next?: NextFunction): Promise<void> {
    try {
      const result = await this.service.listTripRequests(this.getCompanyId(req, res), {
        ...(req.query as any),
        excludeDrafts: true,
      });
      sendSuccess(
        res,
        {
          tripRequests: result.items.map((item) => this.toListItem(item)),
          pagination: {
            total: result.total,
            page: result.page,
            limit: result.limit,
            totalPages: result.totalPages,
            statusCounts: result.statusCounts,
          },
        },
        'Your driver requests are ready.',
        200
      );
    } catch (error) {
      this.handleError(res, error, next);
    }
  }

  public async listActiveTrips(req: Request, res: Response, next?: NextFunction): Promise<void> {
    try {
      const activeTrips = await this.service.listActiveTrips(this.getCompanyId(req, res));
      sendSuccess(res, { activeTrips: activeTrips.map((item) => this.toDetailItem(item)) }, 'Your active trips are ready.', 200);
    } catch (error) {
      this.handleError(res, error, next);
    }
  }

  public async listDrafts(req: Request, res: Response, next?: NextFunction): Promise<void> {
    try {
      const result = await this.service.listTripRequests(this.getCompanyId(req, res), {
        ...(req.query as any),
        status: OrderStatus.DRAFT,
      });
      const items = result.items.map((item) => item.toJSON());
      sendSuccess(
        res,
        {
          drafts: items,
          tripRequests: items,
          pagination: { total: result.total, page: result.page, limit: result.limit, totalPages: result.totalPages },
        },
        'Your drafts are ready.',
        200
      );
    } catch (error) {
      this.handleError(res, error, next);
    }
  }

  public async getTripRequestById(req: Request, res: Response, next?: NextFunction): Promise<void> {
    try {
      const result = await this.service.getTripRequestById(this.getCompanyId(req, res), req.params.id);
      sendSuccess(res, { tripRequest: this.toDetailItem(result) }, 'Your driver request is ready.', 200);
    } catch (error) {
      this.handleError(res, error, next);
    }
  }

  public async updateTripRequest(req: Request, res: Response, next?: NextFunction): Promise<void> {
    try {
      const result = await this.service.updateTripRequest(this.getCompanyId(req, res), req.params.id, req.body);
      sendSuccess(res, { tripRequest: result.toJSON() }, 'Your driver request has been updated.', 200);
    } catch (error) {
      this.handleError(res, error, next);
    }
  }

  public async deleteTripRequest(req: Request, res: Response, next?: NextFunction): Promise<void> {
    try {
      const cancelled = await this.service.deleteTripRequest(this.getCompanyId(req, res), req.params.id);
      sendSuccess(
        res,
        { deleted: true, cancelled: true, tripRequest: cancelled.toJSON() },
        'Your driver request has been cancelled.',
        200
      );
    } catch (error) {
      this.handleError(res, error, next);
    }
  }

  public async getDraftById(req: Request, res: Response, next?: NextFunction): Promise<void> {
    try {
      const result = await this.service.getDraftById(this.getCompanyId(req, res), req.params.id);
      sendSuccess(res, { tripRequest: result.toJSON() }, 'Your draft is ready.', 200);
    } catch (error) {
      this.handleError(res, error, next);
    }
  }

  public async createDraft(req: Request, res: Response, next?: NextFunction): Promise<void> {
    try {
      const result = await this.service.createDraft(this.getCompanyId(req, res), req.body);
      sendSuccess(res, { tripRequest: result.toJSON() }, 'Your draft has been saved.', 201);
    } catch (error) {
      this.handleError(res, error, next);
    }
  }

  public async updateDraft(req: Request, res: Response, next?: NextFunction): Promise<void> {
    try {
      const result = await this.service.updateDraft(this.getCompanyId(req, res), req.params.id, req.body);
      sendSuccess(res, { tripRequest: result.toJSON() }, 'Your draft has been updated.', 200);
    } catch (error) {
      this.handleError(res, error, next);
    }
  }

  public async submitDraft(req: Request, res: Response, next?: NextFunction): Promise<void> {
    try {
      const result = await this.service.submitDraft(this.getCompanyId(req, res), req.params.id, req.body);
      sendSuccess(
        res,
        { tripRequest: result.toJSON() },
        'Your driver request has been sent. We will update you when a driver is assigned.',
        200
      );
    } catch (error) {
      this.handleError(res, error, next);
    }
  }

  public async deleteDraft(req: Request, res: Response, next?: NextFunction): Promise<void> {
    try {
      await this.service.deleteDraft(this.getCompanyId(req, res), req.params.id);
      sendSuccess(res, null, 'Your draft has been deleted.', 200);
    } catch (error) {
      this.handleError(res, error, next);
    }
  }

  public async trackOrder(req: Request, res: Response, next?: NextFunction): Promise<void> {
    try {
      const tracking = await this.service.trackOrder(this.getCompanyId(req, res), req.params.id);
      sendSuccess(res, { tracking }, 'Order tracking telemetry retrieved successfully.', 200);
    } catch (error) {
      this.handleError(res, error, next, false);
    }
  }

  public async getOrderDeliveryOtp(req: Request, res: Response, next?: NextFunction): Promise<void> {
    try {
      const result = await this.service.getOrderDeliveryOtp(this.getCompanyId(req, res), req.params.id);
      sendSuccess(res, result, 'Delivery OTP retrieved successfully.', 200);
    } catch (error) {
      this.handleError(res, error, next, false);
    }
  }

  public async cancelOrder(req: Request, res: Response, next?: NextFunction): Promise<void> {
    try {
      const result = await this.service.cancelOrder(this.getCompanyId(req, res), req.params.id, req.body);
      sendSuccess(res, result, 'Order cancelled successfully.', 200);
    } catch (error) {
      this.handleError(res, error, next, false);
    }
  }
}
