# Accountable spec: Architecture

The summary and the index of the whole spec are in [spec.md](../spec.md). Section numbers are the spec's.

## 3.1 Structure

```
Browser (React, Vite dev server, or the built app on Render)
   | sign-in with Supabase Auth, using the publishable key
   | JSON over HTTP, /api, with the person's sign-in token
FastAPI backend (Python 3.12), which also serves the built app on Render
   | SQLAlchemy Core
Postgres on Supabase
```

- The stack is in [TECH_STACK.md](../TECH_STACK.md).
- The backend owns the rules in 2.2 and the dashboard figures. It checks the sign-in token on every request (2.9).
- The settings in 2.6 come from the `.env` file at the repo root, and from environment variables, which win when both set a name: the database address, the Supabase settings, the team time zone, the ports and the allowed host names. Tests set their own, so they run on their own ports, database and sign-in server.

Repo layout:

```
package.json            npm scripts; workspaces: ["frontend"]
pyproject.toml          Python dependencies and the ruff, ty and coverage settings, with uv.lock beside it
eslint.config.mjs       ESLint rules, including the complexity limit
.prettierrc.json        Prettier settings
.gitleaks.toml          gitleaks settings: the git-ignored .env is allowed
.python-version         3.12
render.yaml             the Render web service; the Supabase settings are entered in Render, not here
.env.example            every setting, with a note; copy it to .env
scripts/
  dev.mjs               uv sync, then the backend and the frontend together
  start.mjs             npm start: the built app, as Render runs it
  test-stack.mjs        npm run test-stack: the fake sign-in server, and the backend and frontend on the test database
  seed.mjs              npm run seed
  run-all.mjs           runs the npm scripts it is given, one after another, for npm test and npm run check
backend/
  main.py               FastAPI app and startup: runs migrations, creates and seeds a new database, serves the built frontend
  config.py             database address, Supabase settings, team time zone, ports and allowed host names, from .env and environment variables
  db.py                 engine and connection, for SQLite (tests) or Postgres (the accountable schema)
  migrations.py         the numbered schema steps, each run once and recorded
  auth.py               checks the sign-in token with Supabase, and keeps verified tokens for 60 seconds
  people.py             the people table: the name of each person who has signed in
  tables.py             SQLAlchemy Core table definitions
  schemas.py            Pydantic request and response models
  rules.py              stage rules, delete rules, dashboard figures (plain functions)
  views.py              the shape of each record the API returns, with its timeline
  clock.py              "now", in the team time zone, in one place so tests can fix it
  routers/              organizations, contacts, deals, activities, dashboard, stages, me, search
  seed.py               sample data and reset (npm run seed)
  tests/                pytest
frontend/
  src/api/              HTTP client, query hooks and types
  src/features/         dashboard, organizations, contacts, deals, pipeline, activities, sign-in, search
  src/components/       table, dialog, pills, page header, rail, top bar and app shell
  src/lib/              formatting, dates, deal rules, board totals and form validation
  src/theme/            colors, type and spacing as CSS variables, with dark mode setting new values for the same variables; bundled fonts
  src/routes.tsx        the routes (3.4)
  src/**/*.test.tsx     Vitest
e2e/                    Playwright Test config, fixtures and specs; fake-supabase.py is the fake sign-in server, account.ts the test account
```

## 3.2 Data model

SQLAlchemy Core tables. No raw SQL anywhere, including tests and the seed. Aggregates use Core's `func`.

| Table | Columns |
|---|---|
| organizations | id, name, website, industry, notes, created_by, updated_by, created_at |
| contacts | id, name, email, phone, job_title, organization_id, status, created_by, updated_by, created_at |
| deals | id, name, organization_id, main_contact_id, stage, value, probability, close_date, position, created_by, updated_by, created_at, updated_at |
| activities | id, kind (note, call, email, stage_change), contact_id, deal_id, description, occurred_at, follow_up_date, done, created_by, updated_by, created_at |
| people | id (the Supabase user id), display_name, updated_at |

