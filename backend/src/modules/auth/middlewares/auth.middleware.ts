/**
 * Auth Security Middlewares — re-exports shared validation + honeypot.
 */

export { honeypotTrap } from '../../../shared/middleware/honeypot.middleware';
export { validateBody } from '../../../shared/middleware/validate-request.middleware';
