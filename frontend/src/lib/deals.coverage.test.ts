import { describe, expect, it } from 'vitest';
import type { Deal, StageInfo } from '../api/types';
import {
  applyMove,
  boardTotals,
  columnTotals,
  countOthers,
  dollarsFromHundredths,
  isOpenStage,
  sortColumn,
  totalsFor,
} from './deals';

// Today for every test, as in deals.test.ts.
const TODAY = '2026-12-16';

const STAGES: StageInfo[] = [
  { key: 'new', label: 'New', open: true, probability: 10 },
  { key: 'qualified', label: 'Qualified', open: true, probability: 25 },
  { key: 'proposal', label: 'Proposal', open: true, probability: 50 },
  { key: 'negotiation', label: 'Negotiation', open: true, probability: 75 },
  { key: 'won', label: 'Won', open: false, probability: 100 },
  { key: 'lost', label: 'Lost', open: false, probability: 0 },
];

function deal(
  overrides: Partial<Deal> & Pick<Deal, 'id' | 'stage' | 'value' | 'probability' | 'close_date' | 'position'>,
): Deal {
  return {
    name: `Deal ${overrides.id}`,
    organization: null,
    main_contact: null,
    activity_count: 0,
    added_by: null,
    ...overrides,
  };
}

const BOARD: Deal[] = [
  deal({ id: 1, stage: 'new', value: 10000, probability: 10, close_date: '2027-01-30', position: 0 }),
  deal({ id: 2, stage: 'new', value: 5000, probability: 10, close_date: '2026-12-01', position: 1 }),
  deal({ id: 3, stage: 'qualified', value: 20000, probability: 25, close_date: '2027-02-10', position: 0 }),
  deal({ id: 4, stage: 'proposal', value: 3333, probability: 50, close_date: '2026-12-10', position: 0 }),
  deal({ id: 6, stage: 'won', value: 40000, probability: 100, close_date: '2026-11-02', position: 0 }),
  deal({ id: 7, stage: 'lost', value: 9000, probability: 0, close_date: '2026-10-05', position: 0 }),
];

describe('counting the other cards in a column', () => {
  it('counts the cards in the column that are not the one being moved', () => {
    expect(countOthers(BOARD, 'new', 1)).toBe(1);
    expect(countOthers(BOARD, 'new', 2)).toBe(1);
  });

  it('counts every card when the card being moved is not in that column', () => {
    expect(countOthers(BOARD, 'new', 99)).toBe(2);
  });

  it('counts none in an empty column', () => {
    expect(countOthers(BOARD, 'negotiation', 1)).toBe(0);
  });
});

describe('ordering a column', () => {
  it('orders deals with the same position by their id', () => {
    const tied = [
      deal({ id: 9, stage: 'new', value: 1, probability: 10, close_date: '2027-01-01', position: 0 }),
      deal({ id: 4, stage: 'new', value: 1, probability: 10, close_date: '2027-01-01', position: 0 }),
    ];
    expect(sortColumn(tied, 'new').map((d) => d.id)).toEqual([4, 9]);
  });
});

describe('totals', () => {
  it('gives zeros for a column with no deals', () => {
    expect(columnTotals(BOARD, 'negotiation')).toEqual({ count: 0, value: 0, expected: 0 });
    expect(totalsFor([])).toEqual({ count: 0, value: 0, expected: 0 });
  });

  it('gives zeros for the board when no deal is open', () => {
    expect(boardTotals(BOARD.filter((d) => !isOpenStage(d.stage)))).toEqual({ count: 0, value: 0, expected: 0 });
  });

  it('rounds expected revenue to whole dollars, with halves going up', () => {
    expect(dollarsFromHundredths(0)).toBe(0);
    expect(dollarsFromHundredths(49)).toBe(0);
    expect(dollarsFromHundredths(50)).toBe(1);
    expect(dollarsFromHundredths(149)).toBe(1);
    expect(dollarsFromHundredths(150)).toBe(2);
  });

  it('treats the four stages before Won as open', () => {
    expect(isOpenStage('new')).toBe(true);
    expect(isOpenStage('negotiation')).toBe(true);
    expect(isOpenStage('won')).toBe(false);
    expect(isOpenStage('lost')).toBe(false);
  });
});

describe('moving a card', () => {
  it('leaves the board as it is when the card is not on it', () => {
    expect(applyMove(BOARD, STAGES, 404, 'new', 0, TODAY)).toBe(BOARD);
  });

  it('leaves the board as it is when the stage is not in the stage list', () => {
    expect(applyMove(BOARD, [], 1, 'new', 0, TODAY)).toBe(BOARD);
  });

  it('puts a card dropped past the end of a column at the bottom', () => {
    const moved = applyMove(BOARD, STAGES, 4, 'new', 50, TODAY);
    expect(sortColumn(moved, 'new').map((d) => d.id)).toEqual([1, 2, 4]);
    expect(moved.find((d) => d.id === 4)?.position).toBe(2);
  });

  it('puts a card dropped above the top of a column at the top', () => {
    const moved = applyMove(BOARD, STAGES, 4, 'new', -3, TODAY);
    expect(sortColumn(moved, 'new').map((d) => d.id)).toEqual([4, 1, 2]);
  });

  it('closes the gap a card leaves behind when it moves to another column', () => {
    const moved = applyMove(BOARD, STAGES, 1, 'proposal', 0, TODAY);
    expect(sortColumn(moved, 'new').map((d) => [d.id, d.position])).toEqual([[2, 0]]);
    expect(sortColumn(moved, 'proposal').map((d) => [d.id, d.position])).toEqual([
      [1, 0],
      [4, 1],
    ]);
  });

  it('sets a lost deal to close today, and so does moving a won deal to lost', () => {
    const lost = applyMove(BOARD, STAGES, 4, 'lost', null, TODAY).find((d) => d.id === 4)!;
    expect(lost.close_date).toBe(TODAY);
    expect(lost.probability).toBe(0);

    const wonToLost = applyMove(BOARD, STAGES, 6, 'lost', null, TODAY).find((d) => d.id === 6)!;
    expect(wonToLost.close_date).toBe(TODAY);
    expect(wonToLost.stage).toBe('lost');
  });

  it('sets the close date to today when a lost deal is won', () => {
    const moved = applyMove(BOARD, STAGES, 7, 'won', null, TODAY).find((d) => d.id === 7)!;
    expect(moved.close_date).toBe(TODAY);
    expect(moved.probability).toBe(100);
  });
});
