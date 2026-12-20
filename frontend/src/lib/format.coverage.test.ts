import { afterEach, describe, expect, it, vi } from 'vitest';
import { addDaysIso, formatDateTime, formatShortDate, monthName, shortMoney, toIsoDay, todayIso } from './format';

afterEach(() => {
  vi.useRealTimers();
});

describe('compact money at the edges', () => {
  it('rounds small amounts to whole dollars', () => {
    expect(shortMoney(999)).toBe('$999');
    expect(shortMoney(450.6)).toBe('$451');
  });

  it('shows a thousand as $1k and a million as $1.5M, dropping a .0 decimal', () => {
    expect(shortMoney(1000)).toBe('$1k');
    expect(shortMoney(1500000)).toBe('$1.5M');
  });
});

describe('short dates and month names', () => {
  it('shows a day as the month and day, without the year', () => {
    expect(formatShortDate('2026-12-16')).toBe('Dec 16');
  });

  it('shows the month name of a date, for the dashboard tile', () => {
    expect(monthName('2026-12-16')).toBe('Dec');
    expect(monthName('2026-01-03T09:00:00')).toBe('Jan');
  });
});

describe('dates and times', () => {
  it('formats a date from a timestamp by its day alone', () => {
    expect(formatDateTime('2026-12-16T00:15:00')).toBe('Dec 16, 2026, 12:15 AM');
    expect(formatDateTime('2026-12-16T12:00')).toBe('Dec 16, 2026, 12:00 PM');
  });

  it('shows midnight when a date arrives with no time', () => {
    expect(formatDateTime('2026-12-16')).toBe('Dec 16, 2026, 12:00 AM');
  });

  it('formats a date as YYYY-MM-DD', () => {
    expect(toIsoDay(new Date(2026, 0, 5, 18, 45))).toBe('2026-01-05');
  });

  it('gives today from the clock when no date is passed', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 16, 23, 30));
    expect(todayIso()).toBe('2026-12-16');
  });

  it('gives the day of the date it is passed', () => {
    expect(todayIso(new Date(2027, 0, 1, 8, 0))).toBe('2027-01-01');
  });

  it('rolls a day over a month and a year end', () => {
    expect(addDaysIso('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDaysIso('2027-01-01', -1)).toBe('2026-12-31');
  });

  it('adds whole days across the spring clock change', () => {
    expect(addDaysIso('2026-03-07', 1)).toBe('2026-03-08');
    expect(addDaysIso('2026-03-07', 2)).toBe('2026-03-09');
  });
});
