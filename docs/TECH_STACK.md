This project will use the following high level technical stack:

1. Node.js 26, the current LTS (24 or later works) / TypeScript for the frontend, using React and Vite, in `frontend/`
2. Python 3.12 for the backend using uv, with FastAPI, in `backend/`, with `pyproject.toml` and `uv.lock` at the repo root

The frontend gets its data from the backend's JSON API. The backend keeps the data in Postgres on Supabase, using SQLAlchemy Core with no raw SQL. Tests use SQLite files, and the app fills a new database with the sample data.

Prefer popular, well-supported libraries to custom code, such as for the data tables, the charts and the drag-and-drop pipeline. Don't hand-roll what a mature library does well.

Supabase provides the database and sign-in (Supabase Auth). The app is deployed to Render as one web service (`render.yaml`, 2.8).

The backend's runtime packages are FastAPI, SQLAlchemy, psycopg (the Postgres driver), tzdata (the zone database on Windows, which has none) and httpx (the calls to Supabase Auth). The browser calls Supabase Auth with `fetch`, so the frontend adds no package for sign-in.

Commands are npm scripts in a `package.json` at the repo root, with `frontend/` as an npm workspace, so they work the same on Mac, Linux and Windows:

- `npm run dev` starts the backend and the frontend together
- `npm test` runs all the tests and fails if any test fails
- `npm run seed` resets the database to the sample data
- `npm run build` builds the frontend, and `npm start` runs the built app as Render does
- `npm run test-stack` starts the fake sign-in server, the backend and the frontend on the test database, for a manual look or the ui-check agent
- `npm run check` runs the checks below, then `npm test`. `npm run check:quick` is the same without the end-to-end tests
- `npm run format` fixes the formatting
- `npm install` also installs the git hooks, which lefthook runs (see Hooks below)

`docs/STATUS.md` says how to run the app. `README.md` is the course's own guide, so leave it as it is.

Testing will cover:

1. Unit tests for the frontend, using Vitest
2. Tests for the backend, using pytest: the unit tests and the API tests together
3. End-to-end tests of the whole app in a browser, in `e2e/`, using Playwright Test (`@playwright/test`) with the installed Google Chrome. They start the app themselves, so `npm test` needs nothing else running.

The tests use a database of their own, so running them never changes your data. They use a fake sign-in server, so they never reach Supabase.

Checks, run by `npm run check`:

1. Formatting: Prettier for the frontend and `ruff format` for the backend.
2. Lint: ESLint for the frontend, with the recommended TypeScript, React Hooks and accessibility rules, and `ruff check` for the backend.
3. Complexity: at most 15 per function, in ESLint's `complexity` rule and ruff's `C901` rule. The limit is set in `eslint.config.mjs` and `pyproject.toml`.
4. Types: `tsc` for the frontend and `ty` for the backend.
5. Secrets: gitleaks over the working tree and the git history. The git-ignored root `.env` is allowed. gitleaks is a program of its own, not an npm package, so install it on the machine (on a Mac, `brew install gitleaks`). `docs/STATUS.md` has the steps. The pre-commit hook runs gitleaks on the staged changes too.
6. Tests with coverage: at least 80% for the frontend's unit tests, and at least 80% for the backend's tests.

Some versions are set by the tools. ESLint 10 is used. The accessibility plugin doesn't declare ESLint 10 support, so the root `package.json` has an npm `overrides` entry that lets it install with ESLint 10. The frontend uses TypeScript 7, which has no JavaScript API. The ESLint parser needs one, so the root installs TypeScript 6 for ESLint only; the frontend's `tsc` is TypeScript 7.

Hooks:

- Git's pre-commit hook, from `lefthook.yml`, which lefthook installs. It formats the staged files (Prettier for the frontend and e2e files, `ruff format` for the backend), then runs lint, types and gitleaks on the staged changes. It skips the tests, so a commit stays quick. `npm run check` runs everything.
- The coding agent's hooks, in `.claude/settings.json`, with their scripts in `scripts/hooks/`. When a turn ends, `npm run check:quick` runs, and a failure goes back to the agent to fix. It blocks once per turn, so it can't loop. Edits to a `.env` file are blocked.

CI: `.github/workflows/ci.yml` runs on every push to any branch, on GitHub's Ubuntu runner. Its one job installs gitleaks and scans the files and the history first, so a leak fails the run straight away. It starts a Postgres service for the backend's Postgres tests. Then it runs `npm ci` and `npm run check:quick`, which is `npm run check` without the end-to-end tests, so the run needs no Chrome and uploads no report. The end-to-end tests run on your computer in `npm run check`. The workflow uses no secrets.
