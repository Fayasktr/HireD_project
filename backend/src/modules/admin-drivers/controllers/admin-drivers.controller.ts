import { Request, Response, NextFunction } from 'express';
import {
  DriverDocumentType,
  DriverDirectoryQueryDto,
  OnboardingDirectoryQueryDto,
  IAdminDriversController,
  IAdminDriversService,
} from '../types/admin-drivers.types';
import { sendSuccess, sendError } from '@shared/utils/response.util';
import { AppError, ERROR_MESSAGES, UnauthorizedError } from '@shared/errors/app.error';
import { resolveRegionScope } from '@shared/utils/region-scope.util';
import { ERROR_CODES } from '@shared/constants/error-codes';
import { HTTP_STATUS } from '@shared/constants/http-status';
import { ADMIN_DRIVERS_MESSAGES } from '../constants/admin-drivers.constants';

export class AdminDriversController implements IAdminDriversController {
  constructor(private readonly service: IAdminDriversService) {}

  private handleError(error: unknown, res: Response, next?: NextFunction): void {
    if (error instanceof AppError) {
      sendError(res, error.errorCode, error.message, error.statusCode, error.details);
      return;
    }
    if (next) {
      next(error);
    } else {
      sendError(res, ERROR_CODES.INTERNAL_SERVER_ERROR, ERROR_MESSAGES.INTERNAL_SERVER_ERROR, HTTP_STATUS.INTERNAL_SERVER_ERROR);
    }
  }

  // register walk-in driver
  public async createDriver(req: Request, res: Response, next?: NextFunction): Promise<void> {
    try {
      const result = await this.service.registerDriver(req.body);
      sendSuccess(res, result, ADMIN_DRIVERS_MESSAGES.REGISTERED, HTTP_STATUS.CREATED);
    } catch (error) {
      this.handleError(error, res, next);
    }
  }

  // fetch driver KYC documents
  public async getDriverDocuments(req: Request, res: Response, next?: NextFunction): Promise<void> {
    try {
      const result = await this.service.getDriverDocuments(req.params.id);
      sendSuccess(res, result, ADMIN_DRIVERS_MESSAGES.KYC_DOCS_FETCHED, HTTP_STATUS.OK);
    } catch (error) {
      this.handleError(error, res, next);
    }
  }

  // review driver KYC document slot
  public async reviewDriverDocument(
    req: Request,
    res: Response,
    next?: NextFunction
  ): Promise<void> {
    try {
      const { id, docType } = req.params;
      const result = await this.service.reviewDriverDocument(
        id,
        docType as DriverDocumentType,
        req.body
      );
      sendSuccess(res, result, ADMIN_DRIVERS_MESSAGES.DOC_REVIEW_UPDATED, HTTP_STATUS.OK);
    } catch (error) {
      this.handleError(error, res, next);
    }
  }

  // fetch onboarding documents with presigned URLs
  public async getOnboardingDocuments(
    req: Request,
    res: Response,
    next?: NextFunction
  ): Promise<void> {
    try {
      const result = await this.service.getOnboardingDocuments(req.params.id);
      sendSuccess(res, result, ADMIN_DRIVERS_MESSAGES.ONBOARDING_DOCS_FETCHED, HTTP_STATUS.OK);
    } catch (error) {
      this.handleError(error, res, next);
    }
  }

  // submit batch onboarding review
  public async batchReviewOnboardingDocuments(
    req: Request,
    res: Response,
    next?: NextFunction
  ): Promise<void> {
    try {
      const result = await this.service.batchReviewOnboardingDocuments(req.params.id, req.body);
      sendSuccess(res, result, result.message, HTTP_STATUS.OK);
    } catch (error) {
      this.handleError(error, res, next);
    }
  }

  // update driver status
  public async updateDriverStatus(req: Request, res: Response, next?: NextFunction): Promise<void> {
    try {
      const result = await this.service.updateDriverStatus(req.params.id, req.body);
      sendSuccess(res, result, ADMIN_DRIVERS_MESSAGES.STATUS_UPDATED, HTTP_STATUS.OK);
    } catch (error) {
      this.handleError(error, res, next);
    }
  }

  // suspend driver account
  public async suspendDriver(req: Request, res: Response, next?: NextFunction): Promise<void> {
    try {
      const result = await this.service.suspendDriver(req.params.id, req.body);
      const message = result.reassignmentRequired
        ? `Driver suspended successfully. ${result.impactedTripsCount} upcoming assigned trip(s) flagged for immediate reassignment.`
        : 'Driver suspended successfully.';
      sendSuccess(res, result, message, HTTP_STATUS.OK);
    } catch (error) {
      this.handleError(error, res, next);
    }
  }

  // activate driver account
  public async activateDriver(req: Request, res: Response, next?: NextFunction): Promise<void> {
    try {
      const result = await this.service.activateDriver(req.params.id);
      sendSuccess(res, result, ADMIN_DRIVERS_MESSAGES.ACTIVATED, HTTP_STATUS.OK);
    } catch (error) {
      this.handleError(error, res, next);
    }
  }

  // reactivate suspended driver account
  public async reactivateDriver(req: Request, res: Response, next?: NextFunction): Promise<void> {
    try {
      const result = await this.service.reactivateDriver(req.params.id);
      sendSuccess(res, result, ADMIN_DRIVERS_MESSAGES.REACTIVATED, HTTP_STATUS.OK);
    } catch (error) {
      this.handleError(error, res, next);
    }
  }

