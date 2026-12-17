// The browser's checks. They give the same messages as the server (spec 2.7), and the server still checks everything.

export const MESSAGES = {
  name: 'Enter a name.',
  email: 'Enter a valid email address.',
  dollars: 'Enter a whole dollar amount, zero or more.',
  percent: 'Enter a whole number from 0 to 100.',
  date: 'Enter a valid date.',
  dateTime: 'Enter a valid date and time.',
  closeDate: 'Enter a close date.',
  organization: 'Choose an organization.',
  mainContact: 'Choose a main contact.',
  stage: 'Choose a stage.',
  status: 'Choose a status.',
  description: 'Enter a description.',
  kind: 'Choose a type.',
} as const;

export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isBlank(text: string | null | undefined): boolean {
  return !text || text.trim() === '';
}

// Whole dollars, zero or more. Commas and a dollar sign are allowed, as people type them.
export function parseDollars(text: string): number | null {
  const cleaned = text.trim().replace(/[$,\s]/g, '');
  if (!/^\d+$/.test(cleaned)) return null;
  return Number(cleaned);
}

export function parsePercent(text: string): number | null {
  const cleaned = text.trim().replace(/%/g, '');
  if (!/^\d+$/.test(cleaned)) return null;
  const value = Number(cleaned);
  return value >= 0 && value <= 100 ? value : null;
}

export function isRealIsoDate(text: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return false;
  const [year, month, day] = text.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
}

export function isEmail(text: string): boolean {
  return EMAIL_PATTERN.test(text.trim());
}
