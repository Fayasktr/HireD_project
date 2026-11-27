/**
 * ==============================================================================
 * Admin Concerns Controller: HTTP Transport Layer
 * File: admin-concerns.controller.ts (Full Dot Notation per agent.md)
 * Pure HTTP transport: parses query/params, delegates to service, formats JSON envelopes
 * ==============================================================================
 */

import { Request, Response, NextFunction } from 'express';
import {
  IAdminConcernsController,
  IAdminConcernsService,
  AdminConcernsQueryDto,
} from '../types/admin-concerns.types.js';
import { sendSuccess } from '../../../shared/utils/response.util.js';

export class AdminConcernsController implements IAdminConcernsController {
  constructor(private readonly service: IAdminConcernsService) {}

  public async getConcerns(req: Request, res: Response, next?: NextFunction): Promise<void> {
    try {
      const query = (req.query ?? {}) as AdminConcernsQueryDto;
      const result = await this.service.getConcerns(query);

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

