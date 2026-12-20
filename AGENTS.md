# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/spec.md`: the whole product as it is built today. Read this first.
- `docs/changes/<branch name>/`: the current change, with its `intent.md` (what it's for) and `plan.md` (how it's built). The current change is the branch you're on. Read only that folder, not the other folders in `docs/changes/`. If the folder doesn't exist, the change has no intent or plan yet.
- `docs/TECH_STACK.md`: the stack
- `docs/STANDARDS.md`: the coding standards. Follow them when you write code.
- `docs/STATUS.md`: what's done so far
- `docs/REVIEW.md`: the review policy

When a change alters how the product works, update `docs/spec.md` in the same change, so it keeps describing the whole product.

## Tests

Run `npm test` before you call a change done. It runs every unit test (Vitest and pytest), every API test (pytest) and every end-to-end test (Playwright, which needs the installed Google Chrome). It runs all of them even when one fails, then exits 1 if any failed. Fix the failure; don't skip or delete a test to make it pass.

Update `docs/STATUS.md` when you finish a piece of work
