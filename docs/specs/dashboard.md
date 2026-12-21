# Accountable spec: Dashboard

The summary and the index of the whole spec are in [spec.md](../spec.md). Section numbers are the spec's.

The figures use the deal rules in [deals.md](deals.md), R7 and R8. Follow-ups and recent activity come from [activities.md](activities.md).

## 2.4 Screens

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
- Months are calendar months by close date, in the team time zone (2.6). Dashboard figures refresh after every save.

## 3.6 Screen layout

- **Dashboard:**
  - Row 1: the hero panel (about half the width), then the Won tile, then the Follow-ups tile.
  - Row 2: the revenue line chart (wider) and the deals bar chart, side by side.
  - Row 3: the funnel, the follow-ups list and recent activity, side by side. In recent activity, stage change entries have a Midnight icon square with a Sea Green arrow. Other entry types have a light grey square.
