# Accountable spec: Platform and tests

The summary and the index of the whole spec are in [spec.md](../spec.md). Section numbers are the spec's.

## 2.8 Platform and tests

- Works in the latest Google Chrome, at 1280px wide and wider, in light and dark mode.
- Needs an internet connection, to reach Supabase for sign-in and data. Fonts and icons are bundled with the app, so none loads from the internet. The tests run without an internet connection.
- Runs on Mac, Linux and Windows through the npm scripts.
- Runs on Render's free plan as one web service. FastAPI serves the built frontend and the API, migrations run when it starts, and it answers at its onrender.com address. `render.yaml` describes the service. The Supabase settings are entered in Render, not written in the file.
- The built app runs on this computer the way Render runs it, with sign-in against Supabase.
- `npm test` runs everything and fails if any test fails:
  - **Vitest:** formatting, expected revenue, stage defaults, late detection, board totals, form rules. The unit tests must cover at least 80% of the frontend's code.
  - **pytest:** the rules in 2.2, the delete rules in 2.3, the dashboard figures and funnel, the seed's counts and relative dates, API validation, search, the sign-in check on every route, who added each record, migrations, a new database being seeded on first start, and data kept across an app restart. Together these must cover at least 80% of the backend's code.
    - The Postgres tests run when `ACCOUNTABLE_TEST_POSTGRES_URL` names a throwaway Postgres database. CI starts one, and without the setting they are skipped. They rebuild the `accountable` schema on that database, so never point it at Supabase.
    - No test may open a real network connection. A test that tries fails with a message naming the address, so the tests never reach Supabase.
  - **Playwright Test in `e2e/`:** one spec for each section, plus drag, reset, persistence, appearance (the theme menu, and the choice kept after a reload), sign-in and sign-out, and search. It uses the installed Google Chrome. It starts its own fake sign-in server on port 8790 (`e2e/fake-supabase.py`), which accepts one test account and refuses every other sign-in, and its own backend on port 8001 and frontend on port 5174. The backend uses `data/test.db`, which is reset from the seed before each run, and a pinned team zone that isn't the computer's. The test account signs in once, and every spec starts signed in from the saved session. The sign-in spec starts signed out. The persistence spec also starts, and stops, a second backend on port 8002 on the same file, to check that data survives a restart. A test fails if the browser logs a console error. The end-to-end tests sign in without a real password and never reach Supabase.
  - Every unit test runs in under a second on this computer, since CI runs on a much slower machine.
- `npm run check` runs, in turn: Prettier and ESLint for the frontend (the recommended TypeScript, React Hooks and accessibility rules), `ruff format` and `ruff check` for the backend, a limit of 15 on the complexity of each function, `tsc` for the frontend, `ty` for the backend, gitleaks over the repo (the git-ignored `.env` is allowed), and then `npm test`. It runs every check even when one fails, and exits 1 if any failed. `npm run check:quick` does the same without the end-to-end tests.
- `npm run check` and `npm test` never reach Supabase, with or without the settings in `.env`. CI runs with no secrets.
