import { GlobalSearch } from '../features/search/GlobalSearch';
import { UserMenu } from './UserMenu';

// The bar across the top of every signed-in page, above the page header (visual-design 3.6). The search box is on the
// left and the user menu on the right.
export function TopBar() {
  return (
    <header className="topbar">
      <GlobalSearch />
      <div className="topbar-end">
        <UserMenu />
      </div>
    </header>
  );
}
