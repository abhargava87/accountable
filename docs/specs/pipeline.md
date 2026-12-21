# Accountable spec: Pipeline

The summary and the index of the whole spec are in [spec.md](../spec.md). Section numbers are the spec's.

The deal rules the board uses are in [deals.md](deals.md).

## 2.4 Screens

**Pipeline**
- A summary panel at the top: number of open deals, their total value and their expected revenue.
- Six columns, one per stage, in stage order. Each column header shows the stage name, the number of deals and their total value. Open stages also show expected revenue. Won and Lost show the count and value only.
- A card shows the deal name, organization, value, probability and date, with a Late pill when the deal is late. The date reads "Closes Jan 8, 2027" for an open deal, and "Won Dec 2, 2026" or "Lost Nov 4, 2026" for a closed one. Clicking a card opens the deal's page.
- Drag a card to any column and to any place in it, including the top, the bottom or an empty column. While a card is dragged, it tilts slightly and lifts with a shadow, and a Sea Green "Drop here" slot shows where it will land. The card moves at once, and so do the totals. The change is then saved. If saving fails, the card goes back to where it was and a message says so.
- Keyboard: Space picks a card up, arrow keys move it, Space drops it and Escape cancels.
- An Add deal button at the bottom of each column opens the add dialog with that column's stage already chosen. The new deal goes to the bottom of that column.

## 3.1 Structure

- On a drag, the browser moves the card and recalculates totals at once, using the probabilities from `/api/stages`. The server then applies the rules and returns the saved deal. If the two disagree, the browser takes the server's version.

## 3.4 Frontend

- Pipeline drag: an optimistic update. The move is shown at once from a list of moves still being saved, on top of the deals from the server. When a save settles, its move leaves that list, so the server's answer takes over. A failed save takes back only its own move.

## 3.6 Screen layout

- **Pipeline:** the Midnight summary panel, then the six columns. Each column is a rounded container tinted with Midnight at 6%, or Sea Mist at 6% in dark mode. At the top of each column is a header block filled with its stage color, showing the stage name, the count, the total value, and "Expected $x" for open stages or "Closed and won" or "Closed and lost" for the others. Under the header are white cards, then a white Add deal button. In dark mode, the cards and the button are black. On a card, the value is 16px mono and the probability sits in a small grey chip. The board scrolls sideways when it is wider than the screen (decision 7).
