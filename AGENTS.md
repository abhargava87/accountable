# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/spec.md`: a summary of the whole product as it is built today, with an index to the area files. Read this first.
- `docs/specs/<area>.md`: the detail for one product area, such as `docs/specs/deals.md`. Read only the area files the current change touches, as its `plan.md` or the index in `docs/spec.md` shows.
- `docs/changes/<branch name>/`: the current change, with its `intent.md` (what it's for) and `plan.md` (how it's built). The current change is the branch you're on. Read only that folder, not the other folders in `docs/changes/`. If the folder doesn't exist, the change has no intent or plan yet.
- `docs/TECH_STACK.md`: the stack
- `docs/STANDARDS.md`: the coding standards. Follow them when you write code.
- `docs/STATUS.md`: what's done so far
- `docs/REVIEW.md`: the review policy

When a change alters how the product works, update the area file in `docs/specs/` that covers it in the same change, so the spec keeps describing the whole product. If the change adds or moves a section or a file, update the index in `docs/spec.md` too. Keep the section numbers when you move text, since code comments cite them, such as "spec 2.4". Before you call a change done, list each value, rule and message it adds or changes, such as a colour, a limit or an error message, and check that the area file that covers it states each one.

## Tests

Run `npm run check` before you call a change done. It runs the formatting, lint, complexity, type and secret checks, then `npm test`. `npm test` runs every test (Vitest, pytest and Playwright, which needs the installed Google Chrome). `npm run check` runs all of its checks even when one fails, then exits 1 if any failed. `npm run check:quick` is the same without the end-to-end tests. `npm run format` fixes the formatting.

Fix what the checks find. Don't skip or delete a test, and don't weaken a rule or add a suppression to make a check pass.

Update `docs/STATUS.md` when you finish a piece of work

## Deploy

After the review fixes and before the merge, follow `docs/IMPROVE.md`.
