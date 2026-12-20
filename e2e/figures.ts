// Figures as the screen shows them (spec 3.5), and the API reads the dashboard specs compare against.
import { expect, type Page } from '@playwright/test';

// GET /api/<path>, through the same origin the browser uses (the frontend proxies /api).
export async function apiGet<T>(page: Page, path: string): Promise<T> {
  const response = await page.request.get(`/api${path}`);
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

// A calendar day relative to today, as yyyy-mm-dd in local time: the format of the date inputs.
export function isoDay(offsetDays: number): string {
  const date = new Date();
  date.setDate(date.getDate() + offsetDays);
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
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
