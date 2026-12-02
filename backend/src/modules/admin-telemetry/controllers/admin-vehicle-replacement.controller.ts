/**
 * ==============================================================================
 * Admin Vehicle Replacement Controller: HTTP Transport Layer (ADM-021 / US-051)
 * File: admin-vehicle-replacement.controller.ts (Full Dot Notation per agent.md)
 * Pure HTTP transport: parses params/payload, delegates to service, formats JSON envelopes
 * ==============================================================================
 */

import { Request, Response, NextFunction } from 'express';
import { ADMIN_TELEMETRY_MESSAGES } from '../constants/admin-telemetry.constants';
import {
  IAdminVehicleReplacementController,
  IAdminVehicleReplacementService,
  ReplaceVehicleRequestDto,
} from '../types/admin-vehicle-replacement.types';
import { sendSuccess } from '../../../shared/utils/response.util';

export class AdminVehicleReplacementController implements IAdminVehicleReplacementController {
  constructor(private readonly service: IAdminVehicleReplacementService) {}

  async listReplacementVehicles(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const vehicles = await this.service.listReplacementVehicles(req.params.id);
      sendSuccess(res, vehicles, ADMIN_TELEMETRY_MESSAGES.REPLACEMENT_VEHICLES_RETRIEVED);
    } catch (error) {
      next(error);
    }
  }

  /**
   * PATCH /api/v1/admin/trips/:id/replace-vehicle
   * Mid-Transit Vehicle Replacement Desk: Emergency Vehicle Swapping & Audit Trail
   */
  public async replaceVehicle(req: Request, res: Response, next?: NextFunction): Promise<void> {
    try {
      const tripId = req.params.id;
      const dto = req.body as ReplaceVehicleRequestDto;
      const actorAdminId = (req as any).user?.id ?? (req as any).user?.sub ?? (res.locals as any)?.user?.id;

      const result = await this.service.replaceVehicle(tripId, dto, actorAdminId);

      sendSuccess(
        res,
        result,
        'Mid-transit vehicle replaced successfully.',
        200,
        'success'
      );
    } catch (error) {
      if (next) {
        next(error);
      } else {
        res.status(500).json({
          success: false,
          error: 'InternalServerError',
          message: error instanceof Error ? error.message : 'Unexpected error',
        });
      }
    }
  }
}
