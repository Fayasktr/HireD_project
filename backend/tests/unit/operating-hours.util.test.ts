import { describe, expect, it } from 'vitest';
import {
  calculateOperatingElapsedMs,
  getTomorrowIsoDate,
  isAtOrPastLocalTime,
  toLocalIsoDate,
} from '../../src/shared/utils/operating-hours.util';

const IST_CONFIG = {
  startTime: '09:00',
  endTime: '21:00',
  timeZone: 'Asia/Kolkata',
};

const HOUR_MS = 60 * 60 * 1000;

describe('operating-hours.util', () => {
  it('converts UTC timestamps to IST local calendar dates', () => {
    // 2026-11-23 19:00 UTC is 2026-11-24 00:30 IST
    const dt = new Date('2026-11-23T19:00:00.000Z');
    expect(toLocalIsoDate(dt, 'Asia/Kolkata')).toBe('2026-11-24');
    expect(toLocalIsoDate(dt, 'UTC')).toBe('2026-11-23');
    expect(toLocalIsoDate(dt, 'Asia/Kolkata')).toBe('2026-11-24');
    expect(getTomorrowIsoDate(dt, 'Asia/Kolkata')).toBe('2026-11-25');
  });

  it('detects 6:00 PM IST prompt boundary accurately', () => {
    // 12:29 UTC = 17:59 IST
    expect(isAtOrPastLocalTime(new Date('2026-11-23T12:29:00.000Z'), '18:00', 'Asia/Kolkata')).toBe(false);
    // 12:30 UTC = 18:00 IST
    expect(isAtOrPastLocalTime(new Date('2026-11-23T12:30:00.000Z'), '18:00', 'Asia/Kolkata')).toBe(true);
    // 13:15 UTC = 18:45 IST
    expect(isAtOrPastLocalTime(new Date('2026-11-23T13:15:00.000Z'), '18:00', 'Asia/Kolkata')).toBe(true);
  });

  it('counts elapsed operating hours within the same day', () => {
    // 10:00 IST to 13:00 IST = 3 hours
    const start = new Date('2026-11-23T04:30:00.000Z');
    const end = new Date('2026-11-23T07:30:00.000Z');
    expect(calculateOperatingElapsedMs(start, end, IST_CONFIG)).toBe(3 * HOUR_MS);
  });

  it('pauses the 3-hour clock outside 09:00-21:00 IST overnight', () => {
    // 20:00 IST on Nov 23 -> 1 hour before 21:00 close
    // 09:00 IST to 11:00 IST on Nov 24 -> 2 hours
    // Total = exactly 3 operating hours
    const start = new Date('2026-11-23T14:30:00.000Z');
    const beforeThreshold = new Date('2026-11-24T05:29:00.000Z'); // 10:59 IST = 2h 59m
    const atThreshold = new Date('2026-11-24T05:30:00.000Z'); // 11:00 IST = 3h 00m

    expect(calculateOperatingElapsedMs(start, beforeThreshold, IST_CONFIG)).toBe(
      3 * HOUR_MS - 60 * 1000,
    );
    expect(calculateOperatingElapsedMs(start, atThreshold, IST_CONFIG)).toBe(3 * HOUR_MS);
  });

  it('returns 0 when request is submitted and checked completely after operating hours', () => {
    // 21:30 IST to 23:30 IST
    const start = new Date('2026-11-23T16:00:00.000Z');
    const end = new Date('2026-11-23T18:00:00.000Z');
    expect(calculateOperatingElapsedMs(start, end, IST_CONFIG)).toBe(0);
  });

  it('accumulates across multiple days', () => {
    // Nov 23 20:00 IST (1h) + Nov 24 full 12h + Nov 25 10:00 IST (1h) = 14h
    const start = new Date('2026-11-23T14:30:00.000Z');
    const end = new Date('2026-11-25T04:30:00.000Z');
    expect(calculateOperatingElapsedMs(start, end, IST_CONFIG)).toBe(14 * HOUR_MS);
  });
});
