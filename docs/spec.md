# Accountable spec

This summarizes all of Accountable as it is built today. It's the first thing to read. The detail for each product area is in [specs/](specs/), and the index at the end says which file holds what. What has been built and checked so far is in [STATUS.md](STATUS.md).

## Problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

Accountable is a business management system: a sales CRM that will grow into a full Business OS, including ERP. Today it is a complete sales CRM for a small team. Everyone signs in and works on the same records. Think of it as a private Salesforce that does the everyday CRM essentials really well. It should feel sharp, modern and professional, and be a pleasure to use.

A small sales team uses it in a browser every day. Their data is kept in a hosted Postgres database on Supabase, which also handles sign-in. No other systems are involved.

## 1. Scope

In the product today:
- Sign-in with an email and password, and a user menu (2.9).
- Who added each record and activity, shown on the record's page and in its timeline (2.1).
- Search in the top bar for organizations, contacts and deals (2.10).
- Five sections: Dashboard, Organizations, Contacts, Deals and Pipeline (2.4).
- Four kinds of record: organizations, contacts, deals and activities (2.1).
- Timelines and follow-ups (2.4), sample data and reset (2.5), and data that persists (2.6).
- Light, dark and System themes, chosen from the user menu (2.4, 3.5).
- A local run, with tests (2.6, 2.8), and a deployment on Render (2.8).

Not in the product yet:
- Roles and permissions. Everyone can do everything (2.9).
- A log of every change, with who made it.
- Signing in with Google, magic links or a password reset (2.9).
- Moving the data in the local SQLite file to Supabase (2.6).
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
| 9 | One command, after setup | One-time setup: Node 26 (24 or later works), uv, one `npm install`, Google Chrome for tests, and the settings in `.env` (2.6). Then `npm run dev` runs `uv sync` and starts both servers. | 2.6, 2.8 |
| 10 | Migrations | Schema changes are migrations. They run when the app starts, so existing data is kept. `npm run seed` still replaces the data, and it refuses to run against any Postgres database. | 2.6, 3.2 |
| 11 | Visual direction | Mockup C: a Midnight hero panel, large figures, and stage colors as solid blocks. [c-dashboard.html](mockups/c-dashboard.html) and [c-pipeline.html](mockups/c-pipeline.html), with their screenshots, are the visual reference. Mockups A and B stay in `docs/mockups/` for comparison only. | 3.5, 3.6 |
| 12 | Theme | The theme is chosen in the user menu: Light, Dark or System. Light is the default, and the choice is remembered in the browser. The layout is the same in every theme. | 2.4, 2.9, 3.5, 3.6 |
| 13 | Contrast in dark mode | WCAG AA: body text needs 4.5:1, and large text and the focus ring need 3:1. Text on Cerulean and Raspberry is black in dark mode, since white fails the 4.5:1 rule on them. | 3.5 |
| 14 | Sign-in | Supabase Auth, with an email and password. There is no sign-up page and no password reset. People are added in Supabase's dashboard. Signed out, every page shows the sign-in screen. | 2.9 |
| 15 | Everyone can do everything | Every team member sees and changes every record. There are no roles. | 2.9 |
| 16 | Who added a record | Each record and activity shows who added it, by display name. The database also keeps who last changed it, but the app doesn't show that. | 2.1, 2.9 |
| 17 | One team time zone | "Today", and every date and time, use the team time zone set in `.env`. Each person's browser time zone isn't used. | 2.6, 3.1 |
| 18 | Search matches names only | The top-bar search matches a record's own name. The table search on each list also matches linked names. | 2.10 |
| 19 | Data store | The data is in Postgres on Supabase, through SQLAlchemy Core. The local SQLite file isn't moved, and the app no longer uses it. Tests keep their own SQLite files. | 2.6, 3.2 |
| 20 | Display name | A person is shown by the full name on their Supabase user. If none is set, the part of their email before the @ is used. Initials are the first letters of the first two words of the name. | 2.9 |

## Index

The detail is in [specs/](specs/), one file per product area. The section numbers are the spec's, and each area file keeps the numbers of the sections it holds, so "2.4" means the same part of the spec wherever it's cited. A section can be split between files; each area file's headings give the number of the part it holds. Read this file first, then only the area files your change touches.

| File | Covers | Sections |
|---|---|---|
| [records.md](specs/records.md) | Shared table and dialog behavior, who added each record, deleting, validation and errors | 2.1 (who added a record), 2.3, 2.4 (shared table and dialogs), 2.7 |
| [organizations.md](specs/organizations.md) | The organization record and the organizations screens | 2.1, 2.4 |
| [contacts.md](specs/contacts.md) | The contact record and the contacts screens | 2.1, 2.4 |
| [deals.md](specs/deals.md) | The deal record, the stage rules R1 to R8, and the deals screens | 2.1, 2.2, 2.4 |
| [pipeline.md](specs/pipeline.md) | The pipeline board: layout, cards, drag and keyboard | 2.4, 3.1, 3.4, 3.6 |
| [activities.md](specs/activities.md) | Activities, stage change entries and the timeline | 2.1, 2.4 |
| [dashboard.md](specs/dashboard.md) | The dashboard: figures, charts, lists and layout | 2.4, 3.6 |
| [appearance.md](specs/appearance.md) | Light, dark and System themes | 2.4, 3.5 |
| [sign-in.md](specs/sign-in.md) | Sign-in, the sign-in screen, the user menu and names | 2.9 |
| [search.md](specs/search.md) | The search in the top bar | 2.10 |
| [visual-design.md](specs/visual-design.md) | Type, colors, charts, buttons, tone, and the layouts of the sidebar, top bar, sign-in screen, page header and record pages | 3.5, 3.6, 3.7 |
| [setup-and-data.md](specs/setup-and-data.md) | Sample data, starting the app, the settings in `.env`, resetting and keeping data | 2.5, 2.6 |
| [platform-and-tests.md](specs/platform-and-tests.md) | Browsers, platforms, the internet connection, deploying on Render, and the tests and checks | 2.8 |
| [architecture.md](specs/architecture.md) | Structure, data model, API, frontend and build notes | 3.1, 3.2, 3.3, 3.4, 3.7 |
