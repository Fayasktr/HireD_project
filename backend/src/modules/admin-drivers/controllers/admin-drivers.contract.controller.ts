import { NextFunction, Request, Response } from 'express';
import { AppError, UnauthorizedError } from '@/shared/errors/app.error.js';
import { sendError, sendSuccess } from '@/shared/utils/response.util.js';
import { IAdminDriversService } from '../types/admin-drivers.types.js';

export class AdminDriversContractController {
  constructor(private readonly service: IAdminDriversService) {}

  private handleError(error: unknown, res: Response, next?: NextFunction): void {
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

  // update driver contract configuration and region assignments
  public async updateDriverContract(
    req: Request,
    res: Response,
    next?: NextFunction
  ): Promise<void> {
    try {
      const user = (req as any).user || res.locals?.user;
      const userId = user?.sub || user?.id;
      if (!userId || !user?.role) {
        throw new UnauthorizedError('Administrative credentials missing or invalid.');
      }

      const result = await this.service.updateDriverContract(
        {
          userId,
          role: user.role,
          regionIds: Array.isArray(user.regionIds) ? user.regionIds : [],
          canViewPrices: Boolean(user.canViewPrices),
        },
        req.params.id,
        req.body
      );

      sendSuccess(
        res,
        result,
        'Driver profile and contract configuration updated successfully',
        200
      );
    } catch (error) {
      this.handleError(error, res, next);
    }
  }
}
