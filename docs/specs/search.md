# Accountable spec: Search

The summary and the index of the whole spec are in [spec.md](../spec.md). Section numbers are the spec's.

The search box sits in the top bar, on every page. Its layout is in [visual-design.md](visual-design.md), 3.6. The search on each list's table is in [records.md](records.md), 2.4. It works differently, because it also matches the names of linked records.

## 2.10 Search

- A search box in the top bar finds organizations, contacts and deals.
- It matches a record's own name, by any part of it, and ignores case. "acme" finds "Acme Corp" and "ACME Labs". It doesn't match the names of linked records: searching for an organization's name doesn't find its contacts or deals.
- Results appear as the person types. They are grouped under Organizations, Contacts and Deals, and every match is listed. Each result shows the record's name. Clicking one opens its page.
- Nothing shows until something is typed. Clicking away from the results closes them.
- If nothing matches, the results show: "No matches for "acme"."
