import type { ReactNode } from 'react';

export type PillTone = 'late' | 'due' | 'done' | 'lead' | 'qualified' | 'customer' | 'neutral';

// Small labels in the brand colors (spec 3.5, "Other pills").
export function Pill({ tone, children, className = '' }: { tone: PillTone; children: ReactNode; className?: string }) {
  return <span className={`pill pill-${tone} ${className}`.trim()}>{children}</span>;
}
