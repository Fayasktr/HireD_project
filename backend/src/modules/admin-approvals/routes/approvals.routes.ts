import { RequestHandler, Router } from 'express';
import { STAFF_ROLE_GROUPS } from '../../../shared/constants/staff-roles.js';
import { authenticateStaff } from '../../../shared/middleware/authenticate-admin.middleware.js';
import {
  validateBody,
  validateParams,
  validateQuery,
} from '../../../shared/middleware/validate-request.middleware.js';
import { ApprovalsController } from '../controllers/approvals.controller.js';
import {
  approvalIdParamSchema,
  createApprovalSchema,
  decideApprovalSchema,
  listApprovalsQuerySchema,
} from '../validations/approvals.validation.js';

export function createApprovalsRouter(
  controller: ApprovalsController,
  auth?: RequestHandler
): Router {
  const router = Router();
  const readAuth = auth ?? authenticateStaff({ allowedRoles: STAFF_ROLE_GROUPS.ALL });
  const writeAuth = auth ?? authenticateStaff({ allowedRoles: STAFF_ROLE_GROUPS.ALL });
  const decideAuth =
    auth ??
    authenticateStaff({
      allowedRoles: ['SUPER_ADMIN', 'ADMIN', 'LEAD_HEAD', 'ACCOUNTS'] as const,
    });

  router.get('/', readAuth, validateQuery(listApprovalsQuerySchema), controller.listApprovals);
  router.get('/:id', readAuth, validateParams(approvalIdParamSchema), controller.getApprovalById);
  router.post('/', writeAuth, validateBody(createApprovalSchema), controller.createApprovalRequest);
  router.post('/:id/decide', decideAuth, validateParams(approvalIdParamSchema), validateBody(decideApprovalSchema), controller.decideApproval);

  return router;
}
