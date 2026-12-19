# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/intent.md`: what we're building
- `docs/TECH_STACK.md`: the stack
- `docs/STATUS.md`: what's done so far

## Tests

Run `npm test` before you call a change done. It runs every unit test (Vitest and pytest), every API test (pytest) and every end-to-end test (Playwright, which needs the installed Google Chrome). It runs all of them even when one fails, then exits 1 if any failed. Fix the failure; don't skip or delete a test to make it pass.

Update `docs/STATUS.md` when you finish a piece of work
