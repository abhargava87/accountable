# Accountable spec: Visual design

The summary and the index of the whole spec are in [spec.md](../spec.md). Section numbers are the spec's.

Dark mode is in [appearance.md](appearance.md).

## 3.5 Visual design

This follows the brand guidelines and takes priority over any general design advice. The chosen direction is mockup C (decision 11): large figures, a Midnight hero panel, and stage colors as solid blocks.

**Type**
- Instrument Sans for headings and body text. Page titles 34px bold, section titles 18px semibold, body text 15px, table text 14px, labels 13px.
- Instrument Serif in one place only: the tagline "Your sales, in one place." above the dashboard's title. Other pages put a plain one-line hint in Instrument Sans above their title, such as "Drag a card to change its stage." on the pipeline.
- JetBrains Mono for numbers: money, percentages, counts, and dates in tables and on cards. Figures are tabular, so columns line up. Headline figures are large: 52px for open pipeline, 34 to 40px for the other headline figures, 30px in the pipeline summary.

**Color**
- Page background #F0F4F5. Panels are white, with a 20px radius, no outline and a faint shadow to lift them off the page. Tiles and cards are 14px radius. Buttons are 12px.
- Text is Midnight #073B4C. Muted text is Midnight at 70%.
- Midnight panels: the dashboard hero and the pipeline summary are Midnight fills, with white figures and Sea Mist #CDD8DB labels. Expected revenue on those panels is Sea Green. These are the only dark surfaces in light mode. Dark mode is set out below.
- Sea Green #06D6A0: primary buttons (Midnight text), the active sidebar item, the Won tile on the dashboard (Midnight text), the "Customer" pill, the revenue line and its flat area fill, and the drop slot on the pipeline.
- Marigold #FFC145: secondary highlights, such as follow-ups due within 7 days, the Edit button on record pages, and the dot for a missing link.
- Coral #F78C6B: the Proposal stage.
- Cerulean #118AB2: information. The deal count bars, the "Qualified" pill, and the focus ring.
- Raspberry #EF476F, white text: alerts only. Late deals, overdue follow-ups, and the Delete button in a confirmation.
- Sea Green and Marigold carry no small text on light backgrounds. They are fills under Midnight text. On Midnight panels, Sea Green is used only for large figures.

**Stage colors**

| Stage | Fill | Text |
|---|---|---|
| New | Sea Green | Midnight |
| Qualified | Marigold | Midnight |
| Proposal | Coral | Midnight |
| Negotiation | Cerulean | White |
| Won | Midnight | White |
| Lost | Midnight at 15% | Midnight |

The same colors are used for stage pills, pipeline column headers, the hero panel's stage strip and the funnel columns.

**Other pills**
- Contact status: Lead in Midnight at 12% with Midnight text. Qualified in Cerulean with white text. Customer in Sea Green with Midnight text.
- Late: Raspberry with white text. Overdue: Raspberry with white text. Due within 7 days: Marigold with Midnight text.

**Charts**
- Line (revenue won): Sea Green, 3px, with a point per month, over a flat Sea Green area fill at 14%.
- Bars (deals won): Cerulean, rounded at the top, with the count above each bar.
- Funnel: stepped columns in the stage colors, from New to Won, rounded at the top. The deal count sits inside each column. The value goes above, and the stage name and share go below.
- Stage strip (hero panel): one bar split into the four open stages, sized by value, with small gaps between them.
- Gridlines Midnight at 8%. Axis labels in JetBrains Mono, 12px. Tooltips are white panels.
- The dashboard gets its impact from large figures, clear charts and the stage colors.

**Buttons and inputs**
- Primary (Sea Green, Midnight text): Add, Save, Log activity, Sign in.
- Secondary (Marigold, Midnight text): Edit on record pages.
- Cancel is a text button. Delete in a confirmation is Raspberry with white text. Row delete icons are Midnight and turn Raspberry on hover.
- Inputs are filled #F0F4F5 with a 10px radius and no border. Keyboard focus shows a 3px Cerulean ring. This is the one outline in the app, and it appears only on keyboard focus.

**Surfaces**
- No borders on panels. No accent on one edge of a panel. No line at the top of the page. No gradients.
- Table rows are separated by spacing and a light hover tint, not by lines.

**Money, dates and numbers**
- Money: "$12,500". The dollar sign is the currency, so every amount shows it. Percentages: "75%". Counts: "12".
- Dates: "Dec 16, 2026". Date and time: "Dec 16, 2026, 2:30 PM". Months on charts: "Dec".

**Tone**
- Plain business English. Short labels, sentence case, no exclamation marks.
- Examples: "Add deal", "Log activity", "Sign in", "Sign out", "No deals yet. Add one to start.", "No matches for "acme".", "Added by Jane Smith", "Moved from Proposal to Negotiation", "Delete Jane Smith? Her 2 deals stay, but they lose their main contact. Her 5 activities are deleted too. This can't be undone."

## 3.6 Screen layout

- **Sidebar:** a narrow rail, about 80px wide, white in light mode and black in dark mode. At the top is the "A" mark, a Midnight square with a Sea Green letter. Below it are five items, each an icon with a short label underneath: Dashboard, Organizations, Contacts, Deals, Pipeline. The active item is a Sea Green block. The rail doesn't expand or collapse, and it has no controls. The theme and sign-out are in the user menu (2.9).
- **Top bar:** across the top of every signed-in page, to the right of the rail and above the page header. The search box (2.10) is on the left and the user menu is on the right. The bar sits on the page background, with no panel and no line under it. The search box is an input, as under Buttons and inputs. Its results open in a white panel under it, black in dark mode, with a shadow.
- **User menu:** a round Sea Green button with the person's initials in Midnight. Clicking it opens a white panel, black in dark mode, with a 14px radius and a shadow. The panel holds the person's name, the theme choice (Light, Dark and System, with the current one marked by a Sea Green block), and a Sign out text button.
- **Sign-in screen:** shown in place of every page when signed out. There is no sidebar and no top bar. A white panel, black in dark mode, with a 20px radius, sits centered on the page background. It holds the "A" mark, the heading "Sign in to Accountable", the Email and Password inputs, and a Sea Green Sign in button.
- **Page header:** the tagline or hint line above the page title, as described under Type. The primary action is on the right. On the dashboard, today's date sits beside the action.
- **Record pages:** two columns on desktop. Details and related records on the left, about 40% wide. The timeline on the right, about 60%. They use the same panels, radii and type as the dashboard.

## 3.7 Build notes

- The brand guidelines, in the `brand` skill, are the source for color, type and tone. The dataviz guidance applies to charts.
- Match the screens to `docs/mockups/c-dashboard.png` and `docs/mockups/c-pipeline.png`. Copy the layout and styling from the mockup HTML, but not its code: the mockups use hand-drawn SVG charts and Google Fonts links, and the app uses Recharts and bundled fonts (3.4).
