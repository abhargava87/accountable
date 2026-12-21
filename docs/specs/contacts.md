# Accountable spec: Contacts

The summary and the index of the whole spec are in [spec.md](../spec.md). Section numbers are the spec's.

Deleting a contact follows [records.md](records.md), 2.3. A contact's status also changes when a deal it is the main contact of is won: rule R5 in [deals.md](deals.md).

## 2.1 Records

**Contact**
- Name: required.
- Email: optional. If given, it must look like an address: some text, an @, more text, a dot, and more text, with no spaces.
- Phone and job title: optional.
- Organization: optional.
- Status: lead, qualified or customer. New contacts start as leads.

## 2.4 Screens

**Contacts**
- Above the table, a filter: All, Lead, Qualified, Customer, each with its count. The filter and the search work together.
- Table: name, email, organization, job title, status.
- Page: details, who added it, and Edit, a link to the organization, a table of the deals where this contact is the main contact, and the timeline with a Log activity button.
