import { NextFunction, Request, Response } from 'express';
import { AppError } from '../../../shared/errors/app.error.js';
import { sendError, sendSuccess } from '../../../shared/utils/response.util.js';
import { IApprovalsService } from '../types/approvals.types.js';

export class ApprovalsController {
  constructor(private readonly service: IApprovalsService) {}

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

  listApprovals = (req: Request, res: Response, next: NextFunction) =>
    this.execute(
      res,
      next,
      () => this.service.listApprovals(req.query as any),
      'Approval requests retrieved successfully.'
    );

  getApprovalById = (req: Request, res: Response, next: NextFunction) =>
    this.execute(
      res,
      next,
      () => this.service.getApprovalById(req.params.id),
      'Approval request retrieved successfully.'
    );

  createApprovalRequest = (req: Request, res: Response, next: NextFunction) => {
    const adminId = (req as any).user?.sub;
    return this.execute(
      res,
      next,
      () => this.service.createApprovalRequest(adminId, req.body),
      'Approval request submitted successfully.',
      201
    );
  };

  decideApproval = (req: Request, res: Response, next: NextFunction) => {
    const adminId = (req as any).user?.sub;
    const adminRole = (req as any).user?.role;
    return this.execute(
      res,
      next,
      () => this.service.decideApproval(req.params.id, adminId, req.body, adminRole),
      'Approval decision recorded successfully.'
    );
  };
}
