import { Building2, CircleDollarSign, Kanban, LayoutDashboard, Users } from 'lucide-react';
import { NavLink } from 'react-router';

const ITEMS = [
  { to: '/dashboard', label: 'Dashboard', Icon: LayoutDashboard },
  { to: '/organizations', label: 'Organizations', Icon: Building2 },
  { to: '/contacts', label: 'Contacts', Icon: Users },
  { to: '/deals', label: 'Deals', Icon: CircleDollarSign },
  { to: '/pipeline', label: 'Pipeline', Icon: Kanban },
];

// The narrow icon rail. It doesn't expand or collapse in the MVP (spec 3.6).
export function Rail() {
  return (
    <aside className="rail" aria-label="Main">
      <div className="brand" aria-hidden="true">
        <span className="mark">A</span>
      </div>
      <nav>
        {ITEMS.map(({ to, label, Icon }) => (
          <NavLink key={to} to={to} className="rail-link">
            <Icon size={20} aria-hidden="true" />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>
    </aside>
  );
}
