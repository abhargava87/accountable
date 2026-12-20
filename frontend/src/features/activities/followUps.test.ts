import { describe, expect, it } from 'vitest';
import { followUpState } from './followUps';

const TODAY = '2026-12-16';

describe('followUpState', () => {
  it('has no state without a follow-up date', () => {
    expect(followUpState({ follow_up_date: null, done: false }, TODAY)).toEqual({ kind: 'none' });
  });

  it('is done once marked done, whatever the date', () => {
    expect(followUpState({ follow_up_date: '2026-12-10', done: true }, TODAY)).toEqual({
      kind: 'done',
      date: '2026-12-10',
    });
  });

  it('is overdue when past and not done', () => {
    expect(followUpState({ follow_up_date: '2026-12-15', done: false }, TODAY).kind).toBe('overdue');
  });

  it('is soon when due today or within the next 7 days, and the 7th day counts', () => {
    expect(followUpState({ follow_up_date: TODAY, done: false }, TODAY).kind).toBe('soon');
    expect(followUpState({ follow_up_date: '2026-12-23', done: false }, TODAY).kind).toBe('soon');
  });

  it('is later beyond 7 days', () => {
    expect(followUpState({ follow_up_date: '2026-12-24', done: false }, TODAY).kind).toBe('later');
  });
});
