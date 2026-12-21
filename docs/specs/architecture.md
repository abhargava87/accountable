# Accountable spec: Architecture

The summary and the index of the whole spec are in [spec.md](../spec.md). Section numbers are the spec's.

## 3.1 Structure

```
Browser (React, Vite dev server)
   | JSON over HTTP, /api
FastAPI backend (Python 3.12)
   | SQLAlchemy Core
SQLite file (data/accountable.db)
```

- The stack is in [TECH_STACK.md](../TECH_STACK.md).
- The backend owns the rules in 2.2 and the dashboard figures.
- The database path, the ports and the frontend's backend address come from environment variables. Tests use this to run on their own ports and database.

Repo layout:

```
package.json            npm scripts; workspaces: ["frontend"]
pyproject.toml          Python dependencies and the ruff, ty and coverage settings, with uv.lock beside it
eslint.config.mjs       ESLint rules, including the complexity limit
.prettierrc.json        Prettier settings
.gitleaks.toml          gitleaks settings: the git-ignored .env is allowed
.python-version         3.12
scripts/
  dev.mjs               uv sync, then the backend and the frontend together
  seed.mjs              npm run seed
  run-all.mjs           runs the npm scripts it is given, one after another, for npm test and npm run check
backend/
  main.py               FastAPI app and startup (creates and seeds a new database)
  config.py             database path, ports and allowed host names, from environment variables
  db.py                 engine and connection
  tables.py             SQLAlchemy Core table definitions
  schemas.py            Pydantic request and response models
  rules.py              stage rules, delete rules, dashboard figures (plain functions)
  views.py              the shape of each record the API returns, with its timeline
  clock.py              "now", in local time, in one place so tests can fix it
  routers/              organizations, contacts, deals, activities, dashboard, stages
  seed.py               sample data and reset (npm run seed)
  tests/                pytest
frontend/
  src/api/              HTTP client, query hooks and types
  src/features/         dashboard, organizations, contacts, deals, pipeline, activities
  src/components/       table, dialog, pills, page header, rail and app shell
  src/lib/              formatting, dates, deal rules, board totals and form validation
  src/theme/            colors, type and spacing as CSS variables, with dark mode setting new values for the same variables; bundled fonts
  src/routes.tsx        the routes (3.4)
  src/**/*.test.tsx     Vitest
e2e/                    Playwright Test config, fixtures and specs
```

## 3.2 Data model

SQLAlchemy Core tables. No raw SQL anywhere, including tests and the seed. Aggregates use Core's `func`.

| Table | Columns |
|---|---|
| organizations | id, name, website, industry, notes, created_at |
| contacts | id, name, email, phone, job_title, organization_id, status, created_at |
| deals | id, name, organization_id, main_contact_id, stage, value, probability, close_date, position, created_at, updated_at |
| activities | id, kind (note, call, email, stage_change), contact_id, deal_id, description, occurred_at, follow_up_date, done, created_at |

- Money is stored as whole dollars in integer columns. Expected revenue is calculated, not stored.
- Nullable: `contacts.organization_id`, `deals.organization_id`, `deals.main_contact_id`.
- `activities`: exactly one of `contact_id` and `deal_id` is set, enforced by a check constraint. Stage change entries always have a `deal_id` and no follow-up date.
- Deletes follow 2.3 in code, in `rules.py`, not through database foreign-key actions. The rules sit in one place and are tested.
- Dates are stored as dates. Times are stored as local date and time.
- No migration tool yet. A schema change means running `npm run seed`. Before real data goes in, a migration tool is added first, since every change must be kept.

## 3.3 API

All routes sit under `/api` and use JSON. List routes return every row. The browser searches and sorts them.

| Method and path | Purpose |
|---|---|
| GET `/health` | Whether the backend is running. The end-to-end setup waits for it. |
| GET `/stages` | Stage keys, labels, open or closed, usual probability |
| GET `/dashboard` | Tiles, 12 months, funnel, follow-ups, recent activity |
| GET, POST `/organizations` | List and create |
| GET, PATCH, DELETE `/organizations/{id}` | GET includes its contacts and deals |
| GET, POST `/contacts` | List and create |
| GET, PATCH, DELETE `/contacts/{id}` | GET includes its organization, deals and timeline |
| GET, POST `/deals` | List and create. Creating in Won applies R5. |
| GET, PATCH, DELETE `/deals/{id}` | GET includes its organization, main contact and timeline. PATCH with a new stage applies R1 and R3 to R6. |
| POST `/deals/{id}/move` | Body: `stage`, `position`. Used by drag and drop. Returns the deal. |
| POST `/activities` | Body: `kind`, `contact_id` or `deal_id`, `description`, `occurred_at`, `follow_up_date` |
| PATCH, DELETE `/activities/{id}` | Edit, mark done, delete. Stage change entries return 400. |

- 404 for a missing record. 422 for invalid input, in FastAPI's standard shape. 400 for an attempt to change a stage change entry.

## 3.4 Frontend

- React and TypeScript, built with Vite.
- Routes: `/dashboard`, `/organizations`, `/organizations/:id`, `/contacts`, `/contacts/:id`, `/deals`, `/deals/:id`, `/pipeline`. `/` redirects to `/dashboard`.
- Server data is held with TanStack Query. A save refreshes every query it changes, so the dashboard and the pipeline totals stay current.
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

- Dashboard figures are calculated on the server with Core aggregates. The browser's board totals use the same formulas. A test checks that both give the same figures on the sample data.
- The rules in 2.2 and 2.3 are plain functions in `rules.py`, tested without the HTTP layer.
