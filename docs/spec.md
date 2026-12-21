# Accountable spec

This describes all of Accountable as it is built today. It's the first thing to read. What has been built and checked so far is in [STATUS.md](STATUS.md).

## Problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

Accountable is a business management system: a sales CRM that will grow into a full Business OS, including ERP. Today it is a complete sales CRM for one person, running on their own computer. Think of it as a private Salesforce that does the everyday CRM essentials really well. It should feel sharp, modern and professional, and be a pleasure to use.

It is used by one salesperson, on their own computer every day. No other systems are involved.

## 1. Scope

In the product today:
- Five sections: Dashboard, Organizations, Contacts, Deals and Pipeline (2.4).
- Four kinds of record: organizations, contacts, deals and activities (2.1).
- Timelines and follow-ups (2.4), sample data and reset (2.5), and data that persists (2.6).
- Light and dark mode, with a toggle on every page (2.4, 3.5).
- A local run, with tests (2.6, 2.8).

Not in the product yet:
- Sign-in, user accounts or several users, and a record of who did what.
- Several people sharing the same data.
- Making Accountable available to people beyond the computer it runs on.
- Following the device's own dark mode setting.
- A layout for phones.
- AI features.
- Email, calendar or phone integrations.
- Currencies other than US dollars.
- Reports beyond the dashboard.
- Tags or custom fields.
- Changing the pipeline stages.
- Importing or exporting data.
- Recording why a deal was lost.

## Decisions

The choices that shape the product. Each is also stated in the section it points to.

| # | Topic | Decision | Where |
|---|---|---|---|
| 1 | Deleting leaves a deal with no organization or main contact | The database allows empty links. A deal that has lost one shows it as empty, in muted text with a Marigold dot, and its form won't save until both are set. The main contact doesn't have to belong to the organization, and nothing checks it. | 2.1, 2.4 |
| 2 | Dropping within a column needs a stored position | Each deal has a whole-number position within its stage. A drop renumbers the column. A new deal goes to the bottom. | 2.1, 2.4 |
| 3 | Reopening a won or lost deal | The close date becomes 30 days from the day it's reopened, and the user can change it. The contact stays a customer. | R4 |
| 4 | Activities, contacts and deals | An activity has exactly one parent, a contact or a deal. A contact's deals are the deals where it is the main contact, and its page lists them. Stage changes are read-only entries. A deal added into a column gets none. | 2.1, 2.2, 2.4 |
| 5 | What the funnel counts | Each stage's bar counts Won deals and open deals at that stage or later. Lost deals are left out. | 2.4 |
| 6 | Currency format | "$12,500". The dollar sign is the currency. | 3.5 |
| 7 | Six columns on a laptop | Six columns, and the board scrolls sideways. The sidebar doesn't collapse. | 3.6 |
| 8 | Five accent colors, six stages | The four open stages take Sea Green, Marigold, Coral and Cerulean in order. Won is Midnight, and Lost is a faint Midnight tint. Raspberry means attention: late deals, overdue follow-ups and deletes. | 3.5 |
| 9 | One command, after setup | One-time setup: Node 26 (24 or later works), uv, one `npm install`, and Google Chrome for tests. Then `npm run dev` runs `uv sync` and starts both servers. | 2.6, 2.8 |
| 10 | No migrations | There is no migration tool yet. A schema change means running `npm run seed`, which replaces the data. Before real data is kept, a migration tool is added first. | 3.2 |
| 11 | Visual direction | Mockup C: a Midnight hero panel, large figures, and stage colors as solid blocks. [c-dashboard.html](mockups/c-dashboard.html) and [c-pipeline.html](mockups/c-pipeline.html), with their screenshots, are the visual reference. Mockups A and B stay in `docs/mockups/` for comparison only. | 3.5, 3.6 |
| 12 | Dark mode | A toggle at the bottom of the sidebar, on every page. Light mode is the default, and the choice is remembered in the browser. The layout is the same in both modes. | 2.4, 3.5, 3.6 |
| 13 | Contrast in dark mode | WCAG AA: body text needs 4.5:1, and large text and the focus ring need 3:1. Text on Cerulean and Raspberry is black in dark mode, since white fails the 4.5:1 rule on them. | 3.5 |

## 2. Requirements

### 2.1 Records

**Organization**
- Name: required.
- Website, industry, notes: optional. The website is stored as typed and shown as a link.
- Has many contacts and many deals. Has no timeline.

