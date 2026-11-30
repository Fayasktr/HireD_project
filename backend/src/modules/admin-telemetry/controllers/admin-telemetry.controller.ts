/**
 * ==============================================================================
 * Admin Telemetry Controller: HTTP Transport Layer (C in MVCS)
 * File: admin-telemetry.controller.ts (Full Dot Notation per agent.md)
 * Pure HTTP transport: parses query/params, delegates to service, formats JSON envelopes
 * ==============================================================================
 */

import { Request, Response, NextFunction } from 'express';
import { resolveRegionScope } from '@shared/utils/region-scope.util.js';
import { ForbiddenError } from '@shared/errors/app.error.js';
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
      const rawQuery = (req.query ?? {}) as LiveTripsQueryDto;
      const actor = (req as any).admin ?? (req as any).user;
      let query = rawQuery;
      if (rawQuery.delayed || rawQuery.regionId || Array.isArray(actor?.regionIds) || actor?.role === 'OPERATIONS_EXECUTIVE') {
        const scope = resolveRegionScope(actor, rawQuery.regionId);
        if (scope.empty) {
          sendSuccess(
            res,
            {
              summary: { totalOngoing: 0, totalAssigned: 0, totalWithConcerns: 0, totalDelayed: 0 },
              trips: [],
              pagination: { total: 0, page: rawQuery.page ?? 1, limit: rawQuery.limit ?? 50, totalPages: 1 },
            },
            'Live ongoing trips retrieved successfully.',
            200,
            'success'
          );
          return;
        }
        if (scope.regionIds) {
          query = { ...rawQuery, regionIds: scope.regionIds };
        }
      }
      const result = await this.service.getLiveTrips(query, actor?.role, actor?.canViewPrices);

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
      const actor = (req as any).admin ?? (req as any).user;
      const viewerRole = actor?.role;
      let regionIds: string[] | undefined;
      if (actor && (Array.isArray(actor.regionIds) || viewerRole === 'OPERATIONS_EXECUTIVE')) {
        const scope = resolveRegionScope({ role: viewerRole, regionIds: actor.regionIds });
        if (scope.empty) {
          throw new ForbiddenError('You do not have access to any regions.');
        }
        regionIds = scope.regionIds;
      }
      const result = await this.service.getLiveTripById(tripId, viewerRole, regionIds, actor?.canViewPrices);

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
