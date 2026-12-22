import { describe, expect, it } from 'vitest';
import type { Deal, StageInfo } from '../api/types';
import { applyMove, boardTotals, columnTotals, expectedHundredths, isLate, sortColumn } from './deals';

// Today for every test. The fixture's figures were checked by hand against rules.py.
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

const FIXTURE: Deal[] = [
  deal({ id: 1, stage: 'new', value: 10000, probability: 10, close_date: '2027-01-30', position: 0 }),
  deal({ id: 2, stage: 'new', value: 5000, probability: 10, close_date: '2026-12-01', position: 1 }), // late
  deal({ id: 3, stage: 'qualified', value: 20000, probability: 25, close_date: '2027-02-10', position: 0 }),
  deal({ id: 4, stage: 'proposal', value: 3333, probability: 50, close_date: '2026-12-10', position: 0 }), // late
  deal({ id: 5, stage: 'negotiation', value: 8000, probability: 75, close_date: '2026-12-20', position: 0 }),
  deal({ id: 6, stage: 'won', value: 40000, probability: 100, close_date: '2026-11-02', position: 0 }),
  deal({ id: 7, stage: 'lost', value: 9000, probability: 0, close_date: '2026-10-05', position: 0 }),
  deal({ id: 8, stage: 'negotiation', value: 1001, probability: 75, close_date: '2027-03-03', position: 1 }),
];

describe('late deals (R7)', () => {
  it('flags an open deal whose close date is before today', () => {
    expect(isLate(FIXTURE[1], TODAY)).toBe(true);
    expect(isLate(FIXTURE[0], TODAY)).toBe(false);
  });

  it('never flags a deal due today, or a won or lost deal', () => {
    expect(
      isLate(deal({ id: 9, stage: 'negotiation', value: 1, probability: 75, close_date: TODAY, position: 0 }), TODAY),
    ).toBe(false);
    expect(isLate(FIXTURE[5], TODAY)).toBe(false);
    expect(isLate(FIXTURE[6], TODAY)).toBe(false);
  });
});

describe('expected revenue and totals (R8)', () => {
  it('is value times probability over 100', () => {
    expect(expectedHundredths(FIXTURE[0])).toBe(100000); // $10,000 at 10% is $1,000
  });

  it('gives each column its own count, value and expected revenue', () => {
    expect(columnTotals(FIXTURE, 'new')).toEqual({ count: 2, value: 15000, expected: 1500 });
    expect(columnTotals(FIXTURE, 'proposal')).toEqual({ count: 1, value: 3333, expected: 1667 }); // $1,666.50 rounds up
    expect(columnTotals(FIXTURE, 'negotiation')).toEqual({ count: 2, value: 9001, expected: 6751 }); // $6,750.75
    expect(columnTotals(FIXTURE, 'won')).toEqual({ count: 1, value: 40000, expected: 40000 });
  });

  it('totals only the open deals for the board', () => {
    expect(boardTotals(FIXTURE)).toEqual({ count: 6, value: 47334, expected: 14917 }); // $14,917.25
  });

  it('keeps the same figures when the board is totalled from the sorted columns', () => {
    const ordered = ['new', 'qualified', 'proposal', 'negotiation'].flatMap((stage) =>
      sortColumn(FIXTURE, stage as Deal['stage']),
    );
    expect(boardTotals(ordered)).toEqual(boardTotals(FIXTURE));
  });
});

describe('applying a move locally', () => {
  it('moves a deal to another stage with that stage probability and updates both columns', () => {
    const moved = applyMove(FIXTURE, STAGES, 4, 'negotiation', 0, TODAY);
    const target = sortColumn(moved, 'negotiation');
    expect(target.map((d) => [d.id, d.position])).toEqual([
      [4, 0],
      [5, 1],
      [8, 2],
    ]);
    expect(moved.find((d) => d.id === 4)?.probability).toBe(75);
    expect(columnTotals(moved, 'proposal')).toEqual({ count: 0, value: 0, expected: 0 });
  });

  it('changes the board totals as soon as a card moves', () => {
    const moved = applyMove(FIXTURE, STAGES, 4, 'negotiation', 0, TODAY);
    expect(boardTotals(moved)).toEqual({ count: 6, value: 47334, expected: 15751 }); // expected $15,750.50 rounds up
  });

  it('keeps a late deal late when it moves between open stages', () => {
    const moved = applyMove(FIXTURE, STAGES, 4, 'negotiation', 0, TODAY);
    expect(
      isLate(
        moved.find((d) => d.id === 4)!,
        TODAY,
      ),
    ).toBe(true);
  });

  it('sets the close date to today when a deal is won, and clears its late flag', () => {
    const moved = applyMove(FIXTURE, STAGES, 3, 'won', null, TODAY);
    const won = moved.find((d) => d.id === 3)!;
    expect(won.close_date).toBe(TODAY);
    expect(won.probability).toBe(100);
    expect(isLate(won, TODAY)).toBe(false);
  });

  it('gives a reopened deal a close date 30 days out and its stage probability', () => {
    const moved = applyMove(FIXTURE, STAGES, 6, 'proposal', null, TODAY);
    const reopened = moved.find((d) => d.id === 6)!;
    expect(reopened.close_date).toBe('2027-01-15');
    expect(reopened.probability).toBe(50);
  });

  it('places a dropped card within its column and renumbers the column it left', () => {
    const moved = applyMove(FIXTURE, STAGES, 1, 'new', 1, TODAY);
    expect(sortColumn(moved, 'new').map((d) => [d.id, d.position])).toEqual([
      [2, 0],
      [1, 1],
    ]);
  });

  it('puts a card dropped at the top of a column first', () => {
    const moved = applyMove(FIXTURE, STAGES, 2, 'qualified', 0, TODAY);
    expect(sortColumn(moved, 'qualified').map((d) => d.id)).toEqual([2, 3]);
    expect(sortColumn(moved, 'new').map((d) => [d.id, d.position])).toEqual([[1, 0]]);
  });
});
