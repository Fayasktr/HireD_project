import { BadRequestError } from '../../../shared/errors/app.error.js';

export interface WalletDateRange {
  from: Date;
  to: Date;
}

function parseUtcTimestamp(value: unknown): Date | null {
  if (typeof value !== 'string' || value.trim() === '' || !value.endsWith('Z')) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function parseWalletDateRange(query: unknown): WalletDateRange {
  const values = query as { from?: unknown; to?: unknown };
  const from = parseUtcTimestamp(values.from);
  const to = parseUtcTimestamp(values.to);
  if (!from || !to || from >= to) throw new BadRequestError('Invalid date range');
  return { from, to };
}