  // fetch driver bank details
  public async getDriverBankDetails(
    req: Request,
    res: Response,
    next?: NextFunction
  ): Promise<void> {
    try {
      const result = await this.service.getDriverBankDetails(req.params.id);
      sendSuccess(res, result, ADMIN_DRIVERS_MESSAGES.BANK_DETAILS_FETCHED, HTTP_STATUS.OK);
    } catch (error) {
      this.handleError(error, res, next);
    }
  }

  // review driver bank verification
  public async reviewDriverBank(req: Request, res: Response, next?: NextFunction): Promise<void> {
    try {
      const result = await this.service.reviewDriverBank(req.params.id, req.body);
      sendSuccess(res, result, ADMIN_DRIVERS_MESSAGES.BANK_VERIFICATION_UPDATED, HTTP_STATUS.OK);
    } catch (error) {
      this.handleError(error, res, next);
    }
  }

  // fetch driver profile and fleet audit
  public async getDriverProfile(req: Request, res: Response, next?: NextFunction): Promise<void> {
    try {
      const user = (req as any).user || res.locals?.user;
      const actor = user?.role
        ? {
            userId: user.sub || user.id || '',
            role: user.role,
            regionIds: Array.isArray(user.regionIds) ? user.regionIds : [],
            canViewPrices: Boolean(user.canViewPrices),
          }
        : undefined;
      const result = await this.service.getDriverProfile(req.params.id, actor);
      sendSuccess(res, result, ADMIN_DRIVERS_MESSAGES.PROFILE_FETCHED, HTTP_STATUS.OK);
    } catch (error) {
      this.handleError(error, res, next);
    }
  }

  // fetch driver availability schedule
  public async getDriverAvailability(
    req: Request,
    res: Response,
    next?: NextFunction
  ): Promise<void> {
    try {
      const result = await this.service.getDriverAvailability(req.params.id);
      sendSuccess(res, result, ADMIN_DRIVERS_MESSAGES.AVAILABILITY_FETCHED, HTTP_STATUS.OK);
    } catch (error) {
      this.handleError(error, res, next);
    }
  }

  // fetch onboarding directory
  public async getOnboardingDirectory(
    req: Request,
    res: Response,
    next?: NextFunction
  ): Promise<void> {
    try {
      const user = (req as any).user || res.locals?.user;
      const query: OnboardingDirectoryQueryDto = {
        ...(req.query as unknown as OnboardingDirectoryQueryDto),
      };
      if (user?.role) {
        const scope = resolveRegionScope(user, query.regionId);
        if (scope.empty) {
          sendSuccess(
            res,
            {
              drivers: [],
              pagination: {
                page: query.page,
                limit: query.limit,
                total: 0,
                totalPages: 0,
                hasNextPage: false,
                hasPrevPage: false,
              },
              summary: { pending_verification: 0, on_boardings: 0, 're-uploads': 0 },
            },
            ADMIN_DRIVERS_MESSAGES.DIRECTORY_RETRIEVED,
            HTTP_STATUS.OK
          );
          return;
        }
        if (scope.regionIds) {
          query.regionIds = scope.regionIds;
        }
      }
      const result = await this.service.getOnboardingDirectory(query);
      sendSuccess(res, result, ADMIN_DRIVERS_MESSAGES.DIRECTORY_RETRIEVED, HTTP_STATUS.OK);
    } catch (error) {
      this.handleError(error, res, next);
    }
  }

  // fetch drivers directory
  public async getDriversDirectory(
    req: Request,
    res: Response,
    next?: NextFunction
  ): Promise<void> {
    try {
      const user = (req as any).user || res.locals?.user;
      const query: DriverDirectoryQueryDto = {
        ...(req.query as unknown as DriverDirectoryQueryDto),
      };
      if (user?.role) {
        const scope = resolveRegionScope(user, query.regionId);
        if (scope.empty) {
          sendSuccess(
            res,
            {
              drivers: [],
              pagination: {
                page: query.page,
                limit: query.limit,
                total: 0,
                totalPages: 0,
                hasNextPage: false,
                hasPrevPage: false,
              },
              summary: { pending_verification: 0, on_boardings: 0, 're-uploads': 0 },
            },
            ADMIN_DRIVERS_MESSAGES.DIRECTORY_RETRIEVED,
            HTTP_STATUS.OK
          );
          return;
        }
        if (scope.regionIds) {
          query.regionIds = scope.regionIds;
        }
      }
      const result = await this.service.getDriversDirectory(query);
      sendSuccess(res, result, ADMIN_DRIVERS_MESSAGES.DIRECTORY_RETRIEVED, HTTP_STATUS.OK);
    } catch (error) {
      this.handleError(error, res, next);
    }
  }

  // settle driver wallet payouts
  public async settleDriverPayouts(
    req: Request,
    res: Response,
    next?: NextFunction
  ): Promise<void> {
    try {
      const user = (req as any).user || res.locals?.user;
      const adminId = user?.sub || user?.id;
      if (!adminId) {
        throw new UnauthorizedError('Administrative credentials missing or invalid.');
      }

      const result = await this.service.settleDriverPayouts(adminId, req.body);
      sendSuccess(res, result, ADMIN_DRIVERS_MESSAGES.WALLET_BATCH_SETTLED, HTTP_STATUS.OK);
    } catch (error) {
      this.handleError(error, res, next);
    }
  }
}
