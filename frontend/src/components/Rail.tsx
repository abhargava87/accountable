import { Building, CircleDollarSign, LayoutDashboard, SquareKanban, Users } from 'lucide-react';
import { NavLink } from 'react-router';

// The icons are the ones mockup C draws (lucide names as of 1.93).
const ITEMS = [
  { to: '/dashboard', label: 'Dashboard', Icon: LayoutDashboard },
  { to: '/organizations', label: 'Organizations', Icon: Building },
  { to: '/contacts', label: 'Contacts', Icon: Users },
  { to: '/deals', label: 'Deals', Icon: CircleDollarSign },
  { to: '/pipeline', label: 'Pipeline', Icon: SquareKanban },
];

// The narrow icon rail. It doesn't expand or collapse, and it has no controls: the theme and sign-out are in the user menu
// (spec 2.9, 3.6).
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
