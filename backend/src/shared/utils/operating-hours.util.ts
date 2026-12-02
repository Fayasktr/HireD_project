// local calendar date and operating-hours clock helpers

export interface OperatingHoursConfig {
  startTime: string;
  endTime: string;
  timeZone: string;
}

const MS_PER_MINUTE = 60 * 1000;
const MS_PER_DAY = 24 * 60 * MS_PER_MINUTE;
const localFormatters = new Map<string, Intl.DateTimeFormat>();

function parseHhMm(value: string): { hours: number; minutes: number } {
  const [h, m] = value.split(':').map(Number);
  return { hours: h ?? 0, minutes: m ?? 0 };
}

function getLocalParts(date: Date, timeZone: string) {
  let formatter = localFormatters.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-US', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    });
    if (localFormatters.size < 16) localFormatters.set(timeZone, formatter);
  }
  const parts = formatter.formatToParts(date);

  const get = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((p) => p.type === type)?.value ?? '0');

  const hour = get('hour');
  return {
    year: get('year'),
    month: get('month'),
    day: get('day'),
    hour: hour === 24 ? 0 : hour,
    minute: get('minute'),
    second: get('second'),
  };
}

// convert a local date+time in timeZone to UTC epoch ms
function zonedDateTimeToUtcMs(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  timeZone: string,
): number {
  const utcGuess = Date.UTC(year, month - 1, day, hour, minute, 0, 0);
  const local = getLocalParts(new Date(utcGuess), timeZone);
  const localAsUtc = Date.UTC(local.year, local.month - 1, local.day, local.hour, local.minute, local.second, 0);
  const offsetMs = localAsUtc - utcGuess;
  return utcGuess - offsetMs;
}

export function toLocalIsoDate(date: Date, timeZone: string): string {
  const p = getLocalParts(date, timeZone);
  const mm = String(p.month).padStart(2, '0');
  const dd = String(p.day).padStart(2, '0');
  return `${p.year}-${mm}-${dd}`;
}

export function getTomorrowIsoDate(now: Date, timeZone: string): string {
  const todayIso = toLocalIsoDate(now, timeZone);
  const [y, m, d] = todayIso.split('-').map(Number);
  const next = new Date(Date.UTC(y, m - 1, d + 1));
  return next.toISOString().slice(0, 10);
}

export function toUtcDateOnly(isoDate: string): Date {
  return new Date(`${isoDate}T00:00:00.000Z`);
}

export function isAtOrPastLocalTime(now: Date, hhmm: string, timeZone: string): boolean {
  const local = getLocalParts(now, timeZone);
  const target = parseHhMm(hhmm);
  const nowMinutes = local.hour * 60 + local.minute;
  const targetMinutes = target.hours * 60 + target.minutes;
  return nowMinutes >= targetMinutes;
}

// compute elapsed ms between start and end strictly inside daily operating hours
export function calculateOperatingElapsedMs(
  start: Date,
  end: Date,
  config: OperatingHoursConfig,
): number {
  const startMs = start.getTime();
  const endMs = end.getTime();
  if (endMs <= startMs) return 0;

  const open = parseHhMm(config.startTime);
  const close = parseHhMm(config.endTime);
  if (close.hours * 60 + close.minutes <= open.hours * 60 + open.minutes) {
    return endMs - startMs;
  }

  const startLocalDate = toLocalIsoDate(start, config.timeZone);
  const endLocalDate = toLocalIsoDate(end, config.timeZone);
  const [sy, sm, sd] = startLocalDate.split('-').map(Number);
  const [ey, em, ed] = endLocalDate.split('-').map(Number);

  let cursorMs = Date.UTC(sy, sm - 1, sd);
  const lastDayMs = Date.UTC(ey, em - 1, ed);
  let totalMs = 0;

  while (cursorMs <= lastDayMs) {
    const dayDate = new Date(cursorMs);
    const y = dayDate.getUTCFullYear();
    const m = dayDate.getUTCMonth() + 1;
    const d = dayDate.getUTCDate();

    const windowStart = zonedDateTimeToUtcMs(y, m, d, open.hours, open.minutes, config.timeZone);
    const windowEnd = zonedDateTimeToUtcMs(y, m, d, close.hours, close.minutes, config.timeZone);

    const overlapStart = Math.max(startMs, windowStart);
    const overlapEnd = Math.min(endMs, windowEnd);
    if (overlapEnd > overlapStart) {
      totalMs += overlapEnd - overlapStart;
    }

    cursorMs += MS_PER_DAY;
  }

  return totalMs;
}

// compute UTC timestamp when durationMs of operating-hours time has elapsed since start
export function calculateOperatingDueAt(
  start: Date,
  durationMs: number,
  config: OperatingHoursConfig,
): Date {
  const startMs = start.getTime();
  if (durationMs <= 0) return new Date(startMs);

  const open = parseHhMm(config.startTime);
  const close = parseHhMm(config.endTime);
  if (close.hours * 60 + close.minutes <= open.hours * 60 + open.minutes) {
    return new Date(startMs + durationMs);
  }

  const startLocalDate = toLocalIsoDate(start, config.timeZone);
  const [sy, sm, sd] = startLocalDate.split('-').map(Number);

  let cursorMs = Date.UTC(sy, sm - 1, sd);
  let remaining = durationMs;

  for (let i = 0; i < 365; i += 1) {
    const dayDate = new Date(cursorMs);
    const y = dayDate.getUTCFullYear();
    const m = dayDate.getUTCMonth() + 1;
    const d = dayDate.getUTCDate();

    const windowStart = zonedDateTimeToUtcMs(y, m, d, open.hours, open.minutes, config.timeZone);
    const windowEnd = zonedDateTimeToUtcMs(y, m, d, close.hours, close.minutes, config.timeZone);
    const dayStart = Math.max(startMs, windowStart);

    if (dayStart < windowEnd) {
      const available = windowEnd - dayStart;
      if (remaining <= available) {
        return new Date(dayStart + remaining);
      }
      remaining -= available;
    }

    cursorMs += MS_PER_DAY;
  }

  return new Date(startMs + durationMs);
}
