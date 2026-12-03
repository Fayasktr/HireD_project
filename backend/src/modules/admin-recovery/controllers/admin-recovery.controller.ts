/**
 * ==============================================================================
 * Admin Recovery Controller (ADM-026 through ADM-030)
 * File: src/modules/admin-recovery/controllers/admin-recovery.controller.ts
 *
 * Implements HTTP transport handling, request unwrapping, and standard response envelopes.
 * Adheres strictly to GEMINI.md Commandment 2 (Clean Architecture & Thin Controllers).
 * ==============================================================================
 */

import { AdminRole } from '@prisma/client';
import { Request, Response, NextFunction } from 'express';
import { resolveRegionScope } from '@shared/utils/region-scope.util';
import { IAdminRecoveryController, IAdminRecoveryService } from '../types/admin-recovery.types';
import { sendSuccess } from '../../../shared/utils/response.util';
import { HTTP_STATUS } from '@shared/constants/http-status';
import { ADMIN_RECOVERY_MESSAGES } from '../constants/admin-recovery.constants';

export class AdminRecoveryController implements IAdminRecoveryController {
  constructor(private readonly service: IAdminRecoveryService) {}

  private regionIds(actor: { role?: string; regionIds?: string[] } | undefined): string[] | undefined {
    if (actor?.role === AdminRole.OPERATIONS_EXECUTIVE || Array.isArray(actor?.regionIds)) {
      return resolveRegionScope(actor).regionIds;
    }
    return undefined;
  }

  async cancelOrderAfterAttempt(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const user = res.locals.user ?? (req as any).user;
      const result = await this.service.cancelOrderAfterAttempt(
        req.params.id, req.body.reason, user?.sub ?? user?.id, this.regionIds(user),
      );
      sendSuccess(res, result, ADMIN_RECOVERY_MESSAGES.ORDER_CANCELLED, HTTP_STATUS.OK, 'success');
    } catch (error) {
      next(error);
    }
  }

  /**
   * Handles POST /api/v1/admin/trips/:id/interrupt (ADM-026 / US-062)
   */
  async interruptTrip(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const tripId = req.params.id;
      const user = (req as any).user || res.locals.user;
      const adminId = user?.id || user?.sub || 'SYSTEM_ADMIN';

      const result = await this.service.interruptTrip(tripId, req.body, adminId, this.regionIds(user));

      sendSuccess(res, result, ADMIN_RECOVERY_MESSAGES.TRIP_INTERRUPTED, HTTP_STATUS.OK, 'success');
    } catch (error) {
      next(error);
    }
  }

  /**
   * Handles POST /api/v1/admin/trips/:id/fail (ADM-027 / US-063)
   */
  async failTrip(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const tripId = req.params.id;
      const user = (req as any).user || res.locals.user;
      const adminId = user?.id || user?.sub || 'SYSTEM_ADMIN';

      const result = await this.service.failTrip(tripId, req.body, adminId, this.regionIds(user));

      sendSuccess(res, result, ADMIN_RECOVERY_MESSAGES.TRIP_FAILED, HTTP_STATUS.OK, 'success');
    } catch (error) {
      next(error);
    }
  }

  /**
   * Handles POST /api/v1/admin/trips/:id/cancel (ADM-028 / US-064)
   */
  async cancelTrip(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const tripId = req.params.id;
      const user = (req as any).user || res.locals.user;
      const adminId = user?.id || user?.sub || 'SYSTEM_ADMIN';

      const result = await this.service.cancelTrip(tripId, req.body, adminId, this.regionIds(user));

      sendSuccess(res, result, ADMIN_RECOVERY_MESSAGES.TRIP_CANCELLED, HTTP_STATUS.OK, 'success');
    } catch (error) {
      next(error);
    }
  }

  /**
   * Handles POST /api/v1/admin/trips/:id/recover (ADM-029 / US-065)
   */
  async recoverTrip(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const tripId = req.params.id;
      const user = (req as any).user || res.locals.user;
      const adminId = user?.id || user?.sub || 'SYSTEM_ADMIN';

      const result = await this.service.recoverTrip(tripId, req.body, adminId, this.regionIds(user));

      sendSuccess(res, result, ADMIN_RECOVERY_MESSAGES.RESCUE_TRIP_SPAWNED, HTTP_STATUS.CREATED, 'success');
    } catch (error) {
      next(error);
    }
  }
}
