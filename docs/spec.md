# Accountable MVP spec

Agreed on 2026-12-16 and ready to build. Written from [intent.md](intent.md), with the stack in [TECH_STACK.md](TECH_STACK.md) and the colors, type and tone from the brand guidelines.

## Decisions

These were the concerns raised for review. The spec follows the choices below.

| # | Topic | Decision | Where |
|---|---|---|---|
| 1 | Deleting leaves a deal with no organization or main contact | The database allows empty links. A deal that has lost one shows it as empty, in muted text with a Marigold dot, and its form won't save until both are set. The main contact doesn't have to belong to the organization, and nothing checks it. | 2.1, 2.4 |
| 2 | Dropping within a column needs a stored position | Each deal has a whole-number position within its stage. A drop renumbers the column. A new deal goes to the bottom. | 2.1, 2.4 |
| 3 | Reopening a won or lost deal | The close date becomes 30 days from the day it's reopened, and the user can change it. The contact stays a customer. | R4 |
| 4 | Activities, contacts and deals | An activity has exactly one parent, a contact or a deal. A contact's deals are the deals where it is the main contact, and its page lists them. Stage changes are read-only entries. A deal added into a column gets none. | 2.1, 2.2, 2.4 |
| 5 | What the funnel counts | Each stage's bar counts Won deals and open deals at that stage or later. Lost deals are left out. | 2.4 |
| 6 | Currency format | "$12,500". The dollar sign is the currency. | 3.5 |
| 7 | Six columns on a laptop | Six columns, and the board scrolls sideways. The sidebar doesn't collapse in the MVP. | 3.6 |
| 8 | Five accent colors, six stages | The four open stages take Sea Green, Marigold, Coral and Cerulean in order. Won is Midnight, and Lost is a faint Midnight tint. Raspberry means attention: late deals, overdue follow-ups and deletes. | 3.5 |
| 9 | One command, after setup | One-time setup: Node 26 (24 or later works), uv, one `npm install`, and Google Chrome for tests. Then `npm run dev` runs `uv sync` and starts both servers. | 2.6, 2.8 |
| 10 | No migrations | The MVP has no migration tool. A schema change during the build means running `npm run seed`. Before real data goes in, a migration tool is added first. | 3.2 |

## 1. Scope

In the MVP: everything under "Proposed outcome" in the intent. That is the five sections, the four kinds of record, the dashboard, timelines and follow-ups, sample data and reset, data that persists, and the local run and tests described here.

Not in the MVP: the list under "Constraints" in the intent.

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
- Organization and main contact: required whenever a deal is saved (decision 1). If either is later deleted, the deal shows it as empty, and its form won't save until it's set again. Nothing checks that the main contact belongs to the organization.
- Stage: New, Qualified, Proposal, Negotiation, Won or Lost.
- Value: whole US dollars, zero or more.
- Probability of close: whole percent, 0 to 100.
- Close date: the expected date while the deal is open. Once won or lost, the day it happened.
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
- **R4. Reopening.** Moving a deal from Won or Lost to an open stage sets its close date to 30 days from today (decision 3).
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

**Shared table behavior** (organizations, contacts, deals)
- A search box above the table. It matches the record's name and, for contacts and deals, the names of their linked organization and contact. Matching ignores case. Searching "acme" on deals finds the deals for Acme Corp.
- Click a column heading to sort ascending, and again to sort descending. An arrow shows the direction.
- An Add button above the table opens the add dialog.
- Each row has an edit button and a delete button. Clicking the row, away from those buttons, opens the record's page.
- Empty states: "No contacts yet. Add one to start." If a search matches nothing: "No contacts match "acme"."
- All rows load at once. There is no pagination.

**Add and edit:** a dialog with the fields in 2.1. Errors show under the field. Cancel closes the dialog without saving.

**Dashboard**
- Four tiles across the top:
  - Open pipeline: total value of open deals, and how many there are.
  - Expected revenue: total expected revenue of open deals (R8).
  - Won, last 12 months: total value of deals won in the last 12 months, and how many.
  - Follow-ups due: open follow-ups due today, in the next 7 days, or overdue. When any are overdue, a Raspberry pill shows how many.
