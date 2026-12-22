# Accountable spec: Appearance

The summary and the index of the whole spec are in [spec.md](../spec.md). Section numbers are the spec's.

The colors for light mode are in [visual-design.md](visual-design.md). The choice is kept in the browser, not the database (2.6, in [setup-and-data.md](setup-and-data.md)).

## 2.4 Screens

**Appearance** (every page)
- The theme is chosen in the user menu (2.9): Light, Dark or System. The menu marks the current choice.
- System follows the device's own light or dark setting. When the device's setting changes, the page changes at once.
- Light mode is the default. The app remembers the choice in this browser, so it's still set after a reload or an app restart.
- Dark mode changes colors only. When System follows a dark device, it does the same. Charts, dialogs, tooltips, the user menu, the search results and messages follow the mode too, using the colors in 3.5.

## 3.5 Visual design

**Dark mode**

Dark mode changes colors only. The layout, type and spacing are the same as in light mode. Each color is a token, and dark mode sets new values for the same tokens, so no screen overrides a color.

- Page background #04232E, a deep Midnight that keeps the feel of the app.
- Panels, dialogs, cards, the sidebar rail, the user menu, the search results and tooltips are black, with no outline.
- The Midnight panels (the hero and the pipeline summary) stay Midnight, with the same figures and labels as in light mode.
- Sea Green, Marigold, Coral, Cerulean and Raspberry keep their fills. The text on Cerulean and Raspberry is black in dark mode, not white (decision 13). Light mode keeps white there.
- Contrast: text meets WCAG AA. Body text needs 4.5:1, and large text and the focus ring need 3:1.

These parts change in dark mode. The light-mode values are shown for comparison.

| Part | Light mode | Dark mode |
|---|---|---|
| Text | Midnight | Sea Mist #CDD8DB |
| Muted text | Midnight at 70% | Sea Mist at 70% |
| Input fill | #F0F4F5 | #04232E, with Sea Mist text |
| Gridlines | Midnight at 8% | Sea Mist at 8% |
| Won stage | Midnight fill, white text | Sea Mist fill, Midnight text |
| Lost stage | Midnight at 15% fill, Midnight text | Sea Mist at 15% fill, Sea Mist text |
| Text on Cerulean and Raspberry (Negotiation, Qualified, Late, Overdue, Delete) | White | Black |
| Column head count and note | Midnight at 80% and 85% | Midnight at full strength, for contrast |
| Drop slot text | Midnight | Sea Mist |
| Lead pill | Midnight at 12%, Midnight text | Sea Mist at 12%, Sea Mist text |
| Pipeline column | Midnight at 6% | Sea Mist at 6% |
| Row delete icon | Midnight, Raspberry on hover | Sea Mist, Raspberry on hover |
| Recent activity, other entries | Light grey square | Sea Mist at 12% square |
| Record timeline icon | Page colour, #F0F4F5 | Sea Mist at 12% square. A stage change keeps its Midnight square |
| Placeholder text in search boxes | #757575, the browser's default | Sea Mist at 70% |
| Drop slot fill | Sea Green at 25% | Sea Green at 30% |
| Shadows | Midnight at 4% to 22% | Black at 35% to 60% |
| Dialog backdrop | Midnight at 35% | Black at 60% |