**Contact**
- Name: required.
- Email: optional. If given, it must look like an address: some text, an @, more text, a dot, and more text, with no spaces.
- Phone and job title: optional.
- Organization: optional.
- Status: lead, qualified or customer. New contacts start as leads.

**Deal**
- Name: required.
- Organization and main contact: required whenever a deal is saved (decision 1). If either is later deleted, the deal shows it as empty, in muted text with a Marigold dot, and its form won't save until it's set again. Nothing checks that the main contact belongs to the organization.
- Stage: New, Qualified, Proposal, Negotiation, Won or Lost.
- Value: whole US dollars, zero or more. A blank value is saved as $0, for a new deal or an edit.
- Probability of close: whole percent, 0 to 100.
- Close date: the expected date while the deal is open. Once won or lost, the day it happened. A new open deal left without one closes 30 days from today, as the form suggests. An open deal being edited needs one.
- Position: order within its stage. A drop renumbers the column. A new deal goes to the bottom of its column (decision 2).

**Activity**
- Type: note, call or email.
- Parent: one contact or one deal (decision 4).
- Description: required.
- When it happened: date and time. Defaults to now.
- Follow-up date: optional. Done: yes or no, no by default.

**Stage change entry**
- A timeline entry on a deal, written by the app whenever the deal's stage changes. Its text reads "Moved from Proposal to Negotiation". It can't be edited or deleted. It goes when its deal goes.

### 2.2 Stages and the rules that go with them

| Stage | Open or closed | Usual probability |
|---|---|---|
| New | Open | 10% |
| Qualified | Open | 25% |
| Proposal | Open | 50% |
| Negotiation | Open | 75% |
| Won | Closed | 100% |
| Lost | Closed | 0% |

The browser gets the stage list and usual probabilities from the API (`GET /api/stages`), so the rule lives in one place.

- **R1. Probability on a stage change.** When a deal changes stage, by drag or by its form, its probability becomes the new stage's usual probability. If the same save also sets a probability by hand, that one is used.
- **R2. Probability kept.** A probability set by hand stays until the stage changes.
- **R3. Closing.** Moving a deal into Won or Lost sets its close date to today, whatever date came with the move.
- **R4. Reopening.** Moving a deal from Won or Lost to an open stage sets its close date to 30 days from today, and the contact stays a customer (decision 3).
- **R5. Customers.** Moving a deal into Won makes its main contact a customer, if the contact is a lead or qualified. This applies to any move into Won, including adding a deal straight into Won. Nothing else changes a contact's status automatically.
- **R6. Stage change entries.** Each change of stage adds an entry to the deal's timeline, dated now. Adding a deal, or saving it without a stage change, adds none.
- **R7. Late.** An open deal (New to Negotiation) whose close date is before today is late. Won and Lost deals are never late.
- **R8. Expected revenue.** A deal's expected revenue is its value times its probability, divided by 100. Totals add up the unrounded figures and round the sum to whole dollars. Only open deals count toward pipeline totals.

### 2.3 Deleting

| Delete | What happens to linked records |
|---|---|
| Organization | Its contacts and deals stay, with no organization. |
| Contact | Its deals stay, with no main contact. Its own activities are deleted. Activities on its deals stay. |
| Deal | Its activities and stage change entries are deleted. |
| Activity | Nothing else is affected. |

Every delete asks first. The confirmation names the records affected, with counts, says the change can't be undone, and offers Cancel and Delete. For example: "Delete Acme Corp? Its 3 contacts and 4 deals stay, but they lose their organization. This can't be undone."

### 2.4 Screens

**Appearance** (every page)
- A toggle at the bottom of the sidebar switches between light and dark mode. Its label names the mode it switches to: "Dark" in light mode, "Light" in dark mode.
- Light mode is the default. The app remembers the choice in this browser, so it's still set after a reload or an app restart.
- Dark mode changes colors only. Charts, dialogs, tooltips and messages follow the mode too, using the colors in 3.5.

**Shared table behavior** (organizations, contacts, deals)
- A search box above the table. It matches the record's name and, for contacts and deals, the names of their linked organization and contact. Matching ignores case. Searching "acme" on deals finds the deals for Acme Corp.
- Click a column heading to sort ascending, and again to sort descending. An arrow shows the direction.
- An Add button above the table opens the add dialog.
- Each row has an edit button and a delete button. Clicking the row, away from those buttons, opens the record's page.
- Empty states: "No contacts yet. Add one to start." If a search matches nothing: "No contacts match "acme"."
- All rows load at once. There is no pagination.

