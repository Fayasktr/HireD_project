/**
 * Admin Recovery middlewares — re-exports shared validation + admin auth.
 */

export { honeypotTrap } from '../../../shared/middleware/honeypot.middleware.js';
export {
  validateBody,
  validateParams,
  validateQuery,
} from '../../../shared/middleware/validate-request.middleware.js';
export { authenticateAdmin } from '../../../shared/middleware/authenticate-admin.middleware.js';