- Money is stored as whole dollars in integer columns. Expected revenue is calculated, not stored.
- Nullable: `contacts.organization_id`, `deals.organization_id`, `deals.main_contact_id`, and `created_by` and `updated_by` on every table, which are empty for sample data (2.5).
- `created_by` and `updated_by` hold the id of the signed-in person's Supabase user. The app shows that person's display name (2.9).
- `people` holds one row for each person who has signed in. `display_name` is their name (2.9), and `updated_at` is when it last changed. A signed-in request rewrites the row only when the name has changed.
- On Postgres the tables are in the `accountable` schema, so the database can be shared with other things. The SQLite test files have no schema.
- `activities`: exactly one of `contact_id` and `deal_id` is set, enforced by a check constraint. Stage change entries always have a `deal_id` and no follow-up date.
- Deletes follow 2.3 in code, in `rules.py`, not through database foreign-key actions. The rules sit in one place and are tested.
- Dates are stored as dates. Times are stored as date and time in the team time zone (2.6).
- Schema changes are migrations. They run when the app starts, so existing data is kept. Each migration is a numbered step in `migrations.py`, run once, in its own transaction, and recorded in `schema_migrations`.

## 3.3 API

All routes sit under `/api` and use JSON. List routes return every row. The browser searches and sorts them.

| Method and path | Purpose |
|---|---|
| GET `/health` | Whether the backend is running. The end-to-end setup waits for it. |
| GET `/me` | The signed-in person's name, and the team's `today` and `now` in the team time zone (2.6, 2.9) |
| GET `/stages` | Stage keys, labels, open or closed, usual probability |
| GET `/dashboard` | Tiles, 12 months, funnel, follow-ups, recent activity |
| GET `/search?q=` | Organizations, contacts and deals whose name contains `q`, ignoring case (2.10) |
| GET, POST `/organizations` | List and create |
| GET, PATCH, DELETE `/organizations/{id}` | GET includes its contacts and deals |
| GET, POST `/contacts` | List and create |
| GET, PATCH, DELETE `/contacts/{id}` | GET includes its organization, deals and timeline |
| GET, POST `/deals` | List and create. Creating in Won applies R5. |
| GET, PATCH, DELETE `/deals/{id}` | GET includes its organization, main contact and timeline. PATCH with a new stage applies R1 and R3 to R6. |
| POST `/deals/{id}/move` | Body: `stage`, `position`. Used by drag and drop. Returns the deal. |
| POST `/activities` | Body: `kind`, `contact_id` or `deal_id`, `description`, `occurred_at`, `follow_up_date` |
| PATCH, DELETE `/activities/{id}` | Edit, mark done, delete. Stage change entries return 400. |

- Every route except `GET /health` needs a valid sign-in (2.9).
- Every record and activity returned includes who added it, by display name (decision 16).
- 404 for a missing record. 401 when there's no valid sign-in. 422 for invalid input, in FastAPI's standard shape. 400 for an attempt to change a stage change entry.

## 3.4 Frontend

- React and TypeScript, built with Vite.
- Routes: `/dashboard`, `/organizations`, `/organizations/:id`, `/contacts`, `/contacts/:id`, `/deals`, `/deals/:id`, `/pipeline`. `/` redirects to `/dashboard`. Signed out, each route shows the sign-in screen instead of its content (2.9).
- The team's `today` and `now` come from `GET /me`, which the browser asks for again every minute, so no page uses the browser's clock (2.6). The sign-in gate waits for them before a page shows.
- Server data is held with TanStack Query. A save refreshes every query it changes, so the dashboard, the pipeline totals and the top-bar search results stay current (2.10).
- Every API request sends the signed-in person's sign-in token.
- Libraries, all popular and bundled locally:
  - TanStack Table for sorting and tables.
  - Radix UI primitives for dialogs, selects and checkboxes, styled to the brand.
  - React Hook Form for forms.
  - dnd-kit for the pipeline, including its keyboard support.
  - Recharts for the line, bar and funnel charts.
  - date-fns for dates.
  - lucide-react for icons.
  - The `@fontsource` packages for Instrument Sans, Instrument Serif and JetBrains Mono, so no font loads from the internet.

## 3.7 Build notes

- Verified sign-in tokens are kept for 60 seconds, keyed by a hash of the token. A token that Supabase refuses is never kept. The backend calls Supabase with httpx and a 5-second timeout (2.9).
- Dashboard figures are calculated on the server with Core aggregates. The browser's board totals use the same formulas. A test checks that both give the same figures on the sample data.
- The rules in 2.2 and 2.3 are plain functions in `rules.py`, tested without the HTTP layer.
- Search ignores case in the same way on SQLite and Postgres, so the same query gives the same results on each (2.10).
