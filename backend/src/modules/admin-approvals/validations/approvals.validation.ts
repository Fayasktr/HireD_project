import { z } from 'zod';
import { ApprovalRequestType, ApprovalStatus } from '../types/approvals.types.js';

export const approvalIdParamSchema = z
  .object({
    id: z.string().uuid('Invalid approval request ID'),
  })
  .strict();

export const createApprovalSchema = z
  .object({
    requestType: z.nativeEnum(ApprovalRequestType),
    targetType: z.string().min(1, 'Target type is required').max(50),
    targetId: z.string().min(1, 'Target ID is required').max(100),
    payloadJson: z.record(z.any()),
  })
  .strict();

export const decideApprovalSchema = z
  .object({
    decision: z.enum(['APPROVE', 'REJECT']),
    rejectionReason: z.string().max(1000).optional(),
  })
  .strict()
  .refine(
    (data) => {
      if (data.decision === 'REJECT') {
        return Boolean(data.rejectionReason && data.rejectionReason.trim().length > 0);
      }
      return true;
    },
    {
      message: 'Rejection reason is mandatory when rejecting an approval request',
      path: ['rejectionReason'],
    }
  );

export const listApprovalsQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(10),
    status: z.nativeEnum(ApprovalStatus).optional(),
    requestType: z.nativeEnum(ApprovalRequestType).optional(),
    targetType: z.string().max(50).optional(),
  })
  .strict();
