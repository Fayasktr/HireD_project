import { ROUTES } from '../routes/paths';

/**
 * Defensive redirect URL validator preventing open redirect vulnerabilities
 * and protocol-relative loops.
 */
export function getSafeRedirectUrl(target: unknown): string {
  if (
    typeof target === 'string' &&
    target.startsWith('/') &&
    !target.startsWith('//') &&
    !target.includes('\\') &&
    target !== ROUTES.LOGIN &&
    target !== '/' &&
    !target.startsWith(`${ROUTES.LOGIN}?`) &&
    !target.startsWith(`${ROUTES.LOGIN}/`)
  ) {
    return target;
  }
  return ROUTES.DASHBOARD;
}

