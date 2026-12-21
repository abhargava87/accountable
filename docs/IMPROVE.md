# Improve the harness

Run this at Deploy, after the review fixes and before the merge.

1. Look at what went wrong on this change. Read its entries in `docs/STATUS.md`, which hold the review findings, what the checks caught and what was fixed, and the "Deploy: review fixes" commit. Include any correction the person made that isn't written there, and ask them for it if you can't find it.
2. For a mistake that has happened twice, in this change or in an earlier change's entries in `docs/STATUS.md`, add the correction to AGENTS.md or docs/REVIEW.md, or suggest a change to docs/STANDARDS.md for the person to make. Count mistakes by their cause: two findings with the same cause are one kind. If a tool can catch it, add it to the checks instead.
3. Remove anything out of date. That is a file, path or npm script named in AGENTS.md, docs/REVIEW.md, docs/STANDARDS.md or this file that no longer exists (check with `ls` and `package.json`), and a line in `docs/STATUS.md` that says a step hasn't run when it has.
4. Record what this round changed, and why, under "Improve step" in `docs/STATUS.md`, with the date. Then improve this file, so that the next round makes a better change. Keep this as the last step.
