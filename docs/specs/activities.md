# Accountable spec: Activities

The summary and the index of the whole spec are in [spec.md](../spec.md). Section numbers are the spec's.

Stage change entries are written by rule R6 in [deals.md](deals.md). Follow-ups also show on the dashboard, in [dashboard.md](dashboard.md).

## 2.1 Records

**Activity**
- Type: note, call or email.
- Parent: one contact or one deal (decision 4).
- Description: required.
- When it happened: date and time. Defaults to now.
- Follow-up date: optional. Done: yes or no, no by default.

**Stage change entry**
- A timeline entry on a deal, written by the app whenever the deal's stage changes. Its text reads "Moved from Proposal to Negotiation". It can't be edited or deleted. It goes when its deal goes.

## 2.4 Screens

**Timeline** (on contact and deal pages)
- Newest first, by when each entry happened.
- Each entry shows a type icon, its description or stage change text, its date and time, and who added it. A stage change entry shows the person who moved the deal. On a contact's page, an entry from one of its deals also shows that deal's name. Its deals are the deals where it is the main contact.
- Follow-ups show as a pill: "Follow-up Dec 20, 2026" in Marigold when due within 7 days, "Overdue" in Raspberry when past due and not done. A done follow-up shows "Done" in muted text.
- Each activity has a checkbox to mark it done, and edit and delete buttons. Stage change entries have none of these.
- Log activity opens a dialog with: type (note, call or email), when (defaults to now), description, and an optional follow-up date. When editing, it also has a Done checkbox.
