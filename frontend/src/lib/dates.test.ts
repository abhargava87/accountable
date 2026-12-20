import { afterEach, describe, expect, it, vi } from 'vitest';
import { nowInputValue, toInputValue } from './dates';

afterEach(() => {
  vi.useRealTimers();
});

describe('nowInputValue', () => {
  it('gives the local date and time to the minute, in the form a datetime-local input uses', () => {
    expect(nowInputValue(new Date(2026, 11, 16, 14, 30, 45))).toBe('2026-12-16T14:30');
  });

  it('pads single-digit months, days, hours and minutes', () => {
    expect(nowInputValue(new Date(2026, 0, 5, 9, 5))).toBe('2026-01-05T09:05');
  });

  it('uses the current time when no date is given', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 20, 23, 59, 59));
    expect(nowInputValue()).toBe('2026-12-20T23:59');
  });
});

describe('toInputValue', () => {
  it('keeps the date and the time to the minute, and drops the seconds', () => {
    expect(toInputValue('2026-12-16T14:30:00')).toBe('2026-12-16T14:30');
  });

  it('drops the seconds and milliseconds from a timestamp with them', () => {
    expect(toInputValue('2026-12-16T14:30:45.123')).toBe('2026-12-16T14:30');
  });
});
