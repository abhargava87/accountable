import { describe, expect, it } from 'vitest';
import { toInputValue } from './dates';

describe('toInputValue', () => {
  it('keeps the date and the time to the minute, and drops the seconds', () => {
    expect(toInputValue('2026-12-16T14:30:00')).toBe('2026-12-16T14:30');
  });

  it('drops the seconds and milliseconds from a timestamp with them', () => {
    expect(toInputValue('2026-12-16T14:30:45.123')).toBe('2026-12-16T14:30');
  });
});