- Line chart: revenue won by month, for the last 12 calendar months, this month included. A month with no wins shows zero.
- Bar chart: deals won by month, for the same months.
- Pipeline funnel: five bars, from New to Won, each labeled with its stage and value. A bar's value is the total of Won deals plus open deals at that stage or a later one. Lost deals are left out. The bars narrow as they go down (decision 5).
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
- A card shows the deal name, organization, value, probability and close date, with a Late pill when the deal is late. Clicking a card opens the deal's page.
- Drag a card to any column and to any place in it, including the top, the bottom or an empty column. The card moves at once, and so do the totals. The change is then saved. If saving fails, the card goes back to where it was and a message says so.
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
- `npm run dev` starts the backend on port 8000 and the frontend on port 5173. Opening http://localhost:5173 shows the dashboard. Vite passes `/api` requests to the backend, so the user only needs one address.
- Starting with no database file creates the tables and fills them with sample data. Starting with an existing database changes nothing.
- `npm run seed` empties every table and fills them with sample data, in the same database file. The app can keep running. A page reload shows the new data.
- Every save is written to the database at once. Changes survive a page refresh and an app restart.
- The database file is `data/accountable.db`. `data/` is git-ignored. Tests use their own file (see 2.8).
- "Today" and "this month" use the computer's local date.

### 2.7 Validation and errors

- Required fields show a message under the field, such as "Enter a name."
- Email must look like an address. Value must be a whole number of dollars, zero or more. Probability must be a whole number from 0 to 100. Dates must be real dates.
- The server checks the same rules and returns the same messages. The browser checks first, for speed.
- A failed save keeps the dialog open and shows the error.
- If the backend isn't running, the page shows: "Accountable isn't running. Start it with npm run dev, then reload this page."

### 2.8 Platform and tests

- Works in the latest Google Chrome, at 1280px wide and wider. Light mode only.
- Needs no internet connection. Fonts and icons are bundled with the app, and the app makes no outside requests.
- Runs on Mac, Linux and Windows through the npm scripts.
- `npm test` runs everything and fails if any test fails:
  - **Vitest:** formatting, expected revenue, stage defaults, late detection, board totals, form rules.
  - **pytest:** the rules in 2.2, the delete rules in 2.3, the dashboard figures and funnel, the seed's counts and relative dates, API validation, a new database being seeded on first start, and data kept across an app restart.
  - **Playwright Test in `e2e/`:** one spec for each section, plus drag, reset and persistence. It uses the installed Google Chrome. It starts its own backend on port 8001 and frontend on port 5174, and uses `data/test.db`, which is reset from the seed before each run. A test fails if the browser logs a console error.
- Before the MVP is called done, someone walks through it in Chrome the way a salesperson would (success criterion 8), and each screen is checked by eye.

## 3. Design

### 3.1 Structure

```
Browser (React, Vite dev server)
   | JSON over HTTP, /api
FastAPI backend (Python 3.12)
   | SQLAlchemy Core
SQLite file (data/accountable.db)
```

- The backend owns the rules in 2.2 and the dashboard figures.
- On a drag, the browser moves the card and recalculates totals at once, using the probabilities from `/api/stages`. The server then applies the rules and returns the saved deal. If the two disagree, the browser takes the server's version.
- The backend's database path and the frontend's backend address come from environment variables. Tests use this to run on their own ports and database.

Repo layout:

