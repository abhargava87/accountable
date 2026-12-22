// The user menu at the right of the top bar (spec 2.9, visual-design 3.6): the person's initials, and a panel with their
// name, the theme choice and Sign out.
import { useEffect, useId, useRef, useState } from 'react';
import { useMe } from '../api/queries';
import { signOut } from '../features/sign-in/session';
import { useTheme, type Theme } from '../theme/theme';

const THEME_CHOICES: { theme: Theme; label: string }[] = [
  { theme: 'light', label: 'Light' },
  { theme: 'dark', label: 'Dark' },
  { theme: 'system', label: 'System' },
];

// The first letters of the first two words of the name, so "Jane Smith" gives "JS" (spec 2.9).
export function initialsOf(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => Array.from(word)[0]?.toUpperCase() ?? '')
    .join('');
}

export function UserMenu() {
  const { data: me } = useMe();
  const { theme, setTheme } = useTheme();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const panelId = useId();

  // While the panel is open, a press outside it, or Escape, closes it.
  useEffect(() => {
    if (!open) return;
    function closeIfOutside(event: MouseEvent) {
      if (!box.current?.contains(event.target as Node)) setOpen(false);
    }
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(false);
    }
    document.addEventListener('mousedown', closeIfOutside);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('mousedown', closeIfOutside);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [open]);

  if (!me) return null;
  return (
    <div className="user-menu" ref={box}>
      <button
        type="button"
        className="user-menu-button"
        aria-label={me.name}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen(!open)}
      >
        {initialsOf(me.name)}
      </button>
      {open ? (
        <div className="user-menu-panel" id={panelId}>
          <p className="user-menu-name">{me.name}</p>
          <div className="user-menu-themes" role="group" aria-label="Theme">
            {THEME_CHOICES.map((choice) => (
              <button
                key={choice.theme}
                type="button"
                className="user-menu-theme"
                aria-pressed={theme === choice.theme}
                onClick={() => setTheme(choice.theme)}
              >
                {choice.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            className="btn-text user-menu-signout"
            onClick={() => {
              void signOut();
            }}
          >
            Sign out
          </button>
        </div>
      ) : null}
    </div>
  );
}
