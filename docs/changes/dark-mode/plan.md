# Dark mode plan

Written 2026-12-21 from [intent.md](intent.md) and [spec.md](../../spec.md). Section numbers such as "2.4" and "3.5" refer to the spec. Decisions 12 and 13 in the spec are the dark mode decisions.

## 1. Files that change

The app already exists, so this change touches the theme and the shell, not the data or the rules. Colors are tokens in `frontend/src/theme/tokens.css`. Dark mode is set as `data-theme="dark"` on the `<html>` element, and its values go in the same file, so no screen overrides a color. Files marked (new) are created. The rest exist and change.

Nothing changes in `backend/`, `scripts/`, `package.json` or `docs/mockups/`. The toggle uses lucide-react icons that are already a dependency, so there are no new dependencies. The mode lives in the browser (2.6), so the database isn't involved.

Light mode values must stay exactly as they are today. Phase 1 moves every value into a token with no visible change, and the tests check it before any dark value is written.

**Theme and shell**

| File | What it holds |
|---|---|
| `frontend/index.html` | An inline script in the head that sets `data-theme` from the stored choice before the first paint, so a reload in dark mode doesn't flash light |
| `frontend/src/theme/theme.ts` (new) | The storage key. Reads and writes the choice, and falls back to light when nothing is stored, the stored value is unknown, or storage throws. A small store, read with `useSyncExternalStore`, so no provider is needed. Setting the mode sets `data-theme` on `<html>` first and then tells listeners, so charts read the new values |
| `frontend/src/components/ThemeToggle.tsx` (new) | The toggle at the bottom of the rail (2.4, 3.6). A button with a Sun or Moon icon and the label "Dark" in light mode or "Light" in dark mode. The visible label is the accessible name |
| `frontend/src/components/Rail.tsx` | Renders `ThemeToggle` after the nav. Every route renders inside `AppShell`, so the toggle is on every page, including the backend-down page |
| `frontend/src/theme/global.css` | The rail becomes a flex column, and the toggle is pushed to the bottom. The toggle's styles follow `.rail-link`. The literal colors and the token changes listed below |
| `frontend/src/theme/tokens.css` | The light values, unchanged, plus the new tokens below. A `:root[data-theme='dark']` block with the values in 3.5. `color-scheme` set per mode, so date pickers and scrollbars follow it. The header comment changes from "Light mode only in the MVP" |

**Literal colors moved into tokens** (light values copied exactly)

| Where | Today | Token |
|---|---|---|
| `global.css`, `.column.is-over` | `rgba(6, 214, 160, 0.12)` | `--color-drop-column` |
| `global.css`, `.drop-slot` | `rgba(6, 214, 160, 0.25)` | `--color-drop-slot` |
| `global.css`, `.deal-card` and `.deal-card.is-dragging` | shadows in `rgba(7, 59, 76, …)` | `--shadow-card` (exists), and `--shadow-drag` (new) |
| `global.css`, `.strip:empty` | `rgba(255, 255, 255, 0.12)` | `--color-strip-empty` |
| `features/dashboard/shared.tsx`, `CHART` | hex and rgba constants for the charts | `src/theme/chartColors.ts` reads tokens (below) |
| `features/dashboard/charts.tsx`, tooltip cursor | `rgba(7, 59, 76, 0.05)` | `--color-cursor` |
| `features/dashboard/charts.tsx`, gridlines | `rgba(7, 59, 76, 0.08)` | `--color-grid` |

**Chart and stage colors**

| File | What it holds |
|---|---|
| `frontend/src/theme/chartColors.ts` (new) | A hook that reads the chart colors from the tokens on `<html>`, and re-reads them when the mode changes. Replaces the `CHART` constant. The comment in `shared.tsx` that says SVG attributes can't read CSS variables moves here, since the hook is the workaround |
| `frontend/src/features/dashboard/shared.tsx` | `CHART` is removed. `stageInk` returns `var(--stage-<key>-ink)`, as `stageFill` already does for fills |
| `frontend/src/features/dashboard/charts.tsx` | The line, area, dots, bars, gridlines, axis ticks and tooltip cursor take their colors from `chartColors.ts` |

`Funnel.tsx` and `Hero.tsx` don't change. They already call `stageFill` and `stageInk`.

**Ink behind text and fills**

Today `--color-ink` is both the text color and the Midnight brand color. In dark mode text ink turns Sea Mist, so any Midnight surface or Midnight text on a fill would turn too, and Sea Mist text on Sea Green would be unreadable. Phase 1 adds `--color-midnight`, which never changes, and points these uses at it in `global.css`:

