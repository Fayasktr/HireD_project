/**
 * Auth Security Middlewares — re-exports shared validation + honeypot.
 */

export { honeypotTrap } from '../../../shared/middleware/honeypot.middleware.js';
export { validateBody } from '../../../shared/middleware/validate-request.middleware.js';
