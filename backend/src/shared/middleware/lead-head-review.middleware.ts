import type { RequestHandler } from 'express';
import { env } from '@config/env.config.js';
import { prisma } from '@shared/database/prisma.js';
import { resolveRegionScope } from '@shared/utils/region-scope.util.js';
import { ForbiddenError } from '@shared/errors/app.error.js';

type ScopedTarget = 'trip' | 'order' | 'driver' | 'company' | 'concern';

export function scopeLeadHeadTarget(target: ScopedTarget, param = 'id'): RequestHandler {
  return scopeStaffTarget(target, param, ['LEAD_HEAD']);
}

export function scopeStaffTarget(
  target: ScopedTarget,
  param = 'id',
  roles = ['OPERATIONS_EXECUTIVE', 'ADMIN', 'LEAD_HEAD'],
): RequestHandler {
  return async (req, res, next) => {
    const actor = res.locals.user ?? (req as any).user;
    if (!roles.includes(actor?.role) || (actor.role === 'ADMIN' && !Array.isArray(actor.regionIds))) return next();

    try {
      const id = req.params[param];
      if (!id || !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) {
        throw new ForbiddenError('You do not have access to this record’s region.');
      }
      const inScope = { in: resolveRegionScope(actor).regionIds ?? [] };
      const select = { id: true };
      const accessible = target === 'trip'
        ? await prisma.trip.findFirst({
            where: {
              id,
              pickupRegionId: inScope,
              AND: [
                { OR: [{ orderId: null }, { order: { pickupRegionId: inScope } }] },
                { OR: [{ recoveryOrderId: null }, { recoveryOrder: { pickupRegionId: inScope } }] },
              ],
            },
            select,
          })
        : target === 'order'
          ? await prisma.order.findFirst({ where: { id, pickupRegionId: inScope }, select })
          : target === 'concern'
            ? await prisma.concern.findFirst({ where: { id, trip: { pickupRegionId: inScope } }, select })
          : target === 'driver'
            ? await prisma.driver.findFirst({
                where: { id, OR: [{ regionId: inScope }, { assignedRegions: { some: { regionId: inScope } } }] }, select,
              })
            : await prisma.company.findFirst({ where: { id, regions: { some: { regionId: inScope } } }, select });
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
