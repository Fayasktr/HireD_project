export function parseLocalSchedule(date: string, time: string): Date | null {
  const normalizedTime = time.length === 5 ? `${time}:00` : time;
  const parsed = new Date(`${date}T${normalizedTime}`);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export function getLocalDateRange(date: string): { start: Date; end: Date } {
  const start = new Date(`${date}T00:00:00`);
  const end = new Date(start);
  end.setDate(end.getDate() + 1);
  return { start, end };
}

export const REPORTING_LEAD_TIME_MS = 60 * 60 * 1000;

export function computeReportingAt(startAt: Date): Date {
  return new Date(startAt.getTime() - REPORTING_LEAD_TIME_MS);
}

export function resolveScheduleWindow(input: {
  scheduledStartAt?: Date | string | null;
  scheduledEndAt?: Date | string | null;
  scheduledAt?: Date | string | null;
  reportingAt?: Date | string | null;
  etaMinutes?: number | null;
}): {
  scheduledAt: Date | null;
  scheduledStartAt: Date | null;
  scheduledEndAt: Date | null;
  reportingAt: Date | null;
} {
  const toDate = (v: Date | string | null | undefined): Date | null => {
    if (!v) return null;
    const d = v instanceof Date ? v : new Date(v);
    return Number.isNaN(d.getTime()) ? null : d;
  };

  const startAt = toDate(input.scheduledStartAt) ?? toDate(input.scheduledAt);
  if (!startAt) {
    return {
      scheduledAt: null,
      scheduledStartAt: null,
      scheduledEndAt: toDate(input.scheduledEndAt),
      reportingAt: toDate(input.reportingAt),
    };
  }

  const endAt =
    toDate(input.scheduledEndAt) ??
    (typeof input.etaMinutes === 'number' && input.etaMinutes > 0
      ? new Date(startAt.getTime() + input.etaMinutes * 60_000)
      : null);

  const reportingAt = toDate(input.reportingAt) ?? computeReportingAt(startAt);

  return {
    scheduledAt: startAt,
    scheduledStartAt: startAt,
    scheduledEndAt: endAt,
    reportingAt,
  };
}

export function formatLocalDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}
