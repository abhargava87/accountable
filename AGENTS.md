# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/spec.md`: the whole product as it is built today. Read this first.
- `docs/changes/<branch name>/`: the current change, with its `intent.md` (what it's for) and `plan.md` (how it's built). The current change is the branch you're on. Read only that folder, not the other folders in `docs/changes/`. If the folder doesn't exist, the change has no intent or plan yet.
- `docs/TECH_STACK.md`: the stack
- `docs/STANDARDS.md`: the coding standards. Follow them when you write code.
- `docs/STATUS.md`: what's done so far
- `docs/REVIEW.md`: the review policy

When a change alters how the product works, update `docs/spec.md` in the same change, so it keeps describing the whole product. Before you call a change done, list each value, rule and message it adds or changes, such as a colour, a limit or an error message, and check that spec.md states each one.

## Tests

Run `npm run check` before you call a change done. It runs the formatting, lint, complexity, type and secret checks, then `npm test`. `npm test` runs every test (Vitest, pytest and Playwright, which needs the installed Google Chrome). `npm run check` runs all of its checks even when one fails, then exits 1 if any failed. `npm run check:quick` is the same without the end-to-end tests. `npm run format` fixes the formatting.

Fix what the checks find. Don't skip or delete a test, and don't weaken a rule or add a suppression to make a check pass.

Update `docs/STATUS.md` when you finish a piece of work

## Deploy

After the review fixes and before the merge, follow `docs/IMPROVE.md`.
