import { z } from 'zod';
import { assertCompanyFinance, hasCompanyFinanceRole } from '@shared/middleware/company-finance-access.middleware.js';
import { hasPriceVisibility } from '@shared/constants/staff-roles.js';
import { NextFunction, Request, Response } from 'express';
import { STAFF_ROLE_GROUPS } from '@shared/constants/staff-roles.js';
import { AppError, BadRequestError } from '@shared/errors/app.error.js';
import { resolveRegionScope } from '@shared/utils/region-scope.util.js';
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

  private statementRegionIds(req: Request): string[] | undefined {
    const user = (req as any).user;
    if (!STAFF_ROLE_GROUPS.FINANCE.some(role => role === user?.role)) return [];
    return resolveRegionScope(user).regionIds;
  }

  private financeScope(res: Response) {
    const user = res.locals.user;
    const { regionIds } = resolveRegionScope(user);
    return {
      regionIds,
      credit: hasCompanyFinanceRole(user),
      charts: user?.role === 'HR' || hasPriceVisibility(user),
    };
  }

  private async assertApprovalScope(res: Response, requestType: string, targetType: string, targetId: string, policy: 'read' | 'proposal' | 'decision') {
    const driverChart = requestType === 'DRIVER_SALARY_CHANGE' && targetType === 'DRIVER_PAYOUT_CHART';
    if (!driverChart && requestType !== 'COMPANY_CREDIT_LIMIT' && requestType !== 'CLIENT_PRICE_CHART') return;
    const global = driverChart || (requestType === 'CLIENT_PRICE_CHART' && targetId === 'GLOBAL');
    if (!global && !z.string().uuid().safeParse(targetId).success) {
      throw new BadRequestError('A valid company ID is required.');
    }
    const access = policy === 'proposal' ? 'proposal'
      : policy === 'read' && (driverChart || requestType === 'CLIENT_PRICE_CHART') ? 'charts' : 'finance';
    await assertCompanyFinance(res.locals.user, access, global ? undefined : targetId);
  }

  listApprovals = (req: Request, res: Response, next: NextFunction) =>
    this.execute(
      res,
      next,
      () => this.service.listApprovals({ ...req.query as any, statementRegionIds: this.statementRegionIds(req), companyFinanceScope: this.financeScope(res) }),
      'Approval requests retrieved successfully.'
    );

  getApprovalById = (req: Request, res: Response, next: NextFunction) =>
    this.execute(
      res,
      next,
      async () => {
        const record = await this.service.getApprovalById(req.params.id, this.statementRegionIds(req));
        await this.assertApprovalScope(res, record.requestType, record.targetType, record.targetId, 'read');
        return record;
      },
      'Approval request retrieved successfully.'
    );

  createApprovalRequest = (req: Request, res: Response, next: NextFunction) => {
    const adminId = (req as any).user?.sub;
    return this.execute(
      res,
      next,
      async () => {
        if (req.body.targetType === 'STATEMENT') {
          throw new BadRequestError('Submit statements for approval from the Statements desk.');
        }
        await this.assertApprovalScope(res, req.body.requestType, req.body.targetType, req.body.targetId, 'proposal');
        return this.service.createApprovalRequest(adminId, req.body);
      },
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
      async () => {
        const scope = this.statementRegionIds(req);
        const record = await this.service.getApprovalById(req.params.id, scope);
        await this.assertApprovalScope(res, record.requestType, record.targetType, record.targetId, 'decision');
        return this.service.decideApproval(req.params.id, adminId, req.body, adminRole, scope);
      },
      'Approval decision recorded successfully.'
    );
  };
}
