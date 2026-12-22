# Plan: sign-in, search and a user menu

## Files that change

Three phases, run in the order under Order of work. Within a phase each file belongs to one part, so the parts can be built at the same time without two agents editing one file. A file can appear again in a later phase. Paths are from the repo root. "New" means the file doesn't exist yet.

### Phase 1: sign-in and the database

**1A. Database, settings and migrations (backend)**
- `backend/config.py`: read `.env` at the repo root with a small parser (no package). Variables already set in the environment win. Settings: `DATABASE_URL` (required; replaces `ACCOUNTABLE_DB_PATH`), `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `ACCOUNTABLE_TIME_ZONE` (checked at startup), the ports, and the allowed hosts, which add `RENDER_EXTERNAL_HOSTNAME` when Render sets it.
- `backend/db.py`: one engine from `DATABASE_URL`, SQLite or Postgres (psycopg). On Postgres, the Core tables go in an `accountable` schema through `schema_translate_map`, which Supabase's Data API doesn't expose (Risk 1). `pool_pre_ping` on.
- `backend/migrations.py` (new): numbered steps written in Core, a `schema_migrations` table, and each pending step run in its own transaction at startup. Step 1 creates the tables, which `seed.py` creates today with `create_all`.
- `backend/tables.py`: `created_by` and `updated_by` (nullable text) on organizations, contacts, deals and activities. New `people` table: `id` (the Supabase user id), `display_name`, `updated_at`.
- `backend/clock.py`: `now()` in `ACCOUNTABLE_TIME_ZONE`, returned as a naive time, so every date the app shows uses the team's zone.
- `backend/seed.py`: `reset()` takes "now" from the team zone. Refuses to run when `DATABASE_URL` is any Postgres URL, not only Supabase's (a host name can't fool it). Sample data loads when every table is empty, checked after migrations.
- `backend/main.py`: the lifespan runs migrations, then seeds if empty. Every router gets `dependencies=[Depends(current_person)]`, except `/api/health`. The `me` router is included with 1B. Serve `frontend/dist` with a fallback to `index.html` for paths outside `/api`, when the folder exists. The host check uses the config's hosts.
- `pyproject.toml`, `uv.lock`: add `psycopg[binary]` and `tzdata`, and move `httpx` from the dev group to the runtime dependencies (see Risk 10).
- `backend/tests/conftest.py`: each test gets its own SQLite URL under `tmp_path`, sets `SUPABASE_URL` to empty, and overrides `current_person` with a fixed person (id `test-user`, name "Test User"). A second fixture gives a client with no override, for the sign-in tests.
- `backend/tests/test_seed.py`, `test_startup.py`: edit for `DATABASE_URL` and the Postgres refusal.
- `backend/tests/test_config.py`, `test_clock.py`, `test_migrations.py`, `test_static.py`, `test_postgres.py`: new. `test_postgres.py` is skipped unless `ACCOUNTABLE_TEST_POSTGRES_URL` is set (Risk 8).

**1B. Sign-in on the backend**
- `backend/auth.py` (new): `current_person()` reads the bearer token and calls `GET {SUPABASE_URL}/auth/v1/user` with the publishable key in `apikey`, through httpx with a 5-second timeout. It returns `Person(id, name)`. The name is `user_metadata.full_name`, else the part of the email before the @ (Risk 3). A missing or refused token gives 401. When Supabase can't be reached it gives 503 with "Accountable can't reach sign-in. Check the internet connection, then try again." Verified tokens are cached for 60 seconds by a hash of the token (Risk 4).
- `backend/people.py` (new): `remember(conn, person)` writes the `people` row on each signed-in request, when the name has changed. `names_for(conn, ids)` returns `{id: name}` in one query.
- `backend/routers/me.py` (new): `GET /api/me` returns `{"name", "today", "now"}`, with `today` as `YYYY-MM-DD` and `now` as `YYYY-MM-DDTHH:MM`, both in the team zone.
- `backend/tests/test_auth.py`, `test_people.py`, `test_api_me.py`, `test_api_signed_out.py`: new.

**1C. Who added each record (backend)**
- `backend/routers/organizations.py`, `contacts.py`, `deals.py`, `activities.py`: take `person` from `current_person`. Set `created_by` on create and `updated_by` on every change. The move endpoint records the person who moved the deal on the stage change entry.
- `backend/rules.py`: the create, update, move and activity functions take the person's id and write it to every row they create, including stage change entries.
- `backend/views.py`: each record and timeline entry gets `added_by`, the display name or null, from `people.names_for` in one query.
- `backend/schemas.py`: `added_by: str | None` on the response models.
- `backend/tests/test_added_by.py`: new. `backend/tests/test_timeline.py`: edit.

**1D. Sign-in in the browser (frontend)**
- `frontend/vite.config.ts`: set `envDir` to the repo root, so `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` are read from `.env`.
- `frontend/src/features/sign-in/session.ts` (new): keeps the session in localStorage. Signs in with `POST {SUPABASE_URL}/auth/v1/token?grant_type=password`, refreshes the access token before it expires, and gives the client the token. Plain `fetch`, no supabase-js.
- `frontend/src/features/sign-in/SignInPage.tsx` (new): Email, Password, Sign in, and the messages in spec 2.9.
- `frontend/src/features/sign-in/SignInGate.tsx` (new): no session shows the sign-in page. A session loads `useMe()` and then renders the page. A 401 goes back to sign-in.
- `frontend/src/features/sign-in/session.test.ts`, `SignInPage.test.tsx`: new.
- `frontend/src/api/client.ts`: sends `Authorization: Bearer`. A 401 ends the session. `frontend/src/api/client.test.ts`: new.
- `frontend/src/api/queries.ts`: `useMe()`.
- `frontend/src/api/types.ts`: the `Me` type, and `added_by` on the organization, contact, deal and activity types.
- `frontend/src/routes.tsx`: every route under `AppShell` is wrapped in `SignInGate`.
- `frontend/src/App.tsx`: adds the session provider. `frontend/src/App.test.tsx`: edit.
- `frontend/src/test/renderWithData.tsx`, `renderAt.tsx`, `fixtures.ts`: a signed-in session and a `Me` fixture.

**1E. Team time zone and "Added by" on the screens (frontend)**
- `frontend/src/lib/format.ts`: `todayIso()` takes the team's today as an argument. The browser-clock default goes.
- `frontend/src/lib/dates.ts`: `nowInputValue()` takes the team's now, which is the default time in the activity dialog.
- `frontend/src/features/pipeline/PipelinePage.tsx`, `features/deals/DealsPage.tsx`, `DealPage.tsx`, `DealForm.tsx`, `features/activities/ActivityDialog.tsx`, `Timeline.tsx`: take "today" and "now" from `useMe()`, not the browser clock. Their default parameters go.
- `frontend/src/features/organizations/OrganizationPage.tsx`, `features/contacts/ContactPage.tsx`, `features/deals/DealPage.tsx`: an "Added by Jane Smith" line in the details. `Timeline.tsx` shows the same line after each entry's date and time.
- Tests: `lib/format.test.ts`, `lib/dates.test.ts`, and the existing `.test.tsx` beside each file above.

**1F. Test stack and sign-in for tests**
- `e2e/fake-supabase.py` (new): a small server with `/auth/v1/token` (password and refresh), `/auth/v1/user` and `/auth/v1/logout`, and CORS for the frontend. It has one test account, `tester@example.com`, named "Test User". It refuses any other account. Logout forgets only the token it was sent, so one test can't sign the others out (Risk 6).
- `e2e/global-setup.ts` (new): signs in once through the real form and saves the browser state to `e2e/.auth/`.
- `e2e/playwright.config.ts`: starts the fake server. The backend gets `DATABASE_URL=sqlite:///data/test.db`, `SUPABASE_URL` pointing at the fake, and a pinned `ACCOUNTABLE_TIME_ZONE` that isn't the computer's zone. The frontend gets the fake's `VITE_` values. Sets `storageState` and `globalSetup`. The second backend on port 8002 gets the same environment.
- `e2e/fixtures.ts`: the reset runs the seed with `DATABASE_URL` and the pinned zone. The per-test sign-in goes, since the stored state replaces it.
- `e2e/figures.ts`: "today" is computed in the pinned zone.
- `e2e/start.spec.ts`: edit for the signed-in start.
- `e2e/sign-in.spec.ts`, `e2e/added-by.spec.ts`: new.
- `e2e/persistence.spec.ts`: edit. The second backend gets the same environment, and the browser stays signed in across a backend restart.
- `.claude/agents/ui-check.md`: sign in with the test account against the test stack (1G), not `npm run dev`.
- `.gitignore`: add `e2e/.auth/`.
- `.gitleaks.toml`: allow the fake test password only if gitleaks flags it.