**Add and edit:** a dialog with the fields in 2.1. Errors show under the field. Cancel closes the dialog without saving.

**Dashboard**
- Four headline figures across the top, in three panels:
  - Hero panel: open pipeline (total value of open deals, and how many there are), and expected revenue of open deals (R8). Below them, a strip of open value split by stage, with a legend giving each open stage's value.
  - Won, last 12 months: total value of deals won in the last 12 months, how many, and the value won so far this month.
  - Follow-ups due: open follow-ups due today, in the next 7 days, or overdue. When any are overdue, a Raspberry pill shows how many.
- Line chart: revenue won by month, for the last 12 calendar months, this month included. A month with no wins shows zero.
- Bar chart: deals won by month, for the same months.
- Pipeline funnel: five stepped columns, from New to Won, each labeled with its stage, value, deal count and share of the New value. A column's value is the total of Won deals plus open deals at that stage or a later one. Lost deals are left out. The columns get shorter from left to right (decision 5).
- Follow-ups: the list behind the tile, oldest first. Each row shows its date, the record it belongs to, its description and a checkbox. Ticking the checkbox marks it done and removes it from the list.
- Recent activity: the latest 10 entries across all records, stage change entries included, newest first. Each entry links to its record.
- Months are calendar months by close date, in local time. Dashboard figures refresh after every save.

**Organizations**
- Table: name, industry, website, number of contacts, number of deals.
- Page: details (website, industry, notes) with Edit, then a contacts table and a deals table. No timeline.

**Contacts**
- Above the table, a filter: All, Lead, Qualified, Customer, each with its count. The filter and the search work together.
- Table: name, email, organization, job title, status.
- Page: details with Edit, a link to the organization, a table of the deals where this contact is the main contact, and the timeline with a Log activity button.

**Deals**
- Table: name, organization, main contact, stage, value, probability, close date. A late deal shows a "Late" pill beside its close date. Default sort: close date, earliest first.
- Page: a header with name, stage and value. A details panel with links to the organization and main contact, value, probability, close date and Edit. The timeline with a Log activity button.

**Pipeline**
- A summary panel at the top: number of open deals, their total value and their expected revenue.
- Six columns, one per stage, in stage order. Each column header shows the stage name, the number of deals and their total value. Open stages also show expected revenue. Won and Lost show the count and value only.
- A card shows the deal name, organization, value, probability and date, with a Late pill when the deal is late. The date reads "Closes Jan 8, 2027" for an open deal, and "Won Dec 2, 2026" or "Lost Nov 4, 2026" for a closed one. Clicking a card opens the deal's page.
- Drag a card to any column and to any place in it, including the top, the bottom or an empty column. While a card is dragged, it tilts slightly and lifts with a shadow, and a Sea Green "Drop here" slot shows where it will land. The card moves at once, and so do the totals. The change is then saved. If saving fails, the card goes back to where it was and a message says so.
- Keyboard: Space picks a card up, arrow keys move it, Space drops it and Escape cancels.
- An Add deal button at the bottom of each column opens the add dialog with that column's stage already chosen. The new deal goes to the bottom of that column.

**Timeline** (on contact and deal pages)
- Newest first, by when each entry happened.
- Each entry shows a type icon, its description or stage change text, and its date and time. On a contact's page, an entry from one of its deals also shows that deal's name. Its deals are the deals where it is the main contact.
- Follow-ups show as a pill: "Follow-up Dec 20, 2026" in Marigold when due within 7 days, "Overdue" in Raspberry when past due and not done. A done follow-up shows "Done" in muted text.
- Each activity has a checkbox to mark it done, and edit and delete buttons. Stage change entries have none of these.
- Log activity opens a dialog with: type (note, call or email), when (defaults to now), description, and an optional follow-up date. When editing, it also has a Done checkbox.

### 2.5 Sample data

The reset creates:
- About 8 organizations, in at least five industries.
- About 20 contacts, covering leads, qualified contacts and customers.
- About 25 deals across all six stages. That includes about 10 deals won and 3 lost in the last 12 months, each with its stage change entries. It also includes several open deals expected to close in the next three months, and 3 open deals that are late.
- Activities: notes, calls and emails. About 4 follow-ups are due in the next 7 days, 2 are overdue, and a few are already done.
- The data follows R1 and R5. A won deal's main contact is a customer, and a deal's probability matches its stage.
- Every date is relative to the day the reset runs.

### 2.6 Starting, resetting and keeping data

