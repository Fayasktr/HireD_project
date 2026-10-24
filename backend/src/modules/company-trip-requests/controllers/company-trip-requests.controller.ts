import { Request, Response, NextFunction } from 'express';
import { CompanyTripRequestsService } from '../services/company-trip-requests.service.js';
import { sendSuccess, sendError } from '../../../shared/utils/response.util.js';
import { AppError, getUserFriendlyErrorMessage, UnauthorizedError } from '../../../shared/errors/app.error.js';
import { CompanyTripRequestEntity, OrderStatus } from '../types/company-trip-requests.types.js';

export class CompanyTripRequestsController {
  constructor(private readonly service: CompanyTripRequestsService) {}

  /** Shapes the lightweight collection response without changing detail views. */
  private toListItem(item: CompanyTripRequestEntity) {
    return {
      id: item.id,
      code: item.code,
      status: item.status,
      companyId: item.companyId,
      companyName: item.companyName,
      tripType: item.tripType,
      pickupAddress: item.pickupAddress,
      dropAddress: item.dropAddress,
      scheduledAt: item.scheduledAt ? item.scheduledAt.toISOString() : null,
      vehicleId: item.vehicleId,
      vehicleMakeAndModel: item.vehicleMakeAndModel,
      vehicleNumber: item.vehicleRegistrationNumber,
      transmission: item.transmission,
      fuelType: item.fuelType,
      automatic: item.automatic,
      isElectric: item.isElectric,
      distanceKm: item.distanceKm,
      etaMinutes: item.etaMinutes,
      createdAt: item.createdAt.toISOString(),
      updatedAt: item.updatedAt.toISOString(),
    };
  }

  /** Shapes an individual request without exposing internal company, vehicle, or dispatch identifiers. */
  private toDetailItem(item: CompanyTripRequestEntity) {
    return {
      id: item.id,
      code: item.code,
      status: item.status,
      companyName: item.companyName,
      tripType: item.tripType,
      pickupAddress: item.pickupAddress,
      pickupLatitude: item.pickupLatitude,
      pickupLongitude: item.pickupLongitude,
      dropAddress: item.dropAddress,
      dropLatitude: item.dropLatitude,
      dropLongitude: item.dropLongitude,
      scheduledAt: item.scheduledAt ? item.scheduledAt.toISOString() : null,
      vehicleId: item.vehicleId,
      vehicleMakeAndModel: item.vehicleMakeAndModel,
      vehicleNumber: item.vehicleRegistrationNumber,
      transmission: item.transmission,
      automatic: item.automatic,
      isElectric: item.isElectric,
      notes: item.notes,
      distanceKm: item.distanceKm,
      etaMinutes: item.etaMinutes,
      tripStatus: item.assignment?.status ?? null,
      assignment: item.assignment
        ? {
            status: item.assignment.status,
            driver: {
              fullName: item.assignment.driver.fullName,
              phone: item.assignment.driver.phone,
            },
          }
        : null,
      createdAt: item.createdAt.toISOString(),
      updatedAt: item.updatedAt.toISOString(),
    };
  }

