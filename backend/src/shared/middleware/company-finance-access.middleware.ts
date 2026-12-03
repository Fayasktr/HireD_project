import type { Request, RequestHandler } from 'express';
import { hasPriceVisibility, STAFF_ROLE_GROUPS } from '@shared/constants/staff-roles';
import { defaultScopeLookupRepository, type IScopeLookupRepository } from '@shared/repositories/scope-lookup.repository';
import { ForbiddenError } from '@shared/errors/app.error';
import { resolveRegionScope, type RegionScopedActor } from '@shared/utils/region-scope.util';

type Actor = RegionScopedActor & { canViewPrices?: boolean };
type Policy = 'finance' | 'charts' | 'proposal';

export function hasCompanyFinanceRole(actor: Actor | undefined): boolean {
  return STAFF_ROLE_GROUPS.FINANCE.some(role => role === actor?.role);
}

export function canViewCompanyFinance(actor: Actor | undefined, companyRegionIds: string[]): boolean {
  if (!hasCompanyFinanceRole(actor)) return false;
  const { regionIds } = resolveRegionScope(actor);
  return regionIds === undefined || regionIds.some(id => companyRegionIds.includes(id));
}

export async function assertCompanyFinance(
  actor: Actor | undefined,
  policy: Policy,
  companyId?: string,
  scopeLookup: Pick<IScopeLookupRepository, 'hasCompanyRegionAccess'> = defaultScopeLookupRepository,
): Promise<void> {
  const allowed = policy === 'charts'
    ? actor?.role === 'HR' || hasPriceVisibility(actor)
    : hasCompanyFinanceRole(actor) || (policy === 'proposal' && actor?.role === 'HR');
  if (!allowed) throw new ForbiddenError('You do not have permission to access this financial data.');
  const { regionIds } = resolveRegionScope(actor);
  if (companyId && regionIds && !(await scopeLookup.hasCompanyRegionAccess(companyId, regionIds))) {
    throw new ForbiddenError('You do not have access to this company’s financial data.');
  }
}

export function requireCompanyFinance(
  policy: Policy, target: (req: Request) => string | undefined
): RequestHandler {
  return async (req, res, next) => {
    try {
      await assertCompanyFinance(res.locals.user, policy, target(req));
      next();
    } catch (error) {
      next(error);
    }
  };
}
