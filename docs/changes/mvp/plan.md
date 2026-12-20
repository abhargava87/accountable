# Accountable MVP plan

Written 2026-12-16 from [intent.md](intent.md) and [spec.md](../../spec.md). Section numbers such as "2.4", rules such as "R1" and decisions such as "decision 7" refer to the spec.

## 1. Files that change

Everything is new except where marked. `README.md` and `docs/changes/mvp/intent.md` stay as they are. `.gitignore` already ignores `*.db`, so the database files need no change there.

**Repo root**

| File | What it holds |
|---|---|
| `package.json` | npm workspaces (`frontend`), and the scripts `dev`, `test`, `seed`, plus `test:unit`, `test:api` and `test:e2e`, which `test` runs in turn |
| `package-lock.json` | Locked Node dependencies |
| `pyproject.toml`, `uv.lock` | Python dependencies: FastAPI, uvicorn, SQLAlchemy, Pydantic, pytest, httpx |
| `.python-version` | `3.12`, so uv fetches the right Python |
| `scripts/dev.mjs` | Runs `uv sync`, then starts the backend and frontend together, with the same behavior on Mac, Linux and Windows |
| `scripts/seed.mjs` | Runs the seed through uv, used by `npm run seed` |

**Backend, `backend/`**

| File | What it holds |
|---|---|
| `__init__.py` | Package marker |
| `main.py` | The FastAPI app, routers, and startup (create and seed a new database, 2.6) |
| `config.py` | Database path and ports from environment variables, with defaults (`data/accountable.db`, port 8000) |
| `db.py` | Engine, connections, "is this database new", create tables |
| `tables.py` | SQLAlchemy Core tables (3.2), including the one-parent check constraint |
| `schemas.py` | Pydantic request and response models, validation messages (2.7) |
| `rules.py` | Stage table, R1 to R8, delete rules (2.3), timeline queries, dashboard figures and funnel. Plain functions that take `today` as an argument |
| `routers/stages.py` | `GET /api/stages` |
| `routers/organizations.py` | List, create, read, update, delete |
| `routers/contacts.py` | List, create, read (with organization, deals, timeline), update, delete |
| `routers/deals.py` | List, create, read (with timeline), update, delete, `POST /move` |
| `routers/activities.py` | Create, update and mark done, delete. Refuses stage change entries |
| `routers/dashboard.py` | `GET /api/dashboard` |
| `seed.py` | Sample data relative to today (2.5), and the reset (empty the tables in place, then refill) |
| `tests/conftest.py` | A fresh temporary database for each test, a TestClient, and a fixed `today` |
| `tests/test_*.py` | See section 4 |

**Frontend, `frontend/`**

| File | What it holds |
|---|---|
| `package.json`, `vite.config.ts`, `tsconfig.json`, `index.html` | Vite and React app setup. `/api` proxy target from an environment variable |
| `vitest.config.ts`, `src/test/setup.ts` | Vitest with jsdom and Testing Library |
| `src/main.tsx`, `src/App.tsx`, `src/routes.tsx` | Entry point, QueryClient, router (3.4) |
| `src/theme/tokens.css`, `src/theme/global.css`, `src/theme/fonts.ts` | Brand colors, radii, type scale as CSS variables (3.5). Bundled `@fontsource` fonts |
| `src/api/client.ts`, `src/api/types.ts`, `src/api/queries.ts` | Fetch wrapper with error handling, shared types, TanStack Query hooks and the queries each save refreshes |
| `src/lib/format.ts` | Money, percent, date and date-time formatting (3.5) |
| `src/lib/deals.ts` | Expected revenue, late detection, board and column totals, applying a move locally |
| `src/components/AppShell.tsx`, `Rail.tsx`, `PageHeader.tsx` | Icon rail and page header (3.6) |
| `src/components/DataTable.tsx`, `SearchBox.tsx` | Shared table: search, sort, row actions, empty states (2.4) |
| `src/components/Dialog.tsx`, `ConfirmDelete.tsx`, `Field.tsx` | Radix dialog, delete confirmation with counts (2.3), form fields with errors |
| `src/components/Pill.tsx`, `StagePill.tsx`, `StatusPill.tsx` | Pills in the brand colors |
| `src/components/BackendDown.tsx` | The "Accountable isn't running" page (2.7) |
| `src/features/organizations/*` | List page, detail page, form |
| `src/features/contacts/*` | List page with status filter, detail page, form |
| `src/features/deals/*` | List page, detail page, form (stage changes the probability by R1 unless it was typed) |
| `src/features/activities/*` | Timeline, activity dialog, done checkbox |
| `src/features/pipeline/*` | Board, column, card, drag overlay, drop slot, summary panel |
| `src/features/dashboard/*` | Hero panel, tiles, revenue line chart, deals bar chart, funnel, follow-ups, recent activity |
| `src/**/*.test.ts(x)` | See section 4 |

