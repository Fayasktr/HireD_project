/**
 * ==============================================================================
 * Admin Drivers Controller: HTTP Presentation Layer (C in MVCS)
 * File: src/modules/admin-drivers/controllers/admin-drivers.controller.ts
 *
 * Implements Section 8.4 of architecture.md and Section 4.6 of blueprint.
 * Delegates to IAdminDriversService and envelopes responses via sendSuccess.
 * ==============================================================================
 */

import { Request, Response, NextFunction } from 'express';
import { IAdminDriversController, IAdminDriversService } from '../types/admin-drivers.types.js';
import { sendSuccess, sendError } from '../../../shared/utils/response.util.js';
import { AppError } from '../../../shared/errors/app.error.js';

export class AdminDriversController implements IAdminDriversController {
  constructor(private readonly service: IAdminDriversService) {}

  /**
   * POST /api/v1/admin/drivers
   * Creates a new walk-in driver account manually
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
}
