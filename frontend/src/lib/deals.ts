// Deal figures in the browser (spec 2.2 R1, R3, R4, R7, R8). The server uses the same formulas (rules.py),
// so the board and the dashboard agree. The server's answer always replaces these figures after a move.
import type { Deal, StageInfo, StageKey } from '../api/types';
import { addDaysIso } from './format';

export const OPEN_STAGE_KEYS: StageKey[] = ['new', 'qualified', 'proposal', 'negotiation'];
export const REOPEN_DAYS = 30;

export interface Totals {
  count: number;
  value: number;
  expected: number;
}

export function isOpenStage(stage: StageKey): boolean {
  return OPEN_STAGE_KEYS.includes(stage);
}

// R7: an open deal whose close date is before today. Dates are "YYYY-MM-DD", so they compare as text.
export function isLate(deal: Pick<Deal, 'stage' | 'close_date'>, today: string): boolean {
  return isOpenStage(deal.stage) && deal.close_date < today;
}

// R8: value times probability, in hundredths of a dollar, so totals stay exact.
export function expectedHundredths(deal: Pick<Deal, 'value' | 'probability'>): number {
  return deal.value * deal.probability;
}

// Totals are summed exactly, then rounded to whole dollars, halves up. Same as rules.dollars_from_hundredths.
export function dollarsFromHundredths(hundredths: number): number {
  return Math.floor((hundredths + 50) / 100);
}

export function totalsFor(deals: Deal[]): Totals {
  return {
    count: deals.length,
    value: deals.reduce((sum, deal) => sum + deal.value, 0),
    expected: dollarsFromHundredths(deals.reduce((sum, deal) => sum + expectedHundredths(deal), 0)),
  };
}

export function columnTotals(deals: Deal[], stage: StageKey): Totals {
  return totalsFor(deals.filter((deal) => deal.stage === stage));
}

export function boardTotals(deals: Deal[]): Totals {
  return totalsFor(deals.filter((deal) => isOpenStage(deal.stage)));
}

// How many cards a column holds without the one being moved: where a keyboard move can go down to.
export function countOthers(deals: Deal[], stage: StageKey, dealId: number): number {
  return deals.filter((deal) => deal.stage === stage && deal.id !== dealId).length;
}

export function sortColumn(deals: Deal[], stage: StageKey): Deal[] {
  return deals.filter((deal) => deal.stage === stage).sort((a, b) => a.position - b.position || a.id - b.id);
}

// The browser's copy of a drag: the same result the server gives (R1, R3, R4 and positions).
// `index` is the drop position in the target column, or null for the bottom.
export function applyMove(
  deals: Deal[],
  stages: StageInfo[],
  dealId: number,
  toStage: StageKey,
  index: number | null,
  today: string,
): Deal[] {
  const moving = deals.find((deal) => deal.id === dealId);
  if (!moving) return deals;
  const fromStage = moving.stage;
  const target = stages.find((stage) => stage.key === toStage);
  if (!target) return deals;

  let changed: Deal = moving;
  if (fromStage !== toStage) {
    const reopening = !isOpenStage(fromStage) && isOpenStage(toStage);
    changed = {
      ...moving,
      stage: toStage,
      probability: target.probability,
      close_date: !target.open ? today : reopening ? addDaysIso(today, REOPEN_DAYS) : moving.close_date,
    };
  }

  const others = sortColumn(
    deals.filter((deal) => deal.id !== dealId),
    toStage,
  );
  const slot = index === null ? others.length : Math.max(0, Math.min(index, others.length));
  const column = [...others.slice(0, slot), changed, ...others.slice(slot)];
  const positions = new Map<number, number>(column.map((deal, position) => [deal.id, position]));

  const remaining =
    fromStage === toStage
      ? []
      : sortColumn(
          deals.filter((deal) => deal.stage === fromStage && deal.id !== dealId),
          fromStage,
        );
  const renumberedRemaining = new Map<number, number>(remaining.map((deal, position) => [deal.id, position]));

  return deals.map((deal) => {
    if (deal.id === dealId) return { ...changed, position: positions.get(dealId) ?? 0 };
    if (positions.has(deal.id)) return { ...deal, position: positions.get(deal.id) ?? deal.position };
    if (renumberedRemaining.has(deal.id))
      return { ...deal, position: renumberedRemaining.get(deal.id) ?? deal.position };
    return deal;
  });
}
