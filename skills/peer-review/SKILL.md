---
name: peer-review
description: Reviews the changes of the current branch cold, through a security lens and a quality-and-architecture lens, and consolidates the findings. Use before opening a pull request, or when the user asks for a review.
license: MIT
---

# Peer review

A reviewer who saw the author's reasoning tends to repeat it. Each lens therefore runs with a fresh context and sees only the diff, the specifications and the decisions.

## Setup

1. Base: the branch given by the user, otherwise `main`. Check with `git diff --stat <base>...HEAD` that there is something to review.
2. Run each lens in a separate reviewer with a fresh context, giving it only the base and the name of the related OpenSpec change. In Claude Code, use the `security-reviewer` and `quality-reviewer` subagents. If your tool cannot start a fresh context, say so and review each lens yourself without relying on the reasoning that produced the change.
3. Reviewers are read-only: they never edit files, and only run read-only Git commands (`git diff`, `git log`, `git show`, `git status`).

## Security lens

- Injection: queries or commands built by concatenation, paths controlled by the user.
- Secrets, tokens or credentials in code, configuration, tests or logs.
- Authentication and authorisation: missing checks, client-side-only checks, privilege escalation.
- Sensitive data in responses, errors or logs.
- Unvalidated input at the boundaries: API, forms, files, environment variables.
- New dependencies, transitive ones included: license (OSI-approved for code, no BSL or SSPL; CC0 or CC-BY-4.0 also allowed for data-only packages), maintenance, real need.
- CI and workflows: broad permissions, unpinned actions, untrusted input interpolated into scripts.
- Web frontends, if any: XSS and sensitive data stored in the browser.

## Quality and architecture lens

- Every scenario of the change is covered by a test, and the code does nothing the specification does not ask for.
- Tests would fail if the behaviour broke; integration tests use real dependencies.
- Surviving or excluded mutants: each exclusion gives its reason, and no requirement or code was changed only to kill a mutant.
- The tests the user approved are unchanged since their `test:` commit (`git diff <that commit> HEAD -- <test files>`), except changes the user approved in a later `test:` commit.
- Data migrations stay compatible with the previous version of the code (expand/contract).
- The change respects the ADRs and adds no needless coupling.
- The code follows the "Code" section of `CONTRIBUTING.md`, and the product's own conventions written after the Fonderie block.
- Documentation and specifications are updated when the change makes them wrong.
- The change does one thing; flag it if it should be split.

## Output

1. One table, most severe first: severity (blocking, major, minor), lens, location (`file:line`), problem, suggested fix.
2. Fix nothing automatically. For each finding, propose "fix" or "answer" and wait for the user's decision.
3. End with the number of findings per lens and per severity.
4. If a lens finds nothing, say so and list what it checked. Do not invent findings.
