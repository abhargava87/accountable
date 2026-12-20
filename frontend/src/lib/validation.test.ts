import { describe, expect, it } from 'vitest';
import { isBlank, isEmail, isRealIsoDate, parseDollars, parsePercent } from './validation';

describe('isBlank', () => {
  it('is blank for nothing, an empty string or spaces only', () => {
    expect(isBlank(null)).toBe(true);
    expect(isBlank(undefined)).toBe(true);
    expect(isBlank('')).toBe(true);
    expect(isBlank('   ')).toBe(true);
  });

  it('is not blank when there is text, even with spaces around it', () => {
    expect(isBlank('Acme')).toBe(false);
    expect(isBlank('  Acme  ')).toBe(false);
  });
});

describe('parseDollars', () => {
  it('reads whole dollars, with or without a dollar sign and commas', () => {
    expect(parseDollars('12500')).toBe(12500);
    expect(parseDollars('$12,500')).toBe(12500);
    expect(parseDollars(' $1,234,567 ')).toBe(1234567);
  });

  it('accepts zero', () => {
    expect(parseDollars('0')).toBe(0);
    expect(parseDollars('$0')).toBe(0);
  });

  it('refuses a blank entry, a negative amount, cents and words', () => {
    expect(parseDollars('')).toBeNull();
    expect(parseDollars('$')).toBeNull();
    expect(parseDollars('-5')).toBeNull();
    expect(parseDollars('12.50')).toBeNull();
    expect(parseDollars('lots')).toBeNull();
  });
});

describe('parsePercent', () => {
  it('reads a whole number from 0 to 100, with or without a percent sign', () => {
    expect(parsePercent('75')).toBe(75);
    expect(parsePercent('75%')).toBe(75);
    expect(parsePercent(' 0 ')).toBe(0);
    expect(parsePercent('100')).toBe(100);
  });

  it('refuses a number above 100 or below 0', () => {
    expect(parsePercent('101')).toBeNull();
    expect(parsePercent('-1')).toBeNull();
  });

  it('refuses a blank entry, a fraction and words', () => {
    expect(parsePercent('')).toBeNull();
    expect(parsePercent('%')).toBeNull();
    expect(parsePercent('50.5')).toBeNull();
    expect(parsePercent('half')).toBeNull();
  });
});

describe('isRealIsoDate', () => {
  it('accepts a real day written as YYYY-MM-DD', () => {
    expect(isRealIsoDate('2026-12-16')).toBe(true);
    expect(isRealIsoDate('2028-02-29')).toBe(true);
  });

  it('refuses a day that does not exist in that month or year', () => {
    expect(isRealIsoDate('2026-02-29')).toBe(false);
    expect(isRealIsoDate('2026-04-31')).toBe(false);
    expect(isRealIsoDate('2026-12-32')).toBe(false);
    expect(isRealIsoDate('2026-00-10')).toBe(false);
    expect(isRealIsoDate('2026-13-01')).toBe(false);
  });

  it('refuses any other layout, including a date with a time', () => {
    expect(isRealIsoDate('')).toBe(false);
    expect(isRealIsoDate('2026-1-5')).toBe(false);
    expect(isRealIsoDate('16/12/2026')).toBe(false);
    expect(isRealIsoDate('2026-12-16T10:00')).toBe(false);
  });
});

describe('isEmail', () => {
  it('accepts an address with a name, an at sign and a domain', () => {
    expect(isEmail('maya@example.com')).toBe(true);
  });

  it('ignores spaces at either end', () => {
    expect(isEmail('  maya@example.com  ')).toBe(true);
  });

  it('refuses text that does not look like an address', () => {
    expect(isEmail('')).toBe(false);
    expect(isEmail('maya')).toBe(false);
    expect(isEmail('maya@example')).toBe(false);
    expect(isEmail('@example.com')).toBe(false);
    expect(isEmail('maya example@x.com')).toBe(false);
    expect(isEmail('maya@b@c.com')).toBe(false);
    expect(isEmail('maya@example.')).toBe(false);
  });
});
