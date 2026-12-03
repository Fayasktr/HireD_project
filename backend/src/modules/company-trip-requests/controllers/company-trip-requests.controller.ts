import { Request, Response, NextFunction } from 'express';
import { AppError, ERROR_MESSAGES, getUserFriendlyErrorMessage, UnauthorizedError } from '@shared/errors/app.error';
import { sendError, sendSuccess } from '@shared/utils/response.util';
import { CompanyTripRequestsService } from '../services/company-trip-requests.service';
import { CompanyTripRequestEntity, OrderStatus } from '../types/company-trip-requests.types';
import { ERROR_CODES } from '@shared/constants/error-codes';
import { HTTP_STATUS } from '@shared/constants/http-status';
import { COMPANY_TRIP_REQUEST_MESSAGES } from '../constants/company-trip-requests.constants';
import {
  presentTripRequestDetailItem,
  presentTripRequestListItem,
} from './company-trip-requests.presenter';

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
      ? ERROR_MESSAGES.INTERNAL_SERVER_ERROR
      : 'Internal server error occurred.';
    sendError(res, ERROR_CODES.INTERNAL_SERVER_ERROR, fallback, HTTP_STATUS.INTERNAL_SERVER_ERROR);
  }

  public async createTripRequest(req: Request, res: Response, next?: NextFunction): Promise<void> {
    try {
      const result = await this.service.createTripRequest(this.getCompanyId(req, res), req.body);
      sendSuccess(
        res,
        { tripRequest: result.toJSON(), order: result.toJSON() },
        COMPANY_TRIP_REQUEST_MESSAGES.CREATED,
        HTTP_STATUS.CREATED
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
        COMPANY_TRIP_REQUEST_MESSAGES.LIST_RETRIEVED,
        HTTP_STATUS.OK
      );
    } catch (error) {
      this.handleError(res, error, next);
    }
  }

  public async listActiveTrips(req: Request, res: Response, next?: NextFunction): Promise<void> {
    try {
      const activeTrips = await this.service.listActiveTrips(this.getCompanyId(req, res));
      sendSuccess(res, { activeTrips: activeTrips.map((item) => this.toDetailItem(item)) }, COMPANY_TRIP_REQUEST_MESSAGES.ACTIVE_TRIPS_RETRIEVED, HTTP_STATUS.OK);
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
        COMPANY_TRIP_REQUEST_MESSAGES.DRAFTS_RETRIEVED,
        HTTP_STATUS.OK
      );
    } catch (error) {
      this.handleError(res, error, next);
    }
  }

  public async getTripRequestById(req: Request, res: Response, next?: NextFunction): Promise<void> {
    try {
      const result = await this.service.getTripRequestById(this.getCompanyId(req, res), req.params.id);
      sendSuccess(res, { tripRequest: this.toDetailItem(result) }, COMPANY_TRIP_REQUEST_MESSAGES.DETAIL_RETRIEVED, HTTP_STATUS.OK);
    } catch (error) {
      this.handleError(res, error, next);
    }
  }

  public async updateTripRequest(req: Request, res: Response, next?: NextFunction): Promise<void> {
    try {
      const result = await this.service.updateTripRequest(this.getCompanyId(req, res), req.params.id, req.body);
      sendSuccess(res, { tripRequest: result.toJSON() }, COMPANY_TRIP_REQUEST_MESSAGES.UPDATED, HTTP_STATUS.OK);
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
        COMPANY_TRIP_REQUEST_MESSAGES.CANCELLED,
        HTTP_STATUS.OK
      );
    } catch (error) {
      this.handleError(res, error, next);
    }
  }

  public async getDraftById(req: Request, res: Response, next?: NextFunction): Promise<void> {
    try {
      const result = await this.service.getDraftById(this.getCompanyId(req, res), req.params.id);
      sendSuccess(res, { tripRequest: result.toJSON() }, COMPANY_TRIP_REQUEST_MESSAGES.DRAFT_RETRIEVED, HTTP_STATUS.OK);
    } catch (error) {
      this.handleError(res, error, next);
    }
  }

  public async createDraft(req: Request, res: Response, next?: NextFunction): Promise<void> {
    try {
      const result = await this.service.createDraft(this.getCompanyId(req, res), req.body);
      sendSuccess(res, { tripRequest: result.toJSON() }, COMPANY_TRIP_REQUEST_MESSAGES.DRAFT_SAVED, HTTP_STATUS.CREATED);
    } catch (error) {
      this.handleError(res, error, next);
    }
  }

  public async updateDraft(req: Request, res: Response, next?: NextFunction): Promise<void> {
    try {
      const result = await this.service.updateDraft(this.getCompanyId(req, res), req.params.id, req.body);
      sendSuccess(res, { tripRequest: result.toJSON() }, COMPANY_TRIP_REQUEST_MESSAGES.DRAFT_UPDATED, HTTP_STATUS.OK);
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
        COMPANY_TRIP_REQUEST_MESSAGES.DRAFT_SUBMITTED,
        HTTP_STATUS.OK
      );
    } catch (error) {
      this.handleError(res, error, next);
    }
  }

  public async deleteDraft(req: Request, res: Response, next?: NextFunction): Promise<void> {
    try {
      await this.service.deleteDraft(this.getCompanyId(req, res), req.params.id);
      sendSuccess(res, null, COMPANY_TRIP_REQUEST_MESSAGES.DRAFT_DELETED, HTTP_STATUS.OK);
    } catch (error) {
      this.handleError(res, error, next);
    }
  }

  public async trackOrder(req: Request, res: Response, next?: NextFunction): Promise<void> {
    try {
      const tracking = await this.service.trackOrder(this.getCompanyId(req, res), req.params.id);
      sendSuccess(res, { tracking }, COMPANY_TRIP_REQUEST_MESSAGES.TRACKING_RETRIEVED, HTTP_STATUS.OK);
    } catch (error) {
      this.handleError(res, error, next, false);
    }
  }

  public async getOrderDeliveryOtp(req: Request, res: Response, next?: NextFunction): Promise<void> {
    try {
      const result = await this.service.getOrderDeliveryOtp(this.getCompanyId(req, res), req.params.id);
      sendSuccess(res, result, COMPANY_TRIP_REQUEST_MESSAGES.DELIVERY_OTP_RETRIEVED, HTTP_STATUS.OK);
    } catch (error) {
      this.handleError(res, error, next, false);
    }
  }

  public async cancelOrder(req: Request, res: Response, next?: NextFunction): Promise<void> {
    try {
      const result = await this.service.cancelOrder(this.getCompanyId(req, res), req.params.id, req.body);
      sendSuccess(res, result, COMPANY_TRIP_REQUEST_MESSAGES.ORDER_CANCELLED, HTTP_STATUS.OK);
    } catch (error) {
      this.handleError(res, error, next, false);
    }
  }
}
