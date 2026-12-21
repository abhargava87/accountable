# Review policy

Every change is reviewed against this policy before it merges. The reviewer reports its findings and doesn't change any code.

## Passes

Make a separate pass over every change for each of these:

- **Bugs:** the code does what it's meant to, including when something goes wrong.
- **Security:** no secrets or personal data are exposed, and nobody can do what they shouldn't.
- **Matches spec.md and the change's plan.md:** the change does what those documents say, with nothing missing and nothing extra. The change's plan.md is in `docs/changes/<branch name>/`.
- **Spec coverage:** flag any code that spec.md doesn't describe. The spec covers the whole product, so the change should update it, or the code should go.
- **Tests:** each rule that spec.md or the change's plan.md states has a test that fails if the rule is broken. A rule with no such test is a finding, and the finding names the rule.
- **Standards:** the change follows the coding guidelines in `docs/STANDARDS.md`.

## Important

An Important finding must be fixed before the change merges. A finding is Important if the change breaks behavior that should work, leaks data or breaks a rule in AGENTS.md.

## Nits

A nit is a small point, such as style or naming, that doesn't block the merge. Report at most five per review.
