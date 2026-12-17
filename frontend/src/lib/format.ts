// Money, percentages, counts and dates (spec 3.5). Dates arrive as "2026-12-16" or "2026-12-16T14:30:00".
import { addDays, format } from 'date-fns';

export function money(amount: number): string {
  return `$${Math.round(amount).toLocaleString('en-US')}`;
}

export function percent(value: number): string {
  return `${value}%`;
}

// Compact money for axes, funnel values and the like: "$805k", "$753.5k", "$1.2M". The dollar sign stays.
export function shortMoney(amount: number): string {
  const round = (value: number) => value.toFixed(1).replace(/\.0$/, '');
  if (amount >= 1_000_000) return `$${round(amount / 1_000_000)}M`;
  if (amount >= 1_000) return `$${round(amount / 1_000)}k`;
  return `$${Math.round(amount)}`;
}

export function plural(count: number, singular: string, pluralForm = `${singular}s`): string {
  return `${count} ${count === 1 ? singular : pluralForm}`;
}

// Parse a local calendar day. Avoids new Date("2026-12-16"), which reads as UTC.
export function parseDay(iso: string): Date {
  const [year, month, day] = iso.slice(0, 10).split('-').map(Number);
  return new Date(year, month - 1, day);
}

export function formatDate(iso: string): string {
  return format(parseDay(iso), 'MMM d, yyyy');
}

export function formatLongDate(iso: string): string {
  return format(parseDay(iso), 'EEEE, MMM d, yyyy');
}

export function formatShortDate(iso: string): string {
  return format(parseDay(iso), 'MMM d');
}

export function formatDateTime(iso: string): string {
  const [datePart, timePart = '00:00'] = iso.split('T');
  const [hour, minute] = timePart.split(':').map(Number);
  const when = parseDay(datePart);
  when.setHours(hour, minute, 0, 0);
  return format(when, 'MMM d, yyyy, h:mm a');
}

export function monthName(iso: string): string {
  return format(parseDay(iso), 'MMM');
}

export function toIsoDay(date: Date): string {
  return format(date, 'yyyy-MM-dd');
}

export function todayIso(now: Date = new Date()): string {
  return toIsoDay(now);
}

export function addDaysIso(iso: string, days: number): string {
  return toIsoDay(addDays(parseDay(iso), days));
}
