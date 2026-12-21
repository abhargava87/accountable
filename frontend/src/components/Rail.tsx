import { Building, CircleDollarSign, LayoutDashboard, SquareKanban, Users } from 'lucide-react';
import { NavLink } from 'react-router';
import { ThemeToggle } from './ThemeToggle';

// The icons are the ones mockup C draws (lucide names as of 1.93).
const ITEMS = [
  { to: '/dashboard', label: 'Dashboard', Icon: LayoutDashboard },
  { to: '/organizations', label: 'Organizations', Icon: Building },
  { to: '/contacts', label: 'Contacts', Icon: Users },
  { to: '/deals', label: 'Deals', Icon: CircleDollarSign },
  { to: '/pipeline', label: 'Pipeline', Icon: SquareKanban },
];

// The narrow icon rail. It doesn't expand or collapse (spec 3.6). The theme toggle sits at its foot (spec 2.4).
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
      <ThemeToggle />
    </aside>
  );
}
