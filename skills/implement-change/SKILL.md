---
name: implement-change
description: Implements an approved OpenSpec change. Writes the tests that encode its scenarios, stops for human approval of those tests, then implements until they pass and opens a pull request. Use when the user asks to implement, build or apply a change.
license: MIT
---

# Implement a change

The human approves the tests, then the code has to satisfy them. This skill keeps those two steps apart.

## Preconditions

- The OpenSpec change exists and the `review-spec` skill found it ready. If not, stop and say what is missing.
- You have read the change, the specifications it touches, `AGENTS.md` and `CONTRIBUTING.md`.

## 1. Write the tests, then stop

1. Create a short-lived branch named after the change.
2. Write at least one test per scenario, named after the scenario. Test through public interfaces, and use real dependencies for integration tests (for example Testcontainers), not mocks.
3. Run the tests. Each one must fail, and fail for the right reason (missing behaviour, not a typo or a setup error).
4. **Stop.** Show the user a table: scenario, test, and the failure message proving it fails for the right reason. Ask for approval. Write no production code before the user approves.
5. Once approved, commit the tests on their own, before any production code (for example `test(turns): approved tests for add-turn-assignment`; an empty stub that only declares the interface may go with them). This commit is the record of what the user approved: reviewers compare the final tests with it.

## 2. Implement

1. Implement the smallest change that makes one test pass, run the tests, then move to the next. Keep the steps small, and follow the "Code" section of `CONTRIBUTING.md` and the product's own conventions.
2. Never change an approved test to make it pass. If a test looks wrong, or the specification turns out to be incomplete, stop and ask: the fix may belong in the specification. Changing or removing an approved test, or testing a new scenario, needs the user's approval and goes in its own `test:` commit, like the first ones. Adding tests or cases to a scenario already approved needs no new approval: they go in the commit that needs them.
3. Name and justify every new dependency, and check the licenses of the transitive ones too: OSI-approved for code (no BSL or SSPL), CC0 or CC-BY-4.0 also allowed for data-only packages.
4. Run `just ci` until it is green: every quality gate passes, and the mutation score of the changed code reaches the product's minimum. Below the minimum, add tests of behaviour the specification already requires; exclude a mutant, with its reason, only when it changes nothing anyone relies on. Once the minimum is reached, leave the surviving mutants alone: no triage, no new exclusion, no list in the pull request. Never skip a gate or lower the minimum to make the run pass: that is the maintainer's decision.
5. Update the documentation that the change makes wrong, set the ADRs this change proposed to `accepted`, and tick the tasks in the OpenSpec change once their verification has passed.

## 3. Hand over

1. Run the `peer-review` skill and fix or answer every finding.
2. Archive the OpenSpec change on the branch (OpenSpec's `openspec-archive-change` skill, or the `openspec` CLI), so the main specification is updated by the same merge.
3. Commit with Conventional Commits, push, and open one pull request for the whole change (specification, ADRs, tests and code). Fill every section of the pull request template (`.github/pull_request_template.md`), and tick only the checklist items that are true. Open an issue for each follow-up.
4. **Never merge on your own initiative.** A human decides the merge; merge only on their explicit go for this pull request, once its checks pass.