  // get authenticated company id
  private getCompanyId(req: Request, res: Response): string {
    const companyId = res.locals.companyId || (req as any).company?.companyId;
    if (!companyId) {
      throw new UnauthorizedError();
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
        'Your driver request has been sent. We will update you when a driver is assigned.',
        201
      );
    } catch (error) {
      if (error instanceof AppError) {
        sendError(res, error.errorCode, getUserFriendlyErrorMessage(error), error.statusCode, error.details);
        return;
      }
      if (next) {
        next(error);
      } else {
        sendError(res, 'INTERNAL_SERVER_ERROR', 'Something went wrong on our side. Please try again shortly.', 500);
      }
    }
  }

  // list trip requests for company
  public async listTripRequests(req: Request, res: Response, next?: NextFunction): Promise<void> {
    try {
      const companyId = this.getCompanyId(req, res);
      const result = await this.service.listTripRequests(companyId, {
        ...(req.query as any),
        excludeDrafts: true,
      });

      sendSuccess(
        res,
        {
          tripRequests: result.items.map((item) => this.toListItem(item)),
          orders: result.items.map((item) => item.toJSON()),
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
      if (error instanceof AppError) {
        sendError(res, error.errorCode, getUserFriendlyErrorMessage(error), error.statusCode, error.details);
        return;
      }
      if (next) {
        next(error);
      } else {
        sendError(res, 'INTERNAL_SERVER_ERROR', 'Something went wrong on our side. Please try again shortly.', 500);
      }
    }
  }

  // list active trips for company
  public async listActiveTrips(req: Request, res: Response, next?: NextFunction): Promise<void> {
    try {
      const companyId = this.getCompanyId(req, res);
      const activeTrips = await this.service.listActiveTrips(companyId);

      sendSuccess(
        res,
        { activeTrips: activeTrips.map((item) => this.toDetailItem(item)) },
        'Your active trips are ready.',
        200
      );
    } catch (error) {
      if (error instanceof AppError) {
        sendError(res, error.errorCode, getUserFriendlyErrorMessage(error), error.statusCode, error.details);
        return;
      }
      if (next) {
        next(error);
      } else {
        sendError(res, 'INTERNAL_SERVER_ERROR', 'Something went wrong on our side. Please try again shortly.', 500);
      }
    }
  }

  // list drafts for company
  public async listDrafts(req: Request, res: Response, next?: NextFunction): Promise<void> {
    try {
      const companyId = this.getCompanyId(req, res);
      const result = await this.service.listTripRequests(companyId, {
        ...(req.query as any),
        status: OrderStatus.DRAFT,
      });

      sendSuccess(
        res,
        {
          drafts: result.items.map((item) => item.toJSON()),
          orders: result.items.map((item) => item.toJSON()),
          tripRequests: result.items.map((item) => item.toJSON()),
          pagination: {
            total: result.total,
            page: result.page,
            limit: result.limit,
            totalPages: result.totalPages,
          },
        },
        'Your drafts are ready.',
        200
      );
    } catch (error) {
      if (error instanceof AppError) {
        sendError(res, error.errorCode, getUserFriendlyErrorMessage(error), error.statusCode, error.details);
        return;
      }
      if (next) {
        next(error);
      } else {
        sendError(res, 'INTERNAL_SERVER_ERROR', 'Something went wrong on our side. Please try again shortly.', 500);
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
        { tripRequest: this.toDetailItem(result) },
        'Your driver request is ready.',
        200
      );
    } catch (error) {
      if (error instanceof AppError) {
        sendError(res, error.errorCode, getUserFriendlyErrorMessage(error), error.statusCode, error.details);
        return;
      }
      if (next) {
        next(error);
      } else {
        sendError(res, 'INTERNAL_SERVER_ERROR', 'Something went wrong on our side. Please try again shortly.', 500);
      }
    }
  }

  // update trip request
  public async updateTripRequest(req: Request, res: Response, next?: NextFunction): Promise<void> {
    try {
      const companyId = this.getCompanyId(req, res);
      const { id } = req.params;
      const result = await this.service.updateTripRequest(companyId, id, req.body);

      sendSuccess(
        res,
        { tripRequest: result.toJSON() },
        'Your driver request has been updated.',
        200
      );
    } catch (error) {
      if (error instanceof AppError) {
        sendError(res, error.errorCode, getUserFriendlyErrorMessage(error), error.statusCode, error.details);
        return;
      }
      if (next) {
        next(error);
      } else {
        sendError(res, 'INTERNAL_SERVER_ERROR', 'Something went wrong on our side. Please try again shortly.', 500);
      }
    }
  }

  // cancel / delete trip request
  public async deleteTripRequest(req: Request, res: Response, next?: NextFunction): Promise<void> {
    try {
      const companyId = this.getCompanyId(req, res);
      const { id } = req.params;
      const cancelled = await this.service.deleteTripRequest(companyId, id);

      sendSuccess(
        res,
        {
          deleted: true,
          cancelled: true,
          tripRequest: cancelled.toJSON(),
        },
        'Your driver request has been cancelled.',
        200
      );
    } catch (error) {
      if (error instanceof AppError) {
        sendError(res, error.errorCode, getUserFriendlyErrorMessage(error), error.statusCode, error.details);
        return;
      }
      if (next) {
        next(error);
      } else {
        sendError(res, 'INTERNAL_SERVER_ERROR', 'Something went wrong on our side. Please try again shortly.', 500);
      }
    }
  }

  // get a single draft
  public async getDraftById(req: Request, res: Response, next?: NextFunction): Promise<void> {
    try {
      const companyId = this.getCompanyId(req, res);
      const result = await this.service.getDraftById(companyId, req.params.id);

      sendSuccess(res, { tripRequest: result.toJSON() }, 'Your draft is ready.', 200);
    } catch (error) {
      if (error instanceof AppError) {
        sendError(res, error.errorCode, getUserFriendlyErrorMessage(error), error.statusCode, error.details);
        return;
      }
      if (next) {
        next(error);
      } else {
        sendError(res, 'INTERNAL_SERVER_ERROR', 'Something went wrong on our side. Please try again shortly.', 500);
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
        'Your draft has been saved.',
        201
      );
    } catch (error) {
      if (error instanceof AppError) {
        sendError(res, error.errorCode, getUserFriendlyErrorMessage(error), error.statusCode, error.details);
        return;
      }
      if (next) {
        next(error);
      } else {
        sendError(res, 'INTERNAL_SERVER_ERROR', 'Something went wrong on our side. Please try again shortly.', 500);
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
        'Your draft has been updated.',
        200
      );
    } catch (error) {
      if (error instanceof AppError) {
        sendError(res, error.errorCode, getUserFriendlyErrorMessage(error), error.statusCode, error.details);
        return;
      }
      if (next) {
        next(error);
      } else {
        sendError(res, 'INTERNAL_SERVER_ERROR', 'Something went wrong on our side. Please try again shortly.', 500);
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
        'Your driver request has been sent. We will update you when a driver is assigned.',
        200
      );
    } catch (error) {
      if (error instanceof AppError) {
        sendError(res, error.errorCode, getUserFriendlyErrorMessage(error), error.statusCode, error.details);
        return;
      }
      if (next) {
        next(error);
      } else {
        sendError(res, 'INTERNAL_SERVER_ERROR', 'Something went wrong on our side. Please try again shortly.', 500);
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
        'Your draft has been deleted.',
        200
      );
    } catch (error) {
      if (error instanceof AppError) {
        sendError(res, error.errorCode, getUserFriendlyErrorMessage(error), error.statusCode, error.details);
        return;
      }
      if (next) {
        next(error);
      } else {
        sendError(res, 'INTERNAL_SERVER_ERROR', 'Something went wrong on our side. Please try again shortly.', 500);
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
