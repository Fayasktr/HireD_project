/**
 * ==============================================================================
 * Admin Concerns Controller: HTTP Transport Layer
 * File: admin-concerns.controller.ts (Full Dot Notation per agent.md)
 * Pure HTTP transport: parses query/params, delegates to service, formats JSON envelopes
 * ==============================================================================
 */

import { Request, Response, NextFunction } from 'express';
import { UnauthorizedError } from '@shared/errors/app.error.js';
import { resolveRegionScope } from '@shared/utils/region-scope.util.js';
import {
  IAdminConcernsController,
  IAdminConcernsService,
  AdminConcernsQueryDto,
} from '../types/admin-concerns.types.js';
import { sendSuccess } from '../../../shared/utils/response.util.js';

export class AdminConcernsController implements IAdminConcernsController {
  constructor(private readonly service: IAdminConcernsService) {}

  public async acknowledgeConcern(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const actor = res.locals.user ?? (req as any).user;
      const actorId = actor?.sub ?? actor?.id;
      if (!actorId) throw new UnauthorizedError('Please sign in to continue.');
      await this.service.acknowledgeConcern(req.params.id, actorId, resolveRegionScope(actor).regionIds);
      res.sendStatus(204);
    } catch (error) {
      next(error);
    }
  }

  public async getConcerns(req: Request, res: Response, next?: NextFunction): Promise<void> {
    try {
      const query = (req.query ?? {}) as AdminConcernsQueryDto;
      const actor = res.locals.user ?? (req as any).user;
      const regionIds = resolveRegionScope(actor).regionIds;
      const result = await this.service.getConcerns(regionIds ? { ...query, regionIds } : query);

      sendSuccess(
        res,
        result,
        'Driver concerns retrieved successfully.',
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

  public async approveConcern(req: Request, res: Response, next?: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const actorAdminId = (req as any).user?.id ?? (req as any).user?.sub ?? (res.locals as any)?.user?.id;
      const result = await this.service.approveConcern(id, req.body ?? {}, actorAdminId);

      sendSuccess(
        res,
        result,
        'Driver concern approved successfully.',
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

  public async rejectConcern(req: Request, res: Response, next?: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const actorAdminId = (req as any).user?.id ?? (req as any).user?.sub ?? (res.locals as any)?.user?.id;
      const result = await this.service.rejectConcern(id, req.body ?? {}, actorAdminId);

      sendSuccess(
        res,
        result,
        'Driver concern rejected successfully.',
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

