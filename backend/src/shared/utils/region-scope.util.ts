import { ForbiddenError } from '@/shared/errors/app.error.js';

export interface RegionScopedActor {
  role?: string;
  regionIds?: string[];
}

export interface ResolvedRegionScope {
  regionIds: string[] | undefined;
  empty: boolean;
}

// resolve region filter for staff actor
export function resolveRegionScope(
  actor: RegionScopedActor | undefined | null,
  requestedRegionId?: string
): ResolvedRegionScope {
  if (!actor || actor.role === 'SUPER_ADMIN') {
    return {
      regionIds: requestedRegionId ? [requestedRegionId] : undefined,
      empty: false,
    };
  }

  const assigned = Array.isArray(actor.regionIds) ? actor.regionIds : [];
  if (requestedRegionId) {
    if (!assigned.includes(requestedRegionId)) {
      throw new ForbiddenError('You do not have access to the requested region.');
    }
    return { regionIds: [requestedRegionId], empty: false };
  }

  if (assigned.length === 0) {
    return { regionIds: [], empty: true };
  }

  return { regionIds: assigned, empty: false };
}
