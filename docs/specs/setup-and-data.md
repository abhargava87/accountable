# Accountable spec: Setup and data

The summary and the index of the whole spec are in [spec.md](../spec.md). Section numbers are the spec's.

## 2.5 Sample data

The reset creates:
- About 8 organizations, in at least five industries.
- About 20 contacts, covering leads, qualified contacts and customers.
- About 25 deals across all six stages. That includes about 10 deals won and 3 lost in the last 12 months, each with its stage change entries. It also includes several open deals expected to close in the next three months, and 3 open deals that are late.
- Activities: notes, calls and emails. About 4 follow-ups are due in the next 7 days, 2 are overdue, and a few are already done.
- The data follows R1 and R5. A won deal's main contact is a customer, and a deal's probability matches its stage.
- Every date is relative to the day the reset runs.

## 2.6 Starting, resetting and keeping data

- One-time setup: install Node 26 (24 or later also works) and uv, then run `npm install` once in the repo. Install Google Chrome too, for `npm test`. After that, `npm run dev` runs `uv sync` itself.
- `npm run dev` starts the backend on port 8000 and the frontend on port 5173. Opening http://localhost:5173 shows the dashboard. Vite passes `/api` requests to the backend, so the user only needs one address. To use other ports, set `ACCOUNTABLE_BACKEND_PORT` and `ACCOUNTABLE_FRONTEND_PORT`.
- Starting with no database file creates the tables and fills them with sample data. Starting with an existing database changes nothing.
- `npm run seed` empties every table and fills them with sample data, in the same database file. The app can keep running. A page reload shows the new data.
- Every save is written to the database at once. Changes survive a page refresh and an app restart.
- The light or dark choice is kept in the browser, not the database, so `npm run seed` doesn't change it.
- The database file is `data/accountable.db`. `data/` is git-ignored. Set `ACCOUNTABLE_DB_PATH` to use another file. Tests use their own file (see 2.8).
- The backend answers only requests addressed to `localhost` or `127.0.0.1`. Any other host name gets a 400, so a web page under another name can't read or change the data through this machine.
- "Today" and "this month" use the computer's local date.
