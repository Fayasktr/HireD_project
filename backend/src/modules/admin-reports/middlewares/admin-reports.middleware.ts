/**
 * Admin Reports middlewares — re-exports shared validation + admin auth.
 * Query validation surfaces the first Zod issue (pre-refactor contract).
 */

import { ZodSchema } from 'zod';
import { validateQuery as sharedValidateQuery } from '../../../shared/middleware/validate-request.middleware.js';

export { honeypotTrap } from '../../../shared/middleware/honeypot.middleware.js';
export { authenticateAdmin } from '../../../shared/middleware/authenticate-admin.middleware.js';

export function validateQuery(schema: ZodSchema) {
  return sharedValidateQuery(schema, { messageMode: 'firstIssue' });
}
