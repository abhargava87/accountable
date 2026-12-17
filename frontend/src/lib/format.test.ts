import { describe, expect, it } from 'vitest';
import { addDaysIso, formatDate, formatDateTime, formatLongDate, money, percent, plural, shortMoney } from './format';

describe('compact money', () => {
  it('keeps the dollar sign and shortens thousands and millions', () => {
    expect(shortMoney(805000)).toBe('$805k');
    expect(shortMoney(753500)).toBe('$753.5k');
    expect(shortMoney(25000)).toBe('$25k');
    expect(shortMoney(1200000)).toBe('$1.2M');
    expect(shortMoney(2000000)).toBe('$2M');
    expect(shortMoney(450)).toBe('$450');
    expect(shortMoney(0)).toBe('$0');
  });
});

describe('money and percent', () => {
  it('shows the dollar sign and thousands separators', () => {
    expect(money(12500)).toBe('$12,500');
    expect(money(0)).toBe('$0');
    expect(money(1234567)).toBe('$1,234,567');
  });

  it('shows percentages with no decimals', () => {
    expect(percent(75)).toBe('75%');
  });

  it('pluralises counts', () => {
    expect(plural(1, 'deal')).toBe('1 deal');
    expect(plural(2, 'deal')).toBe('2 deals');
    expect(plural(0, 'activity', 'activities')).toBe('0 activities');
  });
});

describe('dates', () => {
  it('formats a day', () => {
    expect(formatDate('2026-12-16')).toBe('Dec 16, 2026');
  });

  it('formats a date and time, in local time, with AM or PM', () => {
    expect(formatDateTime('2026-12-16T14:30:00')).toBe('Dec 16, 2026, 2:30 PM');
    expect(formatDateTime('2026-12-16T09:05')).toBe('Dec 16, 2026, 9:05 AM');
  });

  it('formats a long date with the weekday, for the dashboard header', () => {
    expect(formatLongDate('2026-12-16')).toBe('Wednesday, Dec 16, 2026');
  });

  it('adds days to a day without moving it across a time zone', () => {
    expect(addDaysIso('2026-12-16', 30)).toBe('2027-01-15');
    expect(addDaysIso('2026-12-16', -2)).toBe('2026-12-14');
  });
});
