import type { ReactNode } from 'react';

interface PageHeaderProps {
  // A tagline, in the serif face, is used on the dashboard only. Other pages use a plain hint.
  eyebrow?: ReactNode;
  tagline?: boolean;
  title: string;
  actions?: ReactNode;
}

export function PageHeader({ eyebrow, tagline = false, title, actions }: PageHeaderProps) {
  return (
    <header className="page-head">
      <div>
        {eyebrow && <div className={tagline ? 'eyebrow' : 'hint'}>{eyebrow}</div>}
        <h1>{title}</h1>
      </div>
      {actions && <div className="page-actions">{actions}</div>}
    </header>
  );
}
