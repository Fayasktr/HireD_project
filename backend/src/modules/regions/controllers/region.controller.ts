import { NextFunction, Request, Response } from 'express';
import { AppError } from '../../../shared/errors/app.error.js';
import { sendError, sendSuccess } from '../../../shared/utils/response.util.js';
import { IPublicRegionService, IRegionService } from '../types/region.types.js';

export class RegionController {
  constructor(private readonly service: IRegionService & IPublicRegionService) {}

  private async execute(
    res: Response,
    next: NextFunction,
    action: () => Promise<unknown>,
    message: string,
    statusCode = 200
  ): Promise<void> {
    try {
      sendSuccess(res, await action(), message, statusCode);
    } catch (error) {
      if (error instanceof AppError) {
        sendError(res, error.errorCode, error.message, error.statusCode, error.details);
        return;
      }
      next(error);
    }
  }

  listRegions = (req: Request, res: Response, next: NextFunction) =>
    this.execute(res, next, () => this.service.listRegions(req.query as any), 'Regions retrieved successfully.');

  listPublicRegions = (req: Request, res: Response, next: NextFunction) =>
    this.execute(res, next, () => this.service.listPublicRegions(req.query as any), 'Regions retrieved successfully.');

  getRegionById = (req: Request, res: Response, next: NextFunction) =>
    this.execute(res, next, () => this.service.getRegionById(req.params.id), 'Region retrieved successfully.');

  getPublicRegionById = (req: Request, res: Response, next: NextFunction) =>
    this.execute(res, next, () => this.service.getPublicRegionById(req.params.id), 'Region retrieved successfully.');

  createRegion = (req: Request, res: Response, next: NextFunction) =>
    this.execute(res, next, () => this.service.createRegion(req.body), 'Region created successfully.', 201);

  updateRegion = (req: Request, res: Response, next: NextFunction) =>
    this.execute(res, next, () => this.service.updateRegion(req.params.id, req.body), 'Region updated successfully.');
}
