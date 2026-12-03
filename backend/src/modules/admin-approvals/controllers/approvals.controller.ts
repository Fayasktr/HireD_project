import { z } from 'zod';
import { assertCompanyFinance, hasCompanyFinanceRole } from '@shared/middleware/company-finance-access.middleware';
import { hasPriceVisibility } from '@shared/constants/staff-roles';
import { NextFunction, Request, Response } from 'express';
import { STAFF_ROLE_GROUPS } from '@shared/constants/staff-roles';
import { AppError, BadRequestError, ForbiddenError } from '@shared/errors/app.error';
import { resolveRegionScope } from '@shared/utils/region-scope.util';
import { sendError, sendSuccess } from '../../../shared/utils/response.util';
import { IApprovalsService } from '../types/approvals.types';
import { HTTP_STATUS } from '@shared/constants/http-status';
import {
  ADMIN_APPROVALS_ERRORS,
  ADMIN_APPROVALS_MESSAGES,
} from '../constants/admin-approvals.constants';

export class ApprovalsController {
  constructor(private readonly service: IApprovalsService) {}

  private async execute(
    res: Response,
    next: NextFunction,
    action: () => Promise<unknown>,
    message: string,
    statusCode: number = HTTP_STATUS.OK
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

  private reviewer(res: Response) {
    const user = res.locals.user;
    return { id: user.sub, role: user.role, regionIds: resolveRegionScope(user).regionIds };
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
      throw new BadRequestError(ADMIN_APPROVALS_ERRORS.VALID_COMPANY_ID_REQUIRED);
    }
    const access = policy === 'proposal' ? 'proposal'
      : policy === 'read' && (driverChart || requestType === 'CLIENT_PRICE_CHART') ? 'charts' : 'finance';
    await assertCompanyFinance(res.locals.user, access, global ? undefined : targetId);
  }

  listApprovals = (req: Request, res: Response, next: NextFunction) =>
    this.execute(
      res,
      next,
      () => this.service.listApprovals({ ...req.query as any, statementRegionIds: this.statementRegionIds(req), companyFinanceScope: this.financeScope(res), reviewer: this.reviewer(res) }),
      ADMIN_APPROVALS_MESSAGES.LIST_RETRIEVED
    );

  getApprovalById = (req: Request, res: Response, next: NextFunction) =>
    this.execute(
      res,
      next,
      async () => {
        const record = await this.service.getApprovalById(req.params.id, this.statementRegionIds(req), this.reviewer(res));
        await this.assertApprovalScope(res, record.requestType, record.targetType, record.targetId, 'read');
        return record;
      },
      ADMIN_APPROVALS_MESSAGES.DETAIL_RETRIEVED
    );

  createApprovalRequest = (req: Request, res: Response, next: NextFunction) => {
    const adminId = (req as any).user?.sub;
    return this.execute(
      res,
      next,
      async () => {
        const { requestType, targetType } = req.body;
        if (res.locals.user.role === 'LEAD_HEAD') {
          throw new ForbiddenError(ADMIN_APPROVALS_ERRORS.LEAD_HEAD_CANNOT_CREATE);
        }
        if (['STATEMENT', 'TRIP', 'B2C_PACKAGE'].includes(targetType) ||
            ['OUTSOURCED_PAYOUT', 'BACKDATED_TRIP'].includes(requestType)) {
          throw new BadRequestError(ADMIN_APPROVALS_ERRORS.USE_WORKFLOW);
        }
        if ((['COMPANY_CREDIT_LIMIT', 'CLIENT_PRICE_CHART'].includes(requestType) && targetType !== 'COMPANY') ||
            (requestType === 'DRIVER_SALARY_CHANGE' && !['DRIVER_PAYOUT_CHART', 'DRIVER'].includes(targetType))) {
          throw new BadRequestError(ADMIN_APPROVALS_ERRORS.INVALID_APPROVAL_TARGET);
        }
        if (requestType === 'DRIVER_SALARY_CHANGE' && targetType === 'DRIVER') {
          if (!(STAFF_ROLE_GROUPS.PRICE_CHART_WRITE as readonly string[]).includes(res.locals.user.role)) {
            throw new ForbiddenError(ADMIN_APPROVALS_ERRORS.SALARY_PERCENT_FORBIDDEN);
          }
          const salaryChange = z.object({
            salaryPayoutPercent: z.number().min(0).max(100).refine(value => /^\d+(\.\d{1,2})?$/.test(String(value))),
          }).strict()
            .safeParse(req.body.payloadJson);
          if (!salaryChange.success) throw new BadRequestError(ADMIN_APPROVALS_ERRORS.INVALID_SALARY_PERCENT);
        }
        await this.assertApprovalScope(res, req.body.requestType, req.body.targetType, req.body.targetId, 'proposal');
        return this.service.createApprovalRequest(adminId, req.body, this.reviewer(res));
      },
      ADMIN_APPROVALS_MESSAGES.SUBMITTED,
      HTTP_STATUS.CREATED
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
        const record = await this.service.getApprovalById(req.params.id, scope, this.reviewer(res));
        await this.assertApprovalScope(res, record.requestType, record.targetType, record.targetId, 'decision');
        return this.service.decideApproval(req.params.id, adminId, req.body, adminRole, scope, this.reviewer(res).regionIds);
      },
      ADMIN_APPROVALS_MESSAGES.DECIDED
    );
  };
}
