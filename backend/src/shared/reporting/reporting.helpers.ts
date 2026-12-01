/**
 * Shared pure helpers for report analytics (rounding, pagination, date ranges).
 */

export interface ReportDateRangeFilter {
  startDate?: string;
  endDate?: string;
}

export interface ReportPaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

/**
 * Financial 2-decimal rounding helper (immune to IEEE-754 precision drift)
 */
export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/**
 * 1-decimal rounding helper for hours & averages
 */
export function round1(value: number): number {
  return Math.round((value + Number.EPSILON) * 10) / 10;
}

/**
 * Percentage helper strictly clamped between 0.00% and 100.00%
 */
export function calculatePercentage(numerator: number, denominator: number): number {
  if (denominator <= 0 || isNaN(numerator) || isNaN(denominator) || numerator <= 0) {
    return 0;
  }
  const pct = (numerator / denominator) * 100;
  return Math.max(0, Math.min(100, round2(pct)));
}

/**
 * Generic array pagination slicing helper
 */
export function paginate<T>(
  items: T[],
  page: number = 1,
  limit: number = 20
): { paginatedItems: T[]; pagination: ReportPaginationMeta } {
  const total = items.length;
  const safePage = Math.max(1, page);
  const safeLimit = Math.max(1, Math.min(100, limit));
  const totalPages = Math.ceil(total / safeLimit) || 1;
  const offset = (safePage - 1) * safeLimit;
  const paginatedItems = items.slice(offset, offset + safeLimit);

  return {
    paginatedItems,
    pagination: {
      page: safePage,
      limit: safeLimit,
      total,
      totalPages,
    },
  };
}

/**
 * Normalizes ISO date filter strings to Date boundaries
 */
export function parseDateRange(dto: ReportDateRangeFilter): { startDate?: Date; endDate?: Date } {
  let startDate: Date | undefined;
  let endDate: Date | undefined;

  if (dto.startDate) {
    startDate = dto.startDate.length === 10
      ? new Date(`${dto.startDate}T00:00:00.000Z`)
      : new Date(dto.startDate);
  }

  if (dto.endDate) {
    endDate = dto.endDate.length === 10
      ? new Date(`${dto.endDate}T23:59:59.999Z`)
      : new Date(dto.endDate);
  }

  return { startDate, endDate };
}

/**
 * Intersect optional single regionId filter with RBAC-allowed regionIds.
 */
export function resolveEffectiveRegions(
  regionId?: string,
  allowedRegionIds?: string[]
): string[] | undefined {
  if (regionId && allowedRegionIds) {
    return allowedRegionIds.includes(regionId)
      ? [regionId]
      : ['00000000-0000-0000-0000-000000000000'];
  }
  if (regionId) return [regionId];
  return allowedRegionIds;
}
