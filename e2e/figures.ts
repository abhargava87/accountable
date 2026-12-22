// Figures as the screen shows them (spec 3.5), and the API reads the dashboard specs compare against.
import { expect, type Page } from '@playwright/test';
import { authorization, TEAM_ZONE } from './account';

// GET /api/<path>, through the same origin the browser uses (the frontend proxies /api), signed in as the test account.
export async function apiGet<T>(page: Page, path: string): Promise<T> {
  const response = await page.request.get(`/api${path}`, { headers: authorization() });
  expect(response.ok(), `GET /api${path}`).toBe(true);
  return (await response.json()) as T;
}

export function money(amount: number): string {
  return `$${Math.round(amount).toLocaleString('en-US')}`;
}

// The funnel's short form: "$805k", "$753.5k".
export function shortMoney(amount: number): string {
  return amount >= 1000 ? `$${(amount / 1000).toFixed(1).replace(/\.0$/, '')}k` : money(amount);
}

export function plural(count: number, singular: string): string {
  return `${count} ${count === 1 ? singular : `${singular}s`}`;
}

// The team's today, as the backend counts it: the calendar day in the team's zone (spec 2.6). Not the browser's day.
function teamToday(): { year: number; month: number; day: number } {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: TEAM_ZONE,
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
  }).formatToParts(new Date());
  const value = (type: string) => Number(parts.find((part) => part.type === type)?.value);
  return { year: value('year'), month: value('month'), day: value('day') };
}

// A calendar day relative to the team's today, as yyyy-mm-dd: the format of the date inputs.
export function isoDay(offsetDays: number): string {
  const { year, month, day } = teamToday();
  return new Date(Date.UTC(year, month - 1, day + offsetDays)).toISOString().slice(0, 10);
}

// A day relative to the team's today, as the app shows it, e.g. "Dec 17, 2026".
export function dateLabel(offsetDays: number): string {
  return new Date(`${isoDay(offsetDays)}T00:00:00Z`).toLocaleDateString('en-US', {
    timeZone: 'UTC',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

// The shapes the dashboard specs read from the API (spec 3.3). Only the parts they use.
export interface DashboardApi {
  today: string;
  open_pipeline: { count: number; value: number };
  expected_revenue: number;
  stage_strip: { stage: string; label: string; count: number; value: number }[];
  won_last_12_months: { count: number; value: number };
  won_this_month: { value: number };
  follow_ups: { count: number; overdue_count: number; items: { description: string }[] };
  funnel: { stage: string; label: string; count: number; value: number; share: number }[];
}

export interface DealApi {
  id: number;
  name: string;
  stage: string;
  value: number;
  probability: number;
}
