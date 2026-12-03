import type { RequestHandler } from 'express';
import { env } from '@config/env.config';
import {
  defaultScopeLookupRepository,
  type IScopeLookupRepository,
  type ScopedTarget,
} from '@shared/repositories/scope-lookup.repository';
import { resolveRegionScope } from '@shared/utils/region-scope.util';
import { ForbiddenError } from '@shared/errors/app.error';

export function scopeLeadHeadTarget(target: ScopedTarget, param = 'id'): RequestHandler {
  return scopeStaffTarget(target, param, ['LEAD_HEAD']);
}

export function scopeStaffTarget(
  target: ScopedTarget,
  param = 'id',
  roles = ['OPERATIONS_EXECUTIVE', 'ADMIN', 'LEAD_HEAD'],
  scopeLookup: Pick<IScopeLookupRepository, 'hasTargetRegionAccess'> = defaultScopeLookupRepository,
): RequestHandler {
  return async (req, res, next) => {
    const actor = res.locals.user ?? (req as { user?: { role?: string; regionIds?: unknown } }).user;
    if (!roles.includes(actor?.role ?? '') || (actor?.role === 'ADMIN' && !Array.isArray(actor.regionIds))) return next();

    try {
      const id = req.params[param];
      if (!id || !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) {
        throw new ForbiddenError('You do not have access to this record’s region.');
      }
      const regionIds = resolveRegionScope(actor).regionIds ?? [];
      const accessible = await scopeLookup.hasTargetRegionAccess(target, id, regionIds);
      if (!accessible) throw new ForbiddenError('You do not have access to this record’s region.');
      next();
    } catch (error) {
      next(error);
    }
  };
}

export function requireLeadHeadReviewGrant(review: 'DISCREPANCY' | 'BACKDATED_TRIP'): RequestHandler {
  return (_req, res, next) => {
    if (res.locals.user?.role === 'LEAD_HEAD' && !env.LEAD_HEAD_APPROVALS.includes(review)) {
      return next(new ForbiddenError('Lead/Head review is disabled for this workflow.'));
    }
    next();
  };
}
