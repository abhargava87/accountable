# Accountable spec: Platform and tests

The summary and the index of the whole spec are in [spec.md](../spec.md). Section numbers are the spec's.

## 2.8 Platform and tests

- Works in the latest Google Chrome, at 1280px wide and wider, in light and dark mode.
- Needs no internet connection. Fonts and icons are bundled with the app, and the app makes no outside requests.
- Runs on Mac, Linux and Windows through the npm scripts.
- `npm test` runs everything and fails if any test fails:
  - **Vitest:** formatting, expected revenue, stage defaults, late detection, board totals, form rules. The unit tests must cover at least 80% of the frontend's code.
  - **pytest:** the rules in 2.2, the delete rules in 2.3, the dashboard figures and funnel, the seed's counts and relative dates, API validation, a new database being seeded on first start, and data kept across an app restart. Together these must cover at least 80% of the backend's code.
  - **Playwright Test in `e2e/`:** one spec for each section, plus drag, reset, persistence and appearance (the toggle, and the choice kept after a reload). It uses the installed Google Chrome. It starts its own backend on port 8001 and frontend on port 5174, and uses `data/test.db`, which is reset from the seed before each run. The persistence spec also starts, and stops, a second backend on port 8002 on the same file, to check that data survives a restart. A test fails if the browser logs a console error.
- `npm run check` runs, in turn: Prettier and ESLint for the frontend (the recommended TypeScript, React Hooks and accessibility rules), `ruff format` and `ruff check` for the backend, a limit of 15 on the complexity of each function, `tsc` for the frontend, `ty` for the backend, gitleaks over the repo (the git-ignored `.env` is allowed), and then `npm test`. It runs every check even when one fails, and exits 1 if any failed. `npm run check:quick` does the same without the end-to-end tests.
