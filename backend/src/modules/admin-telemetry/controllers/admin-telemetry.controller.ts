/**
 * ==============================================================================
 * Admin Telemetry Controller: HTTP Transport Layer (C in MVCS)
 * File: admin-telemetry.controller.ts (Full Dot Notation per agent.md)
 * Pure HTTP transport: parses query/params, delegates to service, formats JSON envelopes
 * ==============================================================================
 */

import { Request, Response, NextFunction } from 'express';
import {
  IAdminTelemetryController,
  IAdminTelemetryService,
  LiveTripsQueryDto,
} from '../types/admin-telemetry.types.js';
import { sendSuccess } from '../../../shared/utils/response.util.js';

export class AdminTelemetryController implements IAdminTelemetryController {
  constructor(private readonly service: IAdminTelemetryService) {}

  /**
   * GET /api/v1/admin/trips/live
   * Retrieves active ongoing trips with live telemetry, ETAs, and aggregate counters
   */
  public async getLiveTrips(req: Request, res: Response, next?: NextFunction): Promise<void> {
    try {
      const query = (req.query ?? {}) as LiveTripsQueryDto;
      const result = await this.service.getLiveTrips(query);

      sendSuccess(
        res,
        result,
        'Live ongoing trips retrieved successfully.',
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

  /**
   * GET /api/v1/admin/trips/live/:id
   * Retrieves detailed live telemetry and route progress for a single active trip
   */
  public async getLiveTripById(req: Request, res: Response, next?: NextFunction): Promise<void> {
    try {
      const tripId = req.params.id;
      const viewerRole = (req as any).admin?.role ?? (req as any).user?.role;
      const result = await this.service.getLiveTripById(tripId, viewerRole);

      sendSuccess(
        res,
        result,
        'Live trip details retrieved successfully.',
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