```
package.json            npm scripts; workspaces: ["frontend"]
pyproject.toml          Python dependencies, with uv.lock beside it
.python-version         3.12
backend/
  main.py               FastAPI app and startup (creates and seeds a new database)
  db.py                 engine and connection
  tables.py             SQLAlchemy Core table definitions
  schemas.py            Pydantic request and response models
  rules.py              stage rules, delete rules, dashboard figures (plain functions)
  routers/              organizations, contacts, deals, activities, dashboard, stages
  seed.py               sample data and reset (npm run seed)
  tests/                pytest
frontend/
  src/api/              HTTP client and types
  src/features/         dashboard, organizations, contacts, deals, pipeline, activities
  src/components/       table, dialog, pills, page header, sidebar
  src/theme/            colors, type and spacing as CSS variables
  src/**/*.test.tsx     Vitest
e2e/                    Playwright Test config and specs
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
- No migration tool in the MVP. A schema change during the build means running `npm run seed`. Before real data goes in, a migration tool is added first, since every change must be kept.

### 3.3 API

All routes sit under `/api` and use JSON. List routes return every row. The browser searches and sorts them.

| Method and path | Purpose |
|---|---|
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
- Pipeline drag: an optimistic update in the query cache, rolled back if the save fails.

### 3.5 Visual design

This follows the brand guidelines and takes priority over any general design advice.

**Type**
- Instrument Sans for headings and body text. Page titles 28px semibold, section titles 18px semibold, body text 15px, table text 14px, labels 13px.
- Instrument Serif in one place only: a tagline under the wordmark in the sidebar. Placeholder: "Your sales, in one place." To be confirmed.
- JetBrains Mono for numbers: money, percentages, counts, and dates in tables. Figures are tabular, so columns line up.

**Color**
- Page background #F0F4F5. Panels are white, with a 16px radius, no outline and a faint shadow to lift them off the page. Tiles inside a panel are #F0F4F5 with a 12px radius.
- Text is Midnight #073B4C. Muted text is Midnight at 70%.
- Sea Green #06D6A0: primary buttons (Midnight text), the active sidebar item, the "Customer" pill, and the revenue line in the chart.
- Marigold #FFC145: secondary highlights, such as follow-ups due within 7 days, the Edit button on record pages, and the dot for a missing link.
- Coral #F78C6B: the Proposal stage.
- Cerulean #118AB2: information. The deal count bars, the "Qualified" pill, and the focus ring.
- Raspberry #EF476F, white text: alerts only. Late deals, overdue follow-ups, and the Delete button in a confirmation.
- Sea Green and Marigold never carry text. They are fills under Midnight text. Sea Mist is not used, since there is no dark mode in the MVP.

**Stage colors**

| Stage | Fill | Text |
|---|---|---|
| New | Sea Green | Midnight |
| Qualified | Marigold | Midnight |
| Proposal | Coral | Midnight |
| Negotiation | Cerulean | White |
| Won | Midnight | White |
| Lost | Midnight at 15% | Midnight |

The same colors are used for stage pills, pipeline column headers and funnel bars.

**Other pills**
- Contact status: Lead in Midnight at 12% with Midnight text. Qualified in Cerulean with white text. Customer in Sea Green with Midnight text.
- Late: Raspberry with white text. Overdue: Raspberry with white text. Due within 7 days: Marigold with Midnight text.

**Charts**
- Line (revenue won): Sea Green, 3px, with a point per month.
- Bars (deals won): Cerulean, rounded at the top.
- Funnel: the stage colors, from New to Won.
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

### 3.6 Screen layout

- **Sidebar:** a white panel, about 220px wide, with the "Accountable" wordmark and tagline at the top, then five items: Dashboard, Organizations, Contacts, Deals, Pipeline. Each has an icon. The active item is Sea Green. There is no sign-in and no user menu.
- **Page header:** the page title, a one-line subtitle, and the primary action on the right.
- **Dashboard:**
  - Row 1: the four tiles.
  - Row 2: the revenue line chart and the deals bar chart, side by side.
  - Row 3: the pipeline funnel and the follow-ups list, side by side.
  - Row 4: recent activity, full width.
- **Pipeline:** the summary panel, then the six columns. Each column is a white panel, and each card is a #F0F4F5 tile inside it. The board scrolls sideways when it is wider than the screen (decision 7). The sidebar doesn't collapse in the MVP.
- **Record pages:** two columns on desktop. Details and related records on the left, about 40% wide. The timeline on the right, about 60%.

### 3.7 Build notes

- Dashboard figures are calculated on the server with Core aggregates. The browser's board totals use the same formulas. A test checks that both give the same figures on the sample data.
- The rules in 2.2 and 2.3 are plain functions in `rules.py`, tested without the HTTP layer.
- Read the brand guidelines before writing UI code. Read the dataviz guidance before writing chart code.

## 4. Acceptance

Each success criterion in the intent maps to the checks below.

| # | Criterion (from the intent) | Checked by |
|---|---|---|
| 1 | One command starts the app, and it opens on the dashboard with sample data | e2e on a fresh database, starting on the dashboard with figures. Manual check on a fresh clone. |
| 2 | Add, search, sort, edit and delete work for organizations, contacts and deals. Changes survive refresh and restart. Delete asks first. Reset brings back sample data. | e2e for each table and for reset. pytest for data kept across restart. |
| 3 | Contacts filter by status. Each record's page shows its linked records. | e2e |
| 4 | Dragging changes stage and probability. A card's position within a column is kept after refresh. Totals update at once. A deal added into a column starts at that stage. Late deals stand out. | e2e for each drag case and for add-into-column. pytest for R1 to R5. Vitest for board totals. |
| 5 | Activities and stage changes appear in timelines, newest first. Follow-ups show on the dashboard until done. | e2e for logging and timelines. pytest for follow-up figures. |
| 6 | Dashboard figures match the data and reflect a won deal and a new follow-up. | pytest against the seed. e2e marks a deal won and checks the tiles change. |
| 7 | Every screen is sharp, modern and on brand. The dashboard has a line chart, a bar chart and a pipeline visual. | Visual check of every screen by eye, in Chrome, against this section. |
| 8 | Used end to end in a real browser, with no console errors. | e2e console guard. Manual walkthrough in Chrome before the MVP is called done. |

Status is tracked in [STATUS.md](STATUS.md).
