// The search box in the top bar (spec 2.10). It finds organizations, contacts and deals by their own names.
import { Search } from 'lucide-react';
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Link } from 'react-router';
import { useSearch } from '../../api/queries';
import type { SearchResults } from '../../api/types';

// The search waits for this long without typing, so it doesn't ask the server for every letter.
const PAUSE_MS = 200;

// The groups in the order the results list them, with the page each record opens.
const GROUPS: { key: keyof SearchResults; heading: string; path: (id: number) => string }[] = [
  { key: 'organizations', heading: 'Organizations', path: (id) => `/organizations/${id}` },
  { key: 'contacts', heading: 'Contacts', path: (id) => `/contacts/${id}` },
  { key: 'deals', heading: 'Deals', path: (id) => `/deals/${id}` },
];

// The text once the typing has paused for PAUSE_MS.
function usePaused(text: string): string {
  const [paused, setPaused] = useState(text);
  useEffect(() => {
    const timer = window.setTimeout(() => setPaused(text), PAUSE_MS);
    return () => window.clearTimeout(timer);
  }, [text]);
  return paused;
}

export function GlobalSearch() {
  const [text, setText] = useState('');
  const [open, setOpen] = useState(false);
  const query = usePaused(text.trim());
  const { data } = useSearch(query);
  const box = useRef<HTMLDivElement>(null);

  // A press anywhere outside the search box closes the results.
  useEffect(() => {
    function closeIfOutside(event: MouseEvent) {
      if (!box.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener('mousedown', closeIfOutside);
    return () => document.removeEventListener('mousedown', closeIfOutside);
  }, []);

  // Nothing shows until something is typed, and only while the box is open.
  const results = open && text.trim() !== '' ? data : undefined;
  const total = results ? GROUPS.reduce((count, { key }) => count + results[key].length, 0) : 0;

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    // Escape closes the results and keeps the text. Without preventDefault the browser would clear the box.
    if (event.key === 'Escape') {
      event.preventDefault();
      setOpen(false);
    }
  }

  return (
    <div className="global-search" ref={box}>
      <div className="search">
        <Search size={16} aria-hidden="true" />
        <input
          type="search"
          aria-label="Search"
          placeholder="Search"
          value={text}
          onChange={(event) => {
            setText(event.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
        />
      </div>
      {results ? (
        <div className="search-results">
          {total === 0 ? (
            <p className="search-none">{`No matches for "${query}".`}</p>
          ) : (
            GROUPS.filter(({ key }) => results[key].length > 0).map(({ key, heading, path }) => (
              <section key={key} className="search-group">
                <h2 className="search-heading">{heading}</h2>
                <ul>
                  {results[key].map((hit) => (
                    <li key={hit.id}>
                      <Link to={path(hit.id)} onClick={() => setOpen(false)}>
                        {hit.name}
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ))
          )}
        </div>
      ) : null}
    </div>
  );
}
