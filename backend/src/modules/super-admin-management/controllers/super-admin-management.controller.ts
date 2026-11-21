import { NextFunction, Request, Response } from 'express';
import { AppError } from '../../../shared/errors/app.error.js';
import { sendError, sendSuccess } from '../../../shared/utils/response.util.js';
import { ISuperAdminManagementService } from '../types/super-admin-management.types.js';

export class SuperAdminManagementController {
  constructor(private readonly service: ISuperAdminManagementService) {}
  private async execute(res: Response, next: NextFunction, action: () => Promise<unknown>, message: string, statusCode = 200) {
    try { sendSuccess(res, await action(), message, statusCode); } catch (error) {
      if (error instanceof AppError) { sendError(res, error.errorCode, error.message, error.statusCode, error.details); return; }
      next(error);
    }
  }
  listAdmins = (req: Request, res: Response, next: NextFunction) => this.execute(res, next, () => this.service.listAdmins(req.query as any), 'Staff members retrieved successfully.');
  createAdmin = (req: Request, res: Response, next: NextFunction) => this.execute(res, next, () => this.service.createAdmin(req.body), 'Staff member created successfully.', 201);
  updateAdmin = (req: Request, res: Response, next: NextFunction) => this.execute(res, next, () => this.service.updateAdmin(req.params.id, req.body), 'Staff member updated successfully.');
  updateAdminStatus = (req: Request, res: Response, next: NextFunction) => this.execute(res, next, () => this.service.updateAdminStatus((req as any).user.sub, req.params.id, req.body), 'Staff member status updated successfully.');
}