**1G. Setup and deploy files**
- `scripts/test-stack.mjs` (new): starts the fake sign-in server, the backend on `data/test.db` and the frontend, on the test ports. ui-check uses it.
- `scripts/start.mjs` (new): runs the backend the way Render does. It serves the built `frontend/dist`, with no dev server.
- `package.json`: root scripts `build`, `start` and `test-stack`.
- `render.yaml` (new): one web service. Its build command installs uv, runs `uv sync --frozen --no-dev`, and builds the frontend. Its start command runs uvicorn on `$PORT`. No secrets in the file.
- `.env.example` (new): every setting name, with a comment and an empty value. `.gitignore` already allows it.

**1H. Docs (phase 1)**
- `docs/specs/architecture.md`: 3.1 (sign-in through Supabase's REST endpoints, the `.env` reader), 3.2 (the `people` table, `created_by` and `updated_by`, the `accountable` schema, migrations), 3.3 (`GET /api/me`, `added_by` in responses), 3.4 (the sign-in gate), 3.7 (the 60-second token cache).
- `docs/specs/setup-and-data.md`: 2.6 (`DATABASE_URL`, `.env.example`, the seed refusing any Postgres URL, the team zone).
- `docs/specs/platform-and-tests.md`: 2.8 (the fake sign-in server, the Postgres test group, the Render service and `RENDER_EXTERNAL_HOSTNAME`).
- `docs/specs/sign-in.md`: 2.9 (the name comes from `full_name`, then the email part; a 401 returns to sign-in).
- `docs/spec.md`: one row in the decisions table for the display-name field.
- `docs/TECH_STACK.md`: psycopg, tzdata, httpx, and Supabase Auth's REST endpoints.

### Phase 2: search

**2A. Search on the backend**
- `backend/routers/search.py` (new): `GET /api/search?q=` returns `{organizations, contacts, deals}`, each item `{id, name}`. Matching is done in Python with `casefold()` (Risk 9). An empty `q` returns empty lists.
- `backend/main.py`: include the search router.
- `backend/tests/test_api_search.py`: new.

**2B. Search box in the top bar (frontend)**
- `frontend/src/components/TopBar.tsx` (new): the bar across the top of the content, with the search box on the left and a slot for the menu on the right.
- `frontend/src/components/AppShell.tsx`: renders `TopBar` above the page.
- `frontend/src/features/search/GlobalSearch.tsx`, `GlobalSearch.test.tsx`: new. The input waits 200 ms after typing, groups results under Organizations, Contacts and Deals, closes on a click outside or on Escape, and opens a record's page on click.
- `frontend/src/api/queries.ts`: `useSearch(q)`. `frontend/src/api/types.ts`: `SearchResults`.
- `frontend/src/theme/global.css`: top bar and results styles. Any new colour goes in `tokens.css`, which `colorLiterals.test.ts` checks against.

**2C. Search end-to-end test**
- `e2e/search.spec.ts`: new.

**2D. Docs (phase 2)**
- `docs/specs/search.md`: the 200 ms wait and Escape, which the spec doesn't yet state.
- `docs/specs/visual-design.md`: check the top bar matches `TopBar`.

### Phase 3: user menu

**3A. Theme choice**
- `frontend/src/theme/theme.ts`: `Theme` becomes `'light' | 'dark' | 'system'`. The resolved mode follows `matchMedia('(prefers-color-scheme: dark)')` and updates live. Light stays the default.
- `frontend/src/theme/theme.test.ts`: edit.
- `frontend/index.html`: the pre-paint script resolves System too, with the same storage key.
- `frontend/src/theme/chartColors.ts`: check only. It reads the resolved mode.

**3B. User menu**
- `frontend/src/components/UserMenu.tsx`, `UserMenu.test.tsx`: new. An initials button, and a panel with the name, Light, Dark and System (the current one marked), and Sign out.
- `frontend/src/components/TopBar.tsx`: mounts the menu on the right.
- `frontend/src/components/Rail.tsx`, `Rail.test.tsx`: the theme toggle leaves the rail.
- `frontend/src/components/ThemeToggle.tsx`, `ThemeToggle.test.tsx`: delete.
- `frontend/src/theme/global.css`: menu styles, and the rail toggle styles removed.

**3C. Sign-out**
- `frontend/src/features/sign-in/session.ts`: `signOut()` calls `POST /auth/v1/logout`, then clears the stored session even if that call fails.
- `frontend/src/features/sign-in/session.test.ts`: edit.
- `frontend/src/api/queryClient.ts`: clears the query cache when the session changes, so the next person to sign in doesn't see the last person's data. `queryClient.test.ts`: edit.

**3D. Menu end-to-end tests**
- `e2e/user-menu.spec.ts`: new.
- `e2e/appearance.spec.ts`: edit, to use the menu instead of the rail toggle.

**3E. Docs (phase 3)**
- `docs/specs/appearance.md`: the menu's choice, and System.
- `docs/specs/sign-in.md`: the menu rules.
- `docs/specs/visual-design.md`: the rail and top bar layouts.
- `docs/STATUS.md`: what was built and checked, for each phase.

## Order of work

Three phases. Each one is finished and checked before the next starts, because search and the menu both depend on sign-in.

**Contract.** The parts agree on these shapes before any code is written, so parts can run without waiting on each other:
- `current_person()` in `backend/auth.py` gives `Person(id: str, name: str)`. A missing or refused token gives 401. Supabase unreachable gives 503.
- `GET /api/me` gives `{"name": str, "today": "YYYY-MM-DD", "now": "YYYY-MM-DDTHH:MM"}` in the team zone.
- Each record and timeline entry has `added_by: string | null`.
- Frontend: `useMe()` gives the `Me` shape. `signOut()` is in `session.ts`. `useTheme()` gives `{ theme: 'light' | 'dark' | 'system', resolved: 'light' | 'dark', setTheme }`.
- `GET /api/search?q=` gives `{organizations, contacts, deals}`, each `{id, name}`.

**Phase 1: sign-in and the database**
1. In parallel: 1A (database, settings, migrations), 1G (setup files), 1F (fake sign-in server and test setup), 1D (browser sign-in, built against the contract with mocked responses).
2. In parallel: 1B (sign-in on the backend, which needs 1A's `people` table and config), and 1E (time zone and "Added by" in the browser, against the contract). 1A's `me` router line in `main.py` is added here.
3. 1C (who added each record, which needs `current_person` and `names_for` from 1B), then its tests.
4. 1H (docs). Then `npm run check`, and the sign-in, added-by and start specs. Phase 1 is done when those pass.

**Phase 2: search**
1. In parallel: 2A (the endpoint) and 2B (the search box, tested against the contract).
2. 2C (the end-to-end spec), once 2A and 2B are in.
3. 2D (docs). Then `npm run check`.

**Phase 3: user menu**
1. 3A (theme choice), since 3B needs its `Theme` type.
2. In parallel: 3B (menu, tested with `signOut()` mocked) and 3C (sign-out).
3. 3D (menu end-to-end tests), then 3E (docs), then `npm run check`.

**After phase 3:** run `npm run check` once with the real `.env` present and once with no `.env`. Run ui-check against the test stack. Run the reviewer. Do the checks in Proof that need the real Supabase project. Then follow `docs/IMPROVE.md` at deploy.

## Risks

- **Tables could be read through Supabase's Data API (Important).** Supabase serves tables in the `public` schema to anyone holding the publishable key, and that key is in the browser bundle, unless row-level security is on. The plan keeps the tables in the `accountable` schema, which the Data API doesn't expose, and runs Supabase's advisors after the first migration. Turning on row-level security needs raw DDL, which `test_no_raw_sql.py` forbids. **Needs your decision:** whether to allow that DDL as a second layer, or rely on the schema alone.
- **Names of other people (spec gap). Needs your decision.** `created_by` holds only an id, and the spec doesn't say how to get another person's name. The plan keeps a `people` table, which each signed-in request updates. That adds a table to the data model in spec 3.2. The alternative, Supabase's admin API, needs a service-role key, which isn't among the settings in 2.6.
- **Which field is the display name. Needs your decision.** The plan reads `user_metadata.full_name`, then the email part. Users added by hand in Supabase's dashboard have no name until someone sets one, and they'd show as the email part.
- **A Supabase call on every request. Needs your decision.** Each API request asks Supabase who the token belongs to. That adds a round trip, and the app already needs the internet. The 60-second cache cuts the calls, but a token Supabase has revoked still works on this backend for up to 60 seconds. The alternative is to check every request with no cache.
- **`.env` could reach the tests.** `config.py` reads `.env`, so a run on a machine with real settings could reach Supabase. The test and e2e setups set every variable they need, and a test points the config at a temporary `.env` holding a Supabase address to check the suite still uses SQLite. This is what makes "never touches Supabase, with or without `.env`" true.
- **The sign-in for tests must not become a backdoor.** The fake sign-in is a separate process, so product code has no test switch. It accepts one account and refuses the rest. Its logout forgets only the token it was sent.
- **ui-check touches Supabase today.** It runs against `npm run dev`, which uses the real `.env`. The intent says ui-check never touches Supabase, so it moves to the test stack (1G).
- **Postgres isn't tested in CI. Needs your decision.** CI has no Postgres, so the Postgres parts (migrations, the schema, the psycopg settings, the search) are only checked by hand on a developer's machine. The option: add a Postgres service container to the CI job. It needs no secret, so every push runs `test_postgres.py` against a throwaway database.
- **Case handling differs between databases.** SQLite's `lower()` changes only ASCII letters, so "école" finds "ÉCOLE" on Postgres but not on SQLite. Matching in Python with `casefold()` gives the same answer on both. That's fine at the team's size, because the list routes already return every row.
- **No migration step exists yet.** Tables are created by the seed today. The plan adds a small runner written in Core, about 60 lines with no package. Alembic would add a package, a config file and a versions folder for a schema this size. Choose Alembic if you'd rather have it.
- **New Python packages.** `psycopg[binary]` is the Postgres driver SQLAlchemy needs, and it ships binary wheels for Windows and Render. `tzdata` gives Python the zone database on Windows, which has none. `httpx` is already locked for the tests and becomes a runtime dependency. No frontend package is added: the browser calls Supabase's REST endpoints with `fetch`.
- **Connecting to Supabase from Render.** Use Supabase's pooler URL. Its direct connection may be IPv6-only, and Render may not reach it. In transaction mode, psycopg's prepared statements must be turned off.
- **Time zone.** Today the backend uses the host's clock, which is UTC on Render, and the browser uses its own date. Both change. Any e2e test that computes "today" must use the pinned zone.
- **Deploy timing.** Vite bakes the `VITE_` values into the build, so changing the Supabase settings in Render needs a redeploy. Render's free plan sleeps when idle, so the first request waits for startup and the migrations.
- **Session in the browser.** The Supabase session is in localStorage, so a script on the page could read it. The app loads no third-party scripts, and React escapes its output.

## Proof

Each test is mapped to the success criteria in `docs/changes/multi-user/intent.md`, numbered 1 to 6. Every unit test must run in under a second.

**Backend unit tests (pytest)**
- `test_config.py` (1): settings come from `.env`, and real environment variables win. A missing `DATABASE_URL` stops startup with a message that names it. A bad `ACCOUNTABLE_TIME_ZONE` stops startup. With a temporary `.env` holding a Supabase address, the suite still uses SQLite.
- `test_clock.py`: "today" is the team zone's date at a time when UTC and the team zone are on different days.
- `test_migrations.py`: a new database gets every step once. A second start applies none. A failing step rolls back, and the earlier steps stay. A new database is seeded once, and an existing one is left alone.
- `test_auth.py` (2): using `httpx.MockTransport`, a valid token gives the person's name (`full_name`, else the email part). A refused token gives 401. An unreachable Supabase gives 503 with the message. A repeat token is answered from the cache within 60 seconds and checked again after. A guard fails the test if it opens a real socket.
- `test_api_signed_out.py` (2): every route except `/api/health` returns 401 without a token. The test lists the routes from the app, so a new route is covered without a change.
- `test_api_me.py` (2): returns the name, and `today` and `now` in the team zone.
- `test_people.py` (3): the `people` row is written on the first request, and updated when the name changes. `names_for` runs as one query.
- `test_added_by.py` (3): each create and edit sets `added_by`. Each timeline entry shows who added it. A stage change entry shows who moved the deal. Sample records show null.
- `test_api_search.py` (4): matches by any part of a name, ignoring case, including accented letters. `%` and `_` are taken literally. Linked names don't match. Results are grouped. An empty `q` gives empty lists.
- `test_static.py` (6, in part): the built `index.html` and assets are served. `/deals/12` gets `index.html`. `/api/unknown` stays a JSON 404. Nothing is served when `dist` is missing.
- `test_postgres.py` (2 to 4 on Postgres): runs only when `ACCOUNTABLE_TEST_POSTGRES_URL` names a throwaway database. Covers migrations, the seed, the tables in the `accountable` schema only, search, the `people` table, and the pooler setting.
- Existing backend tests (organizations, contacts, deals, activities, dashboard, rules, seed, timeline, validation, host, no raw SQL) keep passing. `conftest.py` sets the test person. Coverage stays at 80% or more.

**Frontend unit tests (Vitest)**
- `session.test.ts` (2): a session is stored and restored across reloads. The access token is refreshed before it expires. The wrong-password and unreachable messages show. `signOut()` clears the stored session even when the logout call fails, and clears the query cache.
- `SignInPage.test.tsx` (2): "Enter your email.", "Enter your password.", "The email or password isn't right." and the unreachable message from spec 2.9.
- `App.test.tsx` (2): each route shows sign-in when signed out, and its content when signed in. A 401 in the middle of a session goes back to sign-in.
- `client.test.ts` (2): sends the bearer token. A 401 ends the session.
- `lib/format.test.ts`, `lib/dates.test.ts` (1E): `todayIso` and `nowInputValue` use the values they're given, not the browser clock. A test sets a browser time that differs from the team zone.
- `Timeline.test.tsx`, and the organization, contact and deal page tests (3): "Added by Jane Smith" shows, and nothing shows when `added_by` is null.
- `GlobalSearch.test.tsx` (4): nothing shows before typing. Results are grouped under the three headings. "No matches for "acme"." shows when nothing matches. A click outside closes the results. Escape closes them. A result opens its record's page. The 200 ms wait holds.
- `theme.test.ts` (5): `system` follows `matchMedia`, and changes live. The choice is stored. An unknown stored value means light.
- `UserMenu.test.tsx` (5): "Jane Smith" gives JS, "Aditya" gives A, and a missing name falls back to the email part. The panel shows the name, the three themes with the current one marked, and Sign out, which calls `signOut()`.
- `Rail.test.tsx` (5): the rail has no theme toggle. `ThemeToggle.test.tsx` is removed with its component.
- Coverage stays at 80% or more.

**End-to-end tests (Playwright)**
- `sign-in.spec.ts` (2): the messages in spec 2.9. Signing in works. A reload stays signed in. With Supabase unreachable (the request is blocked), the unreachable message shows.
- `start.spec.ts` (2): a signed-in person lands on the dashboard. A signed-out browser shows the sign-in page on every route.
- `added-by.spec.ts` (3): a new contact shows "Added by Test User" on its page and in the timeline. Sample records show no line.
- `search.spec.ts` (4): "acme" finds Acme Corp under Organizations. A contact and a deal are found by part of a name, in capitals. Clicking a result opens its page. Nothing shows before typing. "No matches for "acme"." shows when nothing matches. Clicking away closes the results.
- `user-menu.spec.ts` (5): the initials and the name show. Dark, Light and System can each be chosen. The choice survives a reload. System follows an emulated dark device. Sign out returns to the sign-in page, and a reload stays signed out.
- `appearance.spec.ts` (5): updated to use the menu. Its chart and table checks stay.
- `persistence.spec.ts` (3): records survive a backend restart, and the browser stays signed in across it.
- Every existing e2e spec keeps passing with the stored sign-in. The console-error rule still applies.

**Checked by hand** (no test can check these, because they need the real Supabase project or Render):
- With the real settings in `.env`: `npm run dev`, sign in with a Supabase user, add a record and see the name, then sign out. (2, 3)
- `npm run check` with `.env` present, and again with `.env` absent or the internet off. Both pass. (1)
- `npm run build`, then `npm run start`: sign in against Supabase the way Render runs it. (6)
- After the first migration on the real project, run Supabase's advisors and confirm there is no finding about exposed tables (Risk 1).

**Spec check.** Before the change is called done, each value, rule and message in this plan is stated in its area file: the 200 ms wait and Escape in search, the messages in 2.9, the 60-second token cache in 3.7, the `/api/me` shape in 3.3, and the team zone in 2.6.
