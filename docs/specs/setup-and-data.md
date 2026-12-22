# Accountable spec: Setup and data

The summary and the index of the whole spec are in [spec.md](../spec.md). Section numbers are the spec's.

## 2.5 Sample data

The reset creates:
- About 8 organizations, in at least five industries.
- About 20 contacts, covering leads, qualified contacts and customers.
- About 25 deals across all six stages. That includes about 10 deals won and 3 lost in the last 12 months, each with its stage change entries. It also includes several open deals expected to close in the next three months, and 3 open deals that are late.
- Activities: notes, calls and emails. About 4 follow-ups are due in the next 7 days, 2 are overdue, and a few are already done.
- The data follows R1 and R5. A won deal's main contact is a customer, and a deal's probability matches its stage.
- Every date is relative to today in the team time zone, on the day the reset runs.
- Sample records have no one who added them, so they show no "Added by" line (records.md, 2.1).
- The sample data loads on the first start, when the tables are empty (2.6).

## 2.6 Starting, resetting and keeping data

- `npm run build` builds the frontend into `frontend/dist`. `npm start` runs the built app on `PORT` (8000 if it isn't set), the way Render runs it (2.8).
- `npm run test-stack` starts the test servers: the fake sign-in server, the backend on `data/test.db`, and the frontend on port 5174. It prints the test account, for a manual look at the app or for the ui-check agent (2.8). It never touches the team's database or Supabase.
- One-time setup: install Node 26 (24 or later also works) and uv, then run `npm install` once in the repo. Install Google Chrome too, for `npm test`. Then create the `.env` file described below. After that, `npm run dev` runs `uv sync` itself.
- The settings are in `.env`, which is git-ignored. `.env.example` in the repo lists every setting with a note. Copy it to `.env` to start. A setting already set in the shell wins over `.env`. A setting the app needs and doesn't have stops startup with a message that names it.
  - `DATABASE_URL`: the Postgres database on Supabase.
  - `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`: for sign-in (2.9).
  - `ACCOUNTABLE_TIME_ZONE`: the team's time zone (see below).
- `npm run dev` starts the backend on port 8000 and the frontend on port 5173. Opening http://localhost:5173 shows the dashboard. Vite passes `/api` requests to the backend, so the user only needs one address. To use other ports, set `ACCOUNTABLE_BACKEND_PORT` and `ACCOUNTABLE_FRONTEND_PORT`.
- On the first start, when the tables are empty, the app creates them and fills them with sample data. Later starts change no data. Pending migrations run on every start (3.2).
- `npm run seed` empties every table and fills them with sample data, in the same database. It refuses to run when `DATABASE_URL` points at any Postgres database, so it can't wipe the team's data ("npm run seed didn't run: DATABASE_URL points at Postgres, so the team's data is left as it is."). The app can keep running. A page reload shows the new data. Starting the app doesn't refuse: a new Postgres database is filled on its first start, as above.
- Every save is written to the database at once. Changes survive a page refresh and an app restart.
- The theme choice is kept in the browser, not the database, so `npm run seed` doesn't change it.
- The data is in the database that `DATABASE_URL` names, which is Postgres on Supabase. Tests use their own SQLite files (see 2.8).
- The backend answers only requests addressed to `localhost`, `127.0.0.1` or the Render address when deployed (2.8). Any other host name gets a 400, so a web page under another name can't read or change the data through this server.
- "Today" and "this month", and every date and time the app shows, use the team time zone in `ACCOUNTABLE_TIME_ZONE`. They don't use the computer's or the browser's time zone.
