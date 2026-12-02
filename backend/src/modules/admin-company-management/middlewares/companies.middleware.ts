/**
 * Companies middlewares — re-exports shared validation (generic messages).
 */

import { ZodSchema } from 'zod';
import {
  validateBody as sharedValidateBody,
  validateParams as sharedValidateParams,
  validateQuery as sharedValidateQuery,
} from '../../../shared/middleware/validate-request.middleware.js';

export { honeypotTrap } from '../../../shared/middleware/honeypot.middleware.js';

export function validateBody(schema: ZodSchema) {
  return sharedValidateBody(schema);
}

export function validateParams(schema: ZodSchema) {
  return sharedValidateParams(schema);
}

export function validateQuery(schema: ZodSchema) {
  return sharedValidateQuery(schema, { guardQueryPrototypePollution: false });
}
