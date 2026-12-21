import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../theme/theme';

// The light and dark switch at the foot of the rail (spec 2.4). Its label names the mode it switches to.
export function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  const isDark = theme === 'dark';
  return (
    <button type="button" className="theme-toggle" onClick={() => setTheme(isDark ? 'light' : 'dark')}>
      {isDark ? <Sun size={20} aria-hidden="true" /> : <Moon size={20} aria-hidden="true" />}
      <span>{isDark ? 'Light' : 'Dark'}</span>
    </button>
  );
}