**End-to-end, `e2e/`**

| File | What it holds |
|---|---|
| `playwright.config.ts` | Chrome channel. Two `webServer` entries: backend on 8001 and frontend on 5174, using `data/test.db` |
| `global-setup.ts` | Resets `data/test.db` from the seed before the run |
| `fixtures.ts` | A `page` fixture that fails the test on any console error or page error |
| `*.spec.ts` | See section 4 |

**Docs**

| File | Change |
|---|---|
| `docs/STATUS.md` | One-time setup, how to run, reset and test, and progress after each phase |
| `docs/changes/mvp/plan.md` | This plan |

## 2. Order of work

Each phase ends with its checks passing and `docs/STATUS.md` updated. A phase starts only when the one before it is done.

### Phase 0: Skeleton and commands

1. Root `package.json` with the workspace, `pyproject.toml`, `.python-version`, `uv.lock`.
2. A Vite and React app that shows one placeholder page. A FastAPI app with `GET /api/health`.
3. `scripts/dev.mjs` and `npm run dev`: `uv sync`, then both servers, with the Vite `/api` proxy.
4. Test wiring: Vitest, pytest and Playwright each run one trivial test, and `npm test` runs all three and fails if any fails.

Done when `npm install` then `npm run dev` shows the placeholder page through the proxy, and `npm test` passes on this machine.

### Phase 1: Data and rules

1. `tables.py`, `db.py` and `config.py`. A new database is created and seeded on startup. An existing one is left alone.
2. `rules.py`: the stage table, R1 to R8, the delete rules and the funnel and dashboard figures, all as plain functions.
3. `seed.py` and `npm run seed`, which reset in place while the app is running.
4. pytest for all of the above.

Done when the rules and seed tests pass and `npm run seed` fills `data/accountable.db` with the counts in 2.5.

### Phase 2: API

1. Schemas with the validation messages in 2.7.
2. Routers for stages, organizations, contacts, deals (including move), activities and the dashboard (3.3).
3. pytest API tests, including the error codes.

Done when every route in 3.3 has a passing test.

### Phase 3: Frontend foundation

1. Theme tokens and bundled fonts, matching the mockup C screenshots.
2. App shell with the icon rail, page header and routes. `/` goes to `/dashboard`.
3. API client, query hooks, and the backend-down page.
4. Shared components: data table, dialog, delete confirmation, fields and pills.
5. `format.ts` and `deals.ts` with Vitest.

Done when every route shows an empty page in the shell, the backend-down page appears with the backend stopped, and the Vitest tests pass.

### Phase 4: Records and timelines