- One-time setup: install Node 26 (24 or later also works) and uv, then run `npm install` once in the repo. Install Google Chrome too, for `npm test`. After that, `npm run dev` runs `uv sync` itself.
- `npm run dev` starts the backend on port 8000 and the frontend on port 5173. Opening http://localhost:5173 shows the dashboard. Vite passes `/api` requests to the backend, so the user only needs one address. To use other ports, set `ACCOUNTABLE_BACKEND_PORT` and `ACCOUNTABLE_FRONTEND_PORT`.
- Starting with no database file creates the tables and fills them with sample data. Starting with an existing database changes nothing.
- `npm run seed` empties every table and fills them with sample data, in the same database file. The app can keep running. A page reload shows the new data.
- Every save is written to the database at once. Changes survive a page refresh and an app restart.
- The light or dark choice is kept in the browser, not the database, so `npm run seed` doesn't change it.
- The database file is `data/accountable.db`. `data/` is git-ignored. Set `ACCOUNTABLE_DB_PATH` to use another file. Tests use their own file (see 2.8).
- The backend answers only requests addressed to `localhost` or `127.0.0.1`. Any other host name gets a 400, so a web page under another name can't read or change the data through this machine.
- "Today" and "this month" use the computer's local date.

### 2.7 Validation and errors

- Required fields show a message under the field, such as "Enter a name."
- Email must look like an address. Value must be a whole number of dollars, zero or more. Probability must be a whole number from 0 to 100. Dates must be real dates.
- The server checks the same rules and returns the same messages. The browser checks first, for speed.
- A failed save keeps the dialog open and shows the error.
- A failed change outside a dialog, such as ticking Done, shows its message beside the item it changed. A page whose data can't load shows the message in place of its content.
- If the backend isn't running, the page shows: "Accountable isn't running. Start it with npm run dev, then reload this page."

### 2.8 Platform and tests

- Works in the latest Google Chrome, at 1280px wide and wider, in light and dark mode.
- Needs no internet connection. Fonts and icons are bundled with the app, and the app makes no outside requests.
- Runs on Mac, Linux and Windows through the npm scripts.
- `npm test` runs everything and fails if any test fails:
  - **Vitest:** formatting, expected revenue, stage defaults, late detection, board totals, form rules. The unit tests must cover at least 80% of the frontend's code.
  - **pytest:** the rules in 2.2, the delete rules in 2.3, the dashboard figures and funnel, the seed's counts and relative dates, API validation, a new database being seeded on first start, and data kept across an app restart. Together these must cover at least 80% of the backend's code.
  - **Playwright Test in `e2e/`:** one spec for each section, plus drag, reset, persistence and appearance (the toggle, and the choice kept after a reload). It uses the installed Google Chrome. It starts its own backend on port 8001 and frontend on port 5174, and uses `data/test.db`, which is reset from the seed before each run. The persistence spec also starts, and stops, a second backend on port 8002 on the same file, to check that data survives a restart. A test fails if the browser logs a console error.
- `npm run check` runs, in turn: Prettier and ESLint for the frontend (the recommended TypeScript, React Hooks and accessibility rules), `ruff format` and `ruff check` for the backend, a limit of 15 on the complexity of each function, `tsc` for the frontend, `ty` for the backend, gitleaks over the repo (the git-ignored `.env` is allowed), and then `npm test`. It runs every check even when one fails, and exits 1 if any failed. `npm run check:quick` does the same without the end-to-end tests.

## 3. Design

### 3.1 Structure

```
Browser (React, Vite dev server)
   | JSON over HTTP, /api
FastAPI backend (Python 3.12)
   | SQLAlchemy Core
SQLite file (data/accountable.db)
```

- The stack is in [TECH_STACK.md](TECH_STACK.md).
- The backend owns the rules in 2.2 and the dashboard figures.
- On a drag, the browser moves the card and recalculates totals at once, using the probabilities from `/api/stages`. The server then applies the rules and returns the saved deal. If the two disagree, the browser takes the server's version.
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

### 3.2 Data model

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

### 3.3 API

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

### 3.4 Frontend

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
- Pipeline drag: an optimistic update. The move is shown at once from a list of moves still being saved, on top of the deals from the server. When a save settles, its move leaves that list, so the server's answer takes over. A failed save takes back only its own move.

### 3.5 Visual design

This follows the brand guidelines and takes priority over any general design advice. The chosen direction is mockup C (decision 11): large figures, a Midnight hero panel, and stage colors as solid blocks.

