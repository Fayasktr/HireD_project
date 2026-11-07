/**
 * ==============================================================================
 * Admin Drivers Controller: HTTP Presentation Layer (C in MVCS)
 * File: src/modules/admin-drivers/controllers/admin-drivers.controller.ts
 *
 * Implements Section 8.4 of architecture.md, Section 4.6 of ADM-007,
 * and Section 9.1 of ADM-008 blueprints.
 * Delegates to IAdminDriversService and envelopes responses via sendSuccess.
 * ==============================================================================
 */

import { Request, Response, NextFunction } from 'express';
import {
  DriverDocumentType,
  DriverDirectoryQueryDto,
  OnboardingDirectoryQueryDto,
  IAdminDriversController,
  IAdminDriversService,
} from '../types/admin-drivers.types.js';
import { sendSuccess, sendError } from '../../../shared/utils/response.util.js';
import { AppError, UnauthorizedError } from '../../../shared/errors/app.error.js';

export class AdminDriversController implements IAdminDriversController {
  constructor(private readonly service: IAdminDriversService) {}

  /**
   * POST /api/v1/admin/drivers
   * Creates a new walk-in driver account manually (ADM-007)
   */
  public async createDriver(req: Request, res: Response, next?: NextFunction): Promise<void> {
    try {
      const result = await this.service.registerDriver(req.body);

      sendSuccess(
        res,
        result,
        'Driver registered successfully.',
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

  /**
   * GET /api/v1/admin/drivers/:id/documents
   * Fetches KYC overview and compliance breakdown for driver (ADM-008)
   */
  public async getDriverDocuments(req: Request, res: Response, next?: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const result = await this.service.getDriverDocuments(id);
      sendSuccess(res, result, 'Driver KYC documents fetched successfully.', 200);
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

  /**
   * PATCH /api/v1/admin/drivers/:id/documents/:docType
   * Reviews KYC document slot and triggers state machine promotion (ADM-008)
   */
  public async reviewDriverDocument(req: Request, res: Response, next?: NextFunction): Promise<void> {
    try {
      const { id, docType } = req.params;
      const result = await this.service.reviewDriverDocument(
        id,
        docType as DriverDocumentType,
        req.body
      );
      sendSuccess(res, result, 'Document review status updated successfully.', 200);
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


  /**
   * GET /api/v1/admin/driver-onboarding/:id/documents
   * Fetches enriched KYC documents with presigned S3 URLs, slot states, and compliance summary.
   */
  public async getOnboardingDocuments(req: Request, res: Response, next?: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const result = await this.service.getOnboardingDocuments(id);
      sendSuccess(res, result, 'Driver onboarding documents fetched successfully.', 200);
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

  /**
   * POST /api/v1/admin/driver-onboarding/:id/submit
   * Atomically submits checklist decisions (approve/reject) for document slots.
   * Optional bankDocument reviews the passbook in the same request.
   * Auto-activates the driver if all 6 KYC slots are approved.
   */
  public async batchReviewOnboardingDocuments(
    req: Request,
    res: Response,
    next?: NextFunction
  ): Promise<void> {
    try {
      const { id } = req.params;
      const result = await this.service.batchReviewOnboardingDocuments(id, req.body);
      sendSuccess(res, result, result.message, 200);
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

  /**
   * PATCH /api/v1/admin/drivers/:id/status
   * Updates driver account status (e.g. SUSPENDED, ACTIVE) with safety invariants (ADM-009)
   */
  public async updateDriverStatus(req: Request, res: Response, next?: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const result = await this.service.updateDriverStatus(id, req.body);
      sendSuccess(res, result, 'Driver status updated successfully.', 200);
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

  /**
   * POST /api/v1/admin/drivers/:id/suspend
   * Suspends driver account and flags upcoming assigned trips for reassignment (ADM-010)
   */
  public async suspendDriver(req: Request, res: Response, next?: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const result = await this.service.suspendDriver(id, req.body);
      const message = result.reassignmentRequired
        ? `Driver suspended successfully. ${result.impactedTripsCount} upcoming assigned trip(s) flagged for immediate reassignment.`
        : 'Driver suspended successfully.';
      sendSuccess(res, result, message, 200);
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

  /**
   * POST /api/v1/admin/drivers/:id/activate
   * 1-Click activation of compliant driver account (ADM-010)
   */
  public async activateDriver(req: Request, res: Response, next?: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const result = await this.service.activateDriver(id);
      sendSuccess(res, result, 'Driver activated successfully.', 200);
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

  /**
   * POST /api/v1/admin/drivers/:id/reactivate
   * Restores a suspended driver account after KYC compliance is verified.
   */
  public async reactivateDriver(req: Request, res: Response, next?: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const result = await this.service.reactivateDriver(id);
      sendSuccess(res, result, 'Driver reactivated successfully.', 200);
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

  /**
   * GET /api/v1/admin/drivers/:id/bank
   * Fetch driver payout bank details and verification state.
   */
  public async getDriverBankDetails(req: Request, res: Response, next?: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const result = await this.service.getDriverBankDetails(id);
      sendSuccess(res, result, 'Driver bank details fetched successfully.', 200);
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

  /**
   * PATCH /api/v1/admin/drivers/:id/bank
   * Start review, approve, or reject driver bank verification.
   */
  public async reviewDriverBank(req: Request, res: Response, next?: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const result = await this.service.reviewDriverBank(id, req.body);
      sendSuccess(res, result, 'Driver bank verification updated successfully.', 200);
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

  /**
   * GET /api/v1/admin/drivers/:id
   * Driver Profile & Fleet Audit Inspector (ADM-010)
   */
  public async getDriverProfile(req: Request, res: Response, next?: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const result = await this.service.getDriverProfile(id);
      sendSuccess(res, result, 'Driver profile and fleet audit details fetched successfully.', 200);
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

  /**
   * GET /api/v1/admin/drivers/:id/availability
   * Driver Availability Schedule Desk
   */
  public async getDriverAvailability(req: Request, res: Response, next?: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const result = await this.service.getDriverAvailability(id);
      sendSuccess(res, result, 'Driver availability schedule fetched successfully.', 200);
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

  /**
   * GET /api/v1/admin/drivers
   * Driver Directory Search, Multi-Filter & Pagination Desk (ADM-011)
   */
  public async getOnboardingDirectory(req: Request, res: Response, next?: NextFunction): Promise<void> {
    try {
      const result = await this.service.getOnboardingDirectory(
        req.query as unknown as OnboardingDirectoryQueryDto
      );
      sendSuccess(res, result, 'Drivers directory retrieved successfully.', 200);
    } catch (error) {
      if (error instanceof AppError) {
        sendError(res, error.errorCode, error.message, error.statusCode, error.details);
        return;
      }
      if (next) next(error);
      else sendError(res, 'INTERNAL_SERVER_ERROR', 'Internal server error occurred.', 500);
    }
  }

  public async getDriversDirectory(req: Request, res: Response, next?: NextFunction): Promise<void> {
    try {
      const result = await this.service.getDriversDirectory(
        req.query as unknown as DriverDirectoryQueryDto
      );
      sendSuccess(res, result, 'Drivers directory retrieved successfully.', 200);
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

  /**
   * POST /api/v1/admin/drivers/payouts/settle
   * Disperses and settles driver wallet trip earnings into a payout batch (ADM-034)
   */
  public async settleDriverPayouts(req: Request, res: Response, next?: NextFunction): Promise<void> {
    try {
      const user = (req as any).user || res.locals?.user;
      const adminId = user?.sub || user?.id;
      if (!adminId) {
        throw new UnauthorizedError('Administrative credentials missing or invalid.');
      }

      const result = await this.service.settleDriverPayouts(adminId, req.body);
      sendSuccess(res, result, 'Driver wallet payout batch settled successfully', 200);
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