1. Organizations: table, detail page, form, delete.
2. Contacts: table with the status filter, detail page with deals and timeline, form, delete.
3. Deals: table with Late pills, detail page, form with the R1 probability behavior, delete.
4. Activities: timeline (newest first, deal labels on a contact's page), log, edit, delete, mark done. Stage change entries are read only.
5. The empty-link display for deals (decision 1).
6. End-to-end specs for the records, timelines and persistence.

Done when criteria 2, 3 and 5 pass end to end.

### Phase 5: Pipeline

1. Board with six columns, header blocks, cards and the Midnight summary panel (3.6).
2. dnd-kit drag between and within columns, with the tilted card and drop slot, plus keyboard moves.
3. Optimistic move with rollback, using `deals.ts`, followed by the server's answer.
4. Add deal in a column, at that stage, placed at the bottom.
5. End-to-end specs for the pipeline.

Done when criterion 4 passes end to end.

### Phase 6: Dashboard

1. Hero panel with the stage strip, the Won tile and the Follow-ups tile.
2. Recharts line chart with area and bar chart. The funnel as stepped columns (3.5). Read the dataviz guidance first.
3. Follow-ups list with done checkboxes, and recent activity.
4. End-to-end specs for the dashboard figures.

Done when criteria 1 and 6 pass end to end and the dashboard matches `docs/mockups/c-dashboard.png` by eye.

### Phase 7: Finish

1. Run the full `npm test` from a fresh clone: `npm install`, `npm run dev`, `npm test`.
2. A visual pass on every screen against the brand and the mockups, fixing what's off.
3. The manual walkthrough in Chrome (criterion 8), with the console open, recorded in `docs/STATUS.md`.
4. Final `docs/STATUS.md`: setup, commands and what was checked.

Done when all eight success criteria are met.

## 3. Risks

| Risk | What could go wrong | How the plan handles it |
|---|---|---|
| Dates and "today" | Tests that depend on the clock fail near midnight or month ends. Sample data looks wrong in some months. | Rules and seed take `today` as an argument. pytest fixes `today`. End-to-end tests check figures from the API, not fixed numbers. |
| Drag and drop | Dropping within a column, onto an empty column or at the very end gets the wrong position. The card flickers while the server answers. | One function computes the new order, tested in Vitest and pytest. dnd-kit's sortable presets with a drag overlay. The card is shown moved before the request goes out, and each move is taken back on its own if its save fails. |
| Browser and server figures differ | Board totals in the browser disagree with the dashboard or the server after a move. | Both use the same formula, and a test compares them on the sample data. The server's answer always replaces the browser's guess. |
| Reset while the app is running | `npm run seed` hits a locked SQLite file, or the app keeps serving old data. | The reset runs in one transaction in the same file, rather than deleting it. A test runs the reset with a connection held open. |
| Mac, Linux and Windows | Shell syntax in npm scripts, such as `&&` or setting environment variables inline, fails on Windows. | The scripts are small Node files (`scripts/*.mjs`), and environment variables are set from Node. |
| Offline use | Fonts or icons load from the internet, so the app looks wrong offline. | `@fontsource` packages and lucide icons are bundled. An end-to-end check fails if any request leaves localhost. |
| Console errors | React warnings (keys, accessibility, act) or chart warnings fail the console guard late in the build. | The console guard is on from the first end-to-end spec in Phase 4, so problems show up early. |
| No raw SQL | Turning on SQLite foreign keys needs a PRAGMA, which counts as raw SQL. | Deletes are done in `rules.py` (3.2), so no PRAGMA is needed. A pytest test searches the backend for `text(` and `execute("`. |
| Recharts styling | The stepped funnel and rounded bars don't match the mockup. | The funnel is built from a Recharts bar chart with custom shapes. If that can't match, plain React elements are used, and the reason is noted in STATUS. |
| Schema changes | A change during the build breaks existing local databases. | Expected during the build (decision 10). STATUS says to run `npm run seed` after pulling a schema change. |
| Ports in use | Port 8000, 5173, 8001 or 5174 is already taken. | Ports come from environment variables. STATUS says how to change them. |
| Long Won column | Twelve won cards make the board very tall. | Accepted for the MVP, as in the mockup. Revisit if it's a problem in the walkthrough. |

## 4. Proof

`npm test` runs all of the tests below, and fails if any of them fails.

### Backend unit tests (pytest, `backend/tests/`)

| File | Checks |
|---|---|
| `test_rules_stages.py` | R1: a stage change sets the stage's usual probability. A probability set by hand in the same save wins. R2: a probability set by hand stays without a stage change. R3: Won or Lost sets the close date to today. R4: reopening sets the close date to today plus 30 days. R5: Won turns a lead or qualified contact into a customer, also when a deal is created in Won, and never turns a customer back. R6: one entry per stage change, none on create or a save without a stage change. R7: late only for open deals before today. R8: expected revenue and rounding of totals. |
| `test_rules_positions.py` | Moves to the top, middle and bottom of a column, within a column, and into an empty column. Positions stay 0 to n-1 with no gaps. A new deal goes to the bottom. |
| `test_rules_delete.py` | Deleting an organization unlinks its contacts and deals. Deleting a contact unlinks its deals and deletes its own activities, but not its deals' activities. Deleting a deal deletes its activities and stage change entries. The confirmation counts are correct. |
| `test_rules_dashboard.py` | Open pipeline, expected revenue, won value and count for 12 months, monthly buckets with zero months, funnel values (Lost left out), follow-ups due (overdue, within 7 days, done ones left out), recent activity order and limit. |
| `test_timeline.py` | A deal's timeline, and a contact's timeline including its deals' entries with the deal's name. Newest first. |
| `test_seed.py` | Counts close to 8, 20 and 25. Every stage and status present. Late deals, overdue follow-ups and due follow-ups present. Dates relative to `today`. R1 and R5 hold in the data. A reset with a connection held open works. |
| `test_startup.py` | A new database is created and seeded. An existing one is left alone. Data written by one app instance is read by a new instance on the same file. |
| `test_api_*.py` | Each route in 3.3: success responses, 404 for missing records, 422 with the messages in 2.7 (required name, email format, value, probability, dates), 400 for editing a stage change entry, `move` and `PATCH` applying the rules. |
| `test_no_raw_sql.py` | No `text(`, `exec_driver_sql` or raw SQL strings in `backend/`. |

### Frontend unit tests (Vitest, `frontend/src/`)

| File | Checks |
|---|---|
| `lib/format.test.ts` | "$12,500", "75%", "Dec 16, 2026", "Dec 16, 2026, 2:30 PM". |
| `lib/deals.test.ts` | Expected revenue, late detection, column and board totals, applying a move locally with the stage's probability, the same figures as the server on a sample fixture. |
| `components/DataTable.test.tsx` | Search across the name and linked names, ignoring case. Sort ascending, then descending. Empty and no-match messages. |
| `components/ConfirmDelete.test.tsx` | Text with counts for each record type. Cancel doesn't delete. |
| `features/deals/DealForm.test.tsx` | Required fields. Changing the stage updates the probability unless it was typed. Won shows today as the close date. |
| `features/contacts/ContactForm.test.tsx` | Email format message. Status defaults to lead. |
| `features/activities/Timeline.test.tsx` | Newest first, deal labels, follow-up pills (due soon, overdue, done), stage change entries with no actions. |
| `features/pipeline/Board.test.tsx` | Six columns in order. Open stages show expected revenue, Won and Lost don't. Late pill. Totals change after a local move. |
| `features/dashboard/Dashboard.test.tsx` | Hero, tiles, charts, funnel, follow-ups and recent activity rendered from a fixture. The overdue pill only when there are overdue follow-ups. |

### End-to-end tests (Playwright Test with Chrome, `e2e/`)

Every spec uses the console guard, and the run starts from a freshly seeded `data/test.db`.

| Spec | Checks | Criteria |
|---|---|---|
| `start.spec.ts` | Opening `/` lands on the dashboard with sample data on it. Every section shows sample data. No requests leave localhost. | 1 |
| `organizations.spec.ts` | Add, search, sort, edit and delete. The delete dialog names what happens to contacts and deals. The page shows the organization's contacts and deals. Changes survive a reload. | 2, 3 |
| `contacts.spec.ts` | Add, search, sort, edit and delete. The email format error. The status filter combined with search. The page shows the organization, deals and timeline. Changes survive a reload. | 2, 3 |
| `deals.spec.ts` | Add, search, sort, edit and delete. Late pills. The page shows the organization, main contact and timeline. After its contact is deleted, a deal shows "No contact" and its form asks for one. | 2, 3 |
| `activities.spec.ts` | Log a note, call and email on a contact and on a deal. Newest first. Edit and delete. A follow-up appears on the dashboard and goes once it's marked done. A deal's entries show on its contact's timeline with the deal name. | 5 |
| `pipeline.spec.ts` | Drag to another column: the stage and probability change, and the deals table shows both. Drag within a column to the top, the middle and the bottom: the order stays after a reload. Drop into an empty column. Board and column totals change on the drop. Keyboard move. Add a deal in a column: it starts at that stage, at the bottom. Late cards show the pill. A stage change entry appears on the deal's timeline and in recent activity. | 4, 5 |
| `won.spec.ts` | Move a deal to Won: the close date becomes today, the contact becomes a customer, and the dashboard's won figures and funnel change. Move it back to an open stage: the close date is 30 days out and the contact stays a customer. | 4, 6 |
| `dashboard.spec.ts` | Headline figures, funnel and follow-ups match `GET /api/dashboard` and the deal list. Adding a follow-up raises the count. | 6 |
| `persistence.spec.ts` | A change survives a backend restart. Running the reset brings back the sample data. | 2 |

### By hand, before the MVP is called done

- From a fresh clone, follow the setup in `docs/STATUS.md`, run `npm run dev` and land on the dashboard (criterion 1).
- In Chrome, with the console open, use every section and every action in 2.4 the way a salesperson would. Every screen is checked by eye against the brand and the mockup C screenshots (criteria 7 and 8).
- Record the date, what was checked and anything fixed in `docs/STATUS.md`.
