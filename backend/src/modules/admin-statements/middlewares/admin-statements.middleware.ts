/**
 * Admin Statements middlewares — re-exports shared validation + admin auth.
 * Validation surfaces the first Zod issue (pre-refactor contract).
 */

import { ZodSchema } from 'zod';
import {
  validateBody as sharedValidateBody,
  validateParams as sharedValidateParams,
  validateQuery as sharedValidateQuery,
} from '../../../shared/middleware/validate-request.middleware';

export { honeypotTrap } from '../../../shared/middleware/honeypot.middleware';
export { authenticateAdmin } from '../../../shared/middleware/authenticate-admin.middleware';

const opts = { messageMode: 'firstIssue' as const };

export function validateBody(schema: ZodSchema) {
  return sharedValidateBody(schema, opts);
}
export function validateParams(schema: ZodSchema) {
  return sharedValidateParams(schema, opts);
}
export function validateQuery(schema: ZodSchema) {
  return sharedValidateQuery(schema, opts);
}
