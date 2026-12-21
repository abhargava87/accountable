# Accountable spec: Deals

The summary and the index of the whole spec are in [spec.md](../spec.md). Section numbers are the spec's.

Deleting a deal follows [records.md](records.md), 2.3. Its stage change entries are in [activities.md](activities.md). The board is in [pipeline.md](pipeline.md), and the dashboard figures are in [dashboard.md](dashboard.md).

## 2.1 Records

**Deal**
- Name: required.
- Organization and main contact: required whenever a deal is saved (decision 1). If either is later deleted, the deal shows it as empty, in muted text with a Marigold dot, and its form won't save until it's set again. Nothing checks that the main contact belongs to the organization.
- Stage: New, Qualified, Proposal, Negotiation, Won or Lost.
- Value: whole US dollars, zero or more. A blank value is saved as $0, for a new deal or an edit.
- Probability of close: whole percent, 0 to 100.
- Close date: the expected date while the deal is open. Once won or lost, the day it happened. A new open deal left without one closes 30 days from today, as the form suggests. An open deal being edited needs one.
- Position: order within its stage. A drop renumbers the column. A new deal goes to the bottom of its column (decision 2).

## 2.2 Stages and the rules that go with them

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

## 2.4 Screens

**Deals**
- Table: name, organization, main contact, stage, value, probability, close date. A late deal shows a "Late" pill beside its close date. Default sort: close date, earliest first.
- Page: a header with name, stage and value. A details panel with links to the organization and main contact, value, probability, close date, who added it, and Edit. The timeline with a Log activity button.
