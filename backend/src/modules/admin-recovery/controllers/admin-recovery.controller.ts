/**
 * ==============================================================================
 * Admin Recovery Controller (ADM-026 through ADM-030)
 * File: src/modules/admin-recovery/controllers/admin-recovery.controller.ts
 *
 * Implements HTTP transport handling, request unwrapping, and standard response envelopes.
 * Adheres strictly to GEMINI.md Commandment 2 (Clean Architecture & Thin Controllers).
 * ==============================================================================
 */

import { Request, Response, NextFunction } from 'express';
import { resolveRegionScope } from '@shared/utils/region-scope.util.js';
import { IAdminRecoveryController, IAdminRecoveryService } from '../types/admin-recovery.types.js';
import { sendSuccess } from '../../../shared/utils/response.util.js';

export class AdminRecoveryController implements IAdminRecoveryController {
  constructor(private readonly service: IAdminRecoveryService) {}

  private regionIds(actor: { role?: string; regionIds?: string[] } | undefined): string[] | undefined {
    if (actor?.role === 'OPERATIONS_EXECUTIVE' || Array.isArray(actor?.regionIds)) {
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
      sendSuccess(res, result, 'Order cancelled successfully.', 200, 'success');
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

      sendSuccess(res, result, 'Trip marked as interrupted successfully.', 200, 'success');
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

      sendSuccess(res, result, 'Trip marked as failed successfully.', 200, 'success');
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

      sendSuccess(res, result, 'Trip cancelled successfully.', 200, 'success');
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

      sendSuccess(res, result, 'Rescue recovery trip spawned successfully.', 201, 'success');
    } catch (error) {
      next(error);
    }
  }
}
