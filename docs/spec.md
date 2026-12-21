# Accountable spec

This summarizes all of Accountable as it is built today. It's the first thing to read. The detail for each product area is in [specs/](specs/), and the index at the end says which file holds what. What has been built and checked so far is in [STATUS.md](STATUS.md).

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

## Index

The detail is in [specs/](specs/), one file per product area. The section numbers are the spec's, and each area file keeps the numbers of the sections it holds, so "2.4" means the same part of the spec wherever it's cited. A section can be split between files; each area file's headings give the number of the part it holds. Read this file first, then only the area files your change touches.

| File | Covers | Sections |
|---|---|---|
| [records.md](specs/records.md) | Shared table and dialog behavior, deleting, validation and errors | 2.3, 2.4 (shared table and dialogs), 2.7 |
| [organizations.md](specs/organizations.md) | The organization record and the organizations screens | 2.1, 2.4 |
| [contacts.md](specs/contacts.md) | The contact record and the contacts screens | 2.1, 2.4 |
| [deals.md](specs/deals.md) | The deal record, the stage rules R1 to R8, and the deals screens | 2.1, 2.2, 2.4 |
| [pipeline.md](specs/pipeline.md) | The pipeline board: layout, cards, drag and keyboard | 2.4, 3.1, 3.4, 3.6 |
| [activities.md](specs/activities.md) | Activities, stage change entries and the timeline | 2.1, 2.4 |
| [dashboard.md](specs/dashboard.md) | The dashboard: figures, charts, lists and layout | 2.4, 3.6 |
| [appearance.md](specs/appearance.md) | Light and dark mode | 2.4, 3.5 |
| [visual-design.md](specs/visual-design.md) | Type, colors, charts, buttons, tone, and the layouts of the sidebar, page header and record pages | 3.5, 3.6, 3.7 |
| [setup-and-data.md](specs/setup-and-data.md) | Sample data, starting the app, resetting and keeping data | 2.5, 2.6 |
| [platform-and-tests.md](specs/platform-and-tests.md) | Browsers, platforms, offline use, and the tests and checks | 2.8 |
| [architecture.md](specs/architecture.md) | Structure, data model, API, frontend and build notes | 3.1, 3.2, 3.3, 3.4, 3.7 |