**Type**
- Instrument Sans for headings and body text. Page titles 34px bold, section titles 18px semibold, body text 15px, table text 14px, labels 13px.
- Instrument Serif in one place only: the tagline "Your sales, in one place." above the dashboard's title. Other pages put a plain one-line hint in Instrument Sans above their title, such as "Drag a card to change its stage." on the pipeline.
- JetBrains Mono for numbers: money, percentages, counts, and dates in tables and on cards. Figures are tabular, so columns line up. Headline figures are large: 52px for open pipeline, 34 to 40px for the other headline figures, 30px in the pipeline summary.

**Color**
- Page background #F0F4F5. Panels are white, with a 20px radius, no outline and a faint shadow to lift them off the page. Tiles and cards are 14px radius. Buttons are 12px.
- Text is Midnight #073B4C. Muted text is Midnight at 70%.
- Midnight panels: the dashboard hero and the pipeline summary are Midnight fills, with white figures and Sea Mist #CDD8DB labels. Expected revenue on those panels is Sea Green. These are the only dark surfaces in light mode. Dark mode is set out below.
- Sea Green #06D6A0: primary buttons (Midnight text), the active sidebar item, the Won tile on the dashboard (Midnight text), the "Customer" pill, the revenue line and its flat area fill, and the drop slot on the pipeline.
- Marigold #FFC145: secondary highlights, such as follow-ups due within 7 days, the Edit button on record pages, and the dot for a missing link.
- Coral #F78C6B: the Proposal stage.
- Cerulean #118AB2: information. The deal count bars, the "Qualified" pill, and the focus ring.
- Raspberry #EF476F, white text: alerts only. Late deals, overdue follow-ups, and the Delete button in a confirmation.
- Sea Green and Marigold carry no small text on light backgrounds. They are fills under Midnight text. On Midnight panels, Sea Green is used only for large figures.

**Stage colors**

| Stage | Fill | Text |
|---|---|---|
| New | Sea Green | Midnight |
| Qualified | Marigold | Midnight |
| Proposal | Coral | Midnight |
| Negotiation | Cerulean | White |
| Won | Midnight | White |
| Lost | Midnight at 15% | Midnight |

The same colors are used for stage pills, pipeline column headers, the hero panel's stage strip and the funnel columns.

**Other pills**
- Contact status: Lead in Midnight at 12% with Midnight text. Qualified in Cerulean with white text. Customer in Sea Green with Midnight text.
- Late: Raspberry with white text. Overdue: Raspberry with white text. Due within 7 days: Marigold with Midnight text.

**Charts**
- Line (revenue won): Sea Green, 3px, with a point per month, over a flat Sea Green area fill at 14%.
- Bars (deals won): Cerulean, rounded at the top, with the count above each bar.
- Funnel: stepped columns in the stage colors, from New to Won, rounded at the top. The deal count sits inside each column. The value goes above, and the stage name and share go below.
- Stage strip (hero panel): one bar split into the four open stages, sized by value, with small gaps between them.
- Gridlines Midnight at 8%. Axis labels in JetBrains Mono, 12px. Tooltips are white panels.
- The dashboard gets its impact from large figures, clear charts and the stage colors.

**Buttons and inputs**
- Primary (Sea Green, Midnight text): Add, Save, Log activity.
- Secondary (Marigold, Midnight text): Edit on record pages.
- Cancel is a text button. Delete in a confirmation is Raspberry with white text. Row delete icons are Midnight and turn Raspberry on hover.
- Inputs are filled #F0F4F5 with a 10px radius and no border. Keyboard focus shows a 3px Cerulean ring. This is the one outline in the app, and it appears only on keyboard focus.

**Surfaces**
- No borders on panels. No accent on one edge of a panel. No line at the top of the page. No gradients.
- Table rows are separated by spacing and a light hover tint, not by lines.

**Money, dates and numbers**
- Money: "$12,500". The dollar sign is the currency, so every amount shows it. Percentages: "75%". Counts: "12".
- Dates: "Dec 16, 2026". Date and time: "Dec 16, 2026, 2:30 PM". Months on charts: "Dec".

**Tone**
- Plain business English. Short labels, sentence case, no exclamation marks.
- Examples: "Add deal", "Log activity", "No deals yet. Add one to start.", "Moved from Proposal to Negotiation", "Delete Jane Smith? Her 2 deals stay, but they lose their main contact. Her 5 activities are deleted too. This can't be undone."

**Dark mode**

Dark mode changes colors only. The layout, type and spacing are the same as in light mode. Each color is a token, and dark mode sets new values for the same tokens, so no screen overrides a color.

