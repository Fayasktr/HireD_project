// re-export shared validation and admin authentication middlewares
import { ZodSchema } from 'zod';
import {
  validateBody as sharedValidateBody,
  validateParams as sharedValidateParams,
  validateQuery as sharedValidateQuery,
} from '@shared/middleware/validate-request.middleware';

export { honeypotTrap } from '@shared/middleware/honeypot.middleware';
export { authenticateAdmin } from '@shared/middleware/authenticate-admin.middleware';

export function validateBody(schema: ZodSchema) {
  return sharedValidateBody(schema);
}

export function validateParams(schema: ZodSchema) {
  return sharedValidateParams(schema);
}

export function validateQuery(schema: ZodSchema) {
  return sharedValidateQuery(schema, { guardQueryPrototypePollution: false });
}