- `.mark` background (the A mark)
- `.btn` and `.btn-secondary` text, on Sea Green and Marigold
- `.rail-link.active` text
- `.pill-due` and `.pill-customer` text
- `.tile-won` and its `.muted` text
- `.drop-slot` text
- `.checkbox[data-state='checked']` text
- `.hero` and `.summary-bar` backgrounds
- `.timeline-icon.is-stage` and `.act-icon.is-stage` backgrounds

Text on each stage fill moves to a stage ink token, so one place sets it: `--stage-new-ink`, `--stage-qualified-ink`, `--stage-proposal-ink`, `--stage-negotiation-ink`, `--stage-won-ink` and `--stage-lost-ink`. The `.stage-pill` and `.column-head` rules use them. `--stage-lost-ink` can stay `var(--color-ink)`, since Lost text follows the text color in both modes.

**Other new tokens**

| Token | Light value | Dark value | Used by |
|---|---|---|---|
| `--color-on-alert` | white | black (#000000), option A | `.pill-late`, `.pill-overdue`, `.btn-danger` |
| `--color-on-cerulean` | white | black (#000000), option A | `.pill-qualified`, `--stage-negotiation-ink` |
| `--color-activity` | the tint, 6% Midnight | Sea Mist at 12% | `.act-icon` (Recent activity squares, 3.5) |
| `--color-timeline-icon` | the page color, as today | Sea Mist at 12% | `.timeline-icon` on record pages. The spec only lists Recent activity; this follows it so the two match. Check by eye |
| `--color-overlay` | as today | black at 60% | Dialog backdrop. The spec doesn't give a dark value |

**Docs**

| File | What it holds |
|---|---|
| `docs/changes/dark-mode/*.png` (new) | Four screenshots: `dashboard-light.png`, `dashboard-dark.png`, `pipeline-light.png`, `pipeline-dark.png` (intent criterion 3) |
| `docs/STATUS.md` | What was checked, and what was fixed |
| `docs/spec.md` | Already describes dark mode (2.4, 3.5, 3.6, decisions 12 and 13). It changes in Phase 3, because option A changes 3.5's line about keeping the Cerulean and Raspberry text colors |

**Tests**

| File | What it holds |
|---|---|
| `frontend/src/theme/theme.test.ts` (new) | Vitest |
| `frontend/src/theme/tokens.test.ts` (new) | Vitest |
| `frontend/src/theme/colorLiterals.test.ts` (new) | Vitest |
| `frontend/src/components/ThemeToggle.test.tsx` (new) | Vitest |
| `frontend/src/components/Rail.test.tsx` (new) | Vitest |
| `frontend/src/features/dashboard/charts.test.tsx` (changes) | Vitest, now with a mode switch |
| `frontend/src/features/dashboard/shared.test.tsx` (changes) | Vitest, `stageInk` returns tokens |
| `e2e/appearance.spec.ts` (new) | Playwright |

## 2. Order of work

Each phase ends with its checks passing and `docs/STATUS.md` updated when the phase finishes. A phase starts only when the one before it is done.

### Phase 0: Baseline

1. Run `npm run check` on the branch as it is. Write any failure in `docs/STATUS.md` before changing code, so later failures are ours.
2. Run `npm run seed`, so the sample data is fresh. Sample dates are relative to today, so take both sets of screenshots on the same day. Save light-mode screenshots of the five sections and one record page at 1280px, outside the repo.

Done when the baseline screenshots are saved and the starting check result is written down.

### Phase 1: Tokens, light mode unchanged

1. Add `--color-midnight`, the stage ink tokens, `--color-on-alert`, `--color-on-cerulean`, `--color-activity`, `--color-timeline-icon`, `--color-drop-column`, `--color-drop-slot`, `--color-strip-empty`, `--color-grid`, `--color-cursor`, `--color-overlay` and `--shadow-drag`. Each gets its light value as it is today.
2. Point the Midnight fills and the stage text at the new tokens, as listed in section 1.
3. Replace every literal color in `global.css` with a token. Add `chartColors.ts`, and have `charts.tsx` and `shared.tsx` use it. No dark values yet.
4. Add `tokens.test.ts` (light values) and `colorLiterals.test.ts`.

Done when `npm run check:quick` passes, and the light screenshots match the Phase 0 baseline.

### Phase 2: The toggle and the choice

1. `theme.ts`, the inline script in `index.html`, `ThemeToggle.tsx`, and `Rail.tsx` with the rail as a flex column.
2. `theme.test.ts`, `ThemeToggle.test.tsx` and `Rail.test.tsx`.
3. `appearance.spec.ts`, first part: the toggle on every page, its label, and the choice after a reload.

Done when those pass. There are no dark values yet, so the page looks the same in both modes. Only the attribute changes.

### Phase 3: Dark values

1. Text on Cerulean and Raspberry is black in dark mode (option A, section 3). The decision is made, so this phase starts as soon as Phase 2 is done.
2. Add `:root[data-theme='dark']` to `tokens.css`. It sets every token from the 3.5 table, the dark stage inks, `--color-on-alert` and `--color-on-cerulean` set to black, `--color-activity`, `--color-timeline-icon`, `--color-overlay`, a darker `--shadow-drag`, and `color-scheme: dark`. The light `:root` sets `color-scheme: light`.
3. Extend `tokens.test.ts` with the contrast pairs for dark mode. Extend `charts.test.tsx` with a mode switch.
4. Extend `appearance.spec.ts` with the dark checks: every section, the dialogs, the charts and the focus ring.
5. Update 3.5 in `spec.md` in the same change. The Cerulean and Raspberry fills keep their colors in dark mode, and the text on them is black there. Light mode is unchanged.

Done when `tokens.test.ts`, `charts.test.tsx` and `appearance.spec.ts` pass.

### Phase 4: Check and finish

1. Compare the light screenshots with the Phase 0 baseline, pixel by pixel. Only the toggle may differ.
2. Take the dark screenshots of the dashboard and the pipeline, save the four PNGs in `docs/changes/dark-mode/`, and check every page in dark by eye, using the list in section 4.
3. Update `docs/STATUS.md` with what was checked and what was fixed.
4. Run `npm run check`, and fix what it finds without weakening a test or a rule.

Done when intent criteria 1 to 3 pass.

## 3. Risks

**Decided: option A.** Spec 3.5 keeps the Cerulean and Raspberry fills and their text colors in dark mode. Spec 2.4 and 3.5 require dark mode text to meet WCAG AA. Those rules conflict for the text on those two fills. The text is 12 to 16px, so the 4.5:1 body text rule applies. The table shows the ratios behind the choice, which were decided on 2026-12-21.

| Text on fill | Ratio | Used by |
|---|---|---|
| White on Cerulean | 3.96:1 | Qualified pill, Negotiation pill, column head and funnel block |
| Midnight on Cerulean | 3.05:1 | Not a fix |
| White on Raspberry | 3.62:1 | Late and Overdue pills, Delete button |
| Midnight on Raspberry | 3.33:1 | Not a fix |
| Black on Cerulean | 5.30:1 | Option A |
| Black on Raspberry | 5.80:1 | Option A |

The white pairs are the same in light mode today, so they already fall short there. Light mode must stay as it is (intent), so this plan doesn't change light mode.

- **Option A (chosen):** In dark mode only, text on Cerulean and Raspberry is black. The fills stay the same, and light mode is unchanged. Spec 3.5's "keep their fills and text colors" changes for those two colors in dark mode, so `spec.md` is updated in Phase 3.
- **Option B (not chosen):** Keep the spec's white text. The contrast test would fail for those pairs. AGENTS.md doesn't allow weakening a test, so the spec's contrast rule would have to change instead.

| Risk | What could go wrong | How the plan handles it |
|---|---|---|
| Ink used as text and as fill | Dark mode turns the Midnight fills (Add buttons, the A mark, the hero) into Sea Mist, leaving Sea Mist text on Sea Green | Midnight token for fills, changed in Phase 1 while light mode is the only mode, so light can't change. The contrast test covers the text on each fill |
| Pairs below AA | White text on Cerulean and Raspberry fails 4.5:1 in dark mode | Option A: black text on those two fills in dark mode only, set in Phase 3. The contrast test checks it |
| Literal colors come back | A new hex or `rgba()` outside the tokens is missed in dark mode | `colorLiterals.test.ts` scans `frontend/src` |
| Charts keep light colors | Recharts takes colors as SVG props, which can't read CSS variables | `chartColors.ts` reads the tokens at render. The store notifies after the attribute is set. `charts.test.tsx` checks both modes |
| Light mode changes by accident | Moving a value into a token shifts it a step | Light values are copied exactly. `tokens.test.ts` compares them, and Phase 1 compares the screenshots pixel by pixel |
| Flash of light on reload | The page paints light and then turns dark | The inline script in `index.html` sets the attribute before the first paint |
| Storage fails | Some browser settings block `localStorage`, and reading it throws | Try and catch, so the page uses light. The toggle still works for the session |
| Native controls stay light | Date pickers, scrollbars and native form controls ignore the mode | `color-scheme` set per mode in `tokens.css`. Checked in the dark screenshots |
| Opacity lowers contrast | The column head count at 0.8 opacity and the expected note at 0.85 fade the text, possibly below 4.5:1 in dark mode | Check both in dark mode. If one fails, use the full color, not a lighter opacity |
| Midnight on black | The A mark and the stage-change square are Midnight. The spec doesn't say they change, so they stay Midnight, and on black they are hard to see | Keep them Midnight, and check by eye. If they can't be seen, that's a question for the spec, not for the code |
| Lifted card on black | The drag lift shadow barely shows on black | Check it during a drag. The tilt still shows the lift |
| Overlay and shadow values | The spec doesn't give dark values for the dialog backdrop or the shadows | Chosen in Phase 3 (section 1), and checked by eye |
| The contrast test covers only what's listed | A pair left out of the list could fail | The list covers each text color, each fill and the stage inks in 3.5. The screenshots by eye cover the rest |
| Screenshot drift | Sample data is relative to today, so a later run shows different numbers | Both light sets are taken on the same day, after `npm run seed` |

## 4. Proof

`npm test` runs all the tests below, and fails if any of them fails. The existing Vitest and Playwright tests still pass unchanged, since light mode is the default they run in.

### Frontend unit tests (Vitest, `frontend/src/`)

| File | Checks |
|---|---|
| `theme/theme.test.ts` | Light when nothing is stored, when the stored value is unknown, and when storage throws. Setting dark writes the choice and sets `data-theme="dark"` on `<html>` before listeners run. Setting light sets `data-theme="light"`. A new store reads back the stored choice. |
| `theme/tokens.test.ts` | Light values equal the values copied from today's `tokens.css`. Every token defined for light is also defined for dark, so none is missing. Contrast, in dark mode only, since light stays as it is (its known failures are logged in `docs/STATUS.md`): each text color on its background and each text color on its fill, including the stage inks and the alert and Cerulean text (black in dark mode, option A). Each pair is resolved through `var()`, and alpha is composited over the surface it sits on. Body text at least 4.5:1. Large text and the focus ring (Cerulean over the surrounding surface) at least 3:1. |
| `theme/colorLiterals.test.ts` | No hex, `rgb(`, `rgba(` or `hsl(` in `frontend/src`, outside `theme/tokens.css` and test files. |
| `components/ThemeToggle.test.tsx` | The label is "Dark" in light mode and "Light" in dark mode. Clicking it switches the mode and the label. |
| `components/Rail.test.tsx` | The toggle is the last element in the rail, after the five links. |
| `features/dashboard/charts.test.tsx` | Line, area, bar, gridline, axis and tooltip cursor colors come from the tokens. They change when the mode changes. |
| `features/dashboard/shared.test.tsx` | `stageInk` returns the stage's ink token for each stage, not a hex value. |

### End-to-end tests (Playwright Test with Chrome, `e2e/`)

Every spec uses the console guard, so a console error in either mode fails the test.

| Spec | Checks |
|---|---|
| `appearance.spec.ts` | **Light by default:** the page background is #F0F4F5, and the toggle reads "Dark". **The toggle on every page:** it sits at the bottom of the rail on the dashboard, organizations, contacts, deals, pipeline and one record page. **Dark:** the page background is #04232E, panels and the rail are black, body text is Sea Mist, and the toggle reads "Light". **Remembered:** after a reload, the mode is still dark and the toggle still reads "Light". **Dialogs:** the add dialog is black in dark mode. **Charts:** the revenue line stays Sea Green, and the gridlines are Sea Mist at 8%. **Pipeline:** the summary panel stays Midnight, and the Won column head is Sea Mist with Midnight text. **Focus:** a keyboard-focused control shows a Cerulean ring in dark mode. |

### By hand, before the change is called done

- Compare the light screenshots with the Phase 0 baseline, pixel by pixel. Only the toggle may differ. Wait for chart animations to finish first.
- Check each page in dark mode by eye: the A mark and the stage-change square on black, the drag lift, the native date picker, the Lost and Won pills, the Cerulean and Raspberry pills with their black text, the drop slot, the dialog backdrop, the funnel, and the chart tooltip.
- Record the date, what was checked and anything fixed in `docs/STATUS.md`.