- Page background #04232E, a deep Midnight that keeps the feel of the app.
- Panels, dialogs, cards, the sidebar rail and tooltips are black, with no outline.
- The Midnight panels (the hero and the pipeline summary) stay Midnight, with the same figures and labels as in light mode.
- Sea Green, Marigold, Coral, Cerulean and Raspberry keep their fills. The text on Cerulean and Raspberry is black in dark mode, not white (decision 13). Light mode keeps white there.
- Contrast: text meets WCAG AA. Body text needs 4.5:1, and large text and the focus ring need 3:1.

These parts change in dark mode. The light-mode values are shown for comparison.

| Part | Light mode | Dark mode |
|---|---|---|
| Text | Midnight | Sea Mist #CDD8DB |
| Muted text | Midnight at 70% | Sea Mist at 70% |
| Input fill | #F0F4F5 | #04232E, with Sea Mist text |
| Gridlines | Midnight at 8% | Sea Mist at 8% |
| Won stage | Midnight fill, white text | Sea Mist fill, Midnight text |
| Lost stage | Midnight at 15% fill, Midnight text | Sea Mist at 15% fill, Sea Mist text |
| Text on Cerulean and Raspberry (Negotiation, Qualified, Late, Overdue, Delete) | White | Black |
| Column head count and note | Midnight at 80% and 85% | Midnight at full strength, for contrast |
| Drop slot text | Midnight | Sea Mist |
| Lead pill | Midnight at 12%, Midnight text | Sea Mist at 12%, Sea Mist text |
| Pipeline column | Midnight at 6% | Sea Mist at 6% |
| Row delete icon | Midnight, Raspberry on hover | Sea Mist, Raspberry on hover |
| Recent activity, other entries | Light grey square | Sea Mist at 12% square |
| Record timeline icon | Page colour, #F0F4F5 | Sea Mist at 12% square. A stage change keeps its Midnight square |
| Placeholder text in search boxes | #757575, the browser's default | Sea Mist at 70% |
| Drop slot fill | Sea Green at 25% | Sea Green at 30% |
| Shadows | Midnight at 4% to 22% | Black at 35% to 60% |
| Dialog backdrop | Midnight at 35% | Black at 60% |

### 3.6 Screen layout

- **Sidebar:** a narrow rail, about 80px wide, white in light mode and black in dark mode. At the top is the "A" mark, a Midnight square with a Sea Green letter. Below it are five items, each an icon with a short label underneath: Dashboard, Organizations, Contacts, Deals, Pipeline. The active item is a Sea Green block. There is no sign-in and no user menu. The rail doesn't expand or collapse. At the bottom of the rail is the dark mode toggle (2.4).
- **Page header:** the tagline or hint line above the page title, as described under Type. The primary action is on the right. On the dashboard, today's date sits beside the action.
- **Dashboard:**
  - Row 1: the hero panel (about half the width), then the Won tile, then the Follow-ups tile.
  - Row 2: the revenue line chart (wider) and the deals bar chart, side by side.
  - Row 3: the funnel, the follow-ups list and recent activity, side by side. In recent activity, stage change entries have a Midnight icon square with a Sea Green arrow. Other entry types have a light grey square.
- **Pipeline:** the Midnight summary panel, then the six columns. Each column is a rounded container tinted with Midnight at 6%, or Sea Mist at 6% in dark mode. At the top of each column is a header block filled with its stage color, showing the stage name, the count, the total value, and "Expected $x" for open stages or "Closed and won" or "Closed and lost" for the others. Under the header are white cards, then a white Add deal button. In dark mode, the cards and the button are black. On a card, the value is 16px mono and the probability sits in a small grey chip. The board scrolls sideways when it is wider than the screen (decision 7).
- **Record pages:** two columns on desktop. Details and related records on the left, about 40% wide. The timeline on the right, about 60%. They use the same panels, radii and type as the dashboard.

### 3.7 Build notes

- Dashboard figures are calculated on the server with Core aggregates. The browser's board totals use the same formulas. A test checks that both give the same figures on the sample data.
- The rules in 2.2 and 2.3 are plain functions in `rules.py`, tested without the HTTP layer.
- The brand guidelines, in the `brand` skill, are the source for color, type and tone. The dataviz guidance applies to charts.
- Match the screens to `docs/mockups/c-dashboard.png` and `docs/mockups/c-pipeline.png`. Copy the layout and styling from the mockup HTML, but not its code: the mockups use hand-drawn SVG charts and Google Fonts links, and the app uses Recharts and bundled fonts (3.4).
