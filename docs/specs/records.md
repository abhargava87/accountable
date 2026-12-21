# Accountable spec: Records

The summary and the index of the whole spec are in [spec.md](../spec.md). Section numbers are the spec's.

This file holds what every record shares: who added it, the tables, the add and edit dialogs, deleting, and validation. Each record's own fields are in its file: [organizations.md](organizations.md), [contacts.md](contacts.md), [deals.md](deals.md) and [activities.md](activities.md).

## 2.1 Who added a record

Every organization, contact, deal and activity records who added it and who last changed it. The record's page shows the adder in its details, as "Added by Jane Smith". Each timeline entry shows the same line after its date and time, stage change entries included. A stage change entry is added by the person who moved the deal. The app doesn't show who last changed a record. Names come from sign-in (2.9).

Sample records have no adder, so they show no "Added by" line (2.5).

## 2.3 Deleting

| Delete | What happens to linked records |
|---|---|
| Organization | Its contacts and deals stay, with no organization. |
| Contact | Its deals stay, with no main contact. Its own activities are deleted. Activities on its deals stay. |
| Deal | Its activities and stage change entries are deleted. |
| Activity | Nothing else is affected. |

Every delete asks first. The confirmation names the records affected, with counts, says the change can't be undone, and offers Cancel and Delete. For example: "Delete Acme Corp? Its 3 contacts and 4 deals stay, but they lose their organization. This can't be undone."

## 2.4 Screens

**Shared table behavior** (organizations, contacts, deals)
- A search box above the table. It matches the record's name and, for contacts and deals, the names of their linked organization and contact. Matching ignores case. Searching "acme" on deals finds the deals for Acme Corp.
- Click a column heading to sort ascending, and again to sort descending. An arrow shows the direction.
- An Add button above the table opens the add dialog.
- Each row has an edit button and a delete button. Clicking the row, away from those buttons, opens the record's page.
- Empty states: "No contacts yet. Add one to start." If a search matches nothing: "No contacts match "acme"."
- All rows load at once. There is no pagination.

**Add and edit:** a dialog with the fields in 2.1. Errors show under the field. Cancel closes the dialog without saving.

## 2.7 Validation and errors

- Required fields show a message under the field, such as "Enter a name."
- Email must look like an address. Value must be a whole number of dollars, zero or more. Probability must be a whole number from 0 to 100. Dates must be real dates.
- The server checks the same rules and returns the same messages. The browser checks first, for speed.
- A failed save keeps the dialog open and shows the error.
- A failed change outside a dialog, such as ticking Done, shows its message beside the item it changed. A page whose data can't load shows the message in place of its content.
- If the backend isn't running, the page shows: "Accountable isn't running. Start it with npm run dev, then reload this page."
