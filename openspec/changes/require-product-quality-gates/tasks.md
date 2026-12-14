# Tasks

## 1. Gate runner

- [ ] 1.1 Write the tests of `skills/adopt-fonderie/scripts/gates.mjs` from the `quality-gates` scenarios (gate order, every gate running after a failure, failed install, missing recipes, skipped gates, invalid settings, stale reports, JUnit evidence across the Vitest, Jest, pytest, Surefire and cargo-nextest dialects, mutation evidence and score, default minimum, changed files, full run, summary and `GITHUB_STEP_SUMMARY`), stop for the maintainer's approval, and verify they fail
- [ ] 1.2 Implement the runner until those tests pass and `just ci` stays green, with Stryker at or above Fonderie's minimum on the new script

## 2. Installation

- [ ] 2.1 Write the tests of the `adoption` scenarios in `tests/sync.test.mjs` (block defining `ci`, runner installed at `.fonderie/gates.mjs`, own `ci` recipe stopping the update with no file changed, no `skippedGates` written, Fonderie's own block holding `ci` without `update-fonderie`), stop for approval, and verify they fail
- [ ] 2.2 Update `sync.mjs`, the justfile block and the starter justfile (gate recipes described, no `ci`) until those tests pass; remove the "no `ci` recipe" contract warning and its test
- [ ] 2.3 Update the installed CI: `FONDERIE_FULL_RUN` and no cache restore on a push to the default branch (separate restore and save steps), and verify with `just canary` and on the pull request's CI

## 3. Fonderie follows the contract

- [ ] 3.1 Split Fonderie's `ci` recipe into `install`, `format-check`, `lint`, `test` (JUnit report), `mutation` (JSON report, changed scripts only, a report with no mutants when none changed) and `checks`; set `mutationMinimum` to 90; verify `just ci` passes locally and its summary lists every gate
- [ ] 3.2 Give the canary's example product minimal gate recipes and verify `just canary` and the Canary job pass

## 4. Documentation and skills

- [x] 4.1 Rewrite ADR-0001 for the new product contract (status accepted) and update the ADR index
- [ ] 4.2 Update the CONTRIBUTING block (gates, evidence, skipping, changed files), `docs/reference/product-contract.md`, the how-to, and the `discover-product` and `implement-change` skills; verify with `just ci` (markdownlint) and by reading them against the specs
- [x] 4.3 Update `docs/product/vision.md` (outcome 2: red CI until the gates are set up; "Later": dependency licences, vulnerability scanning, a test for every scenario), add the new glossary terms, and remove the roadmap mention from `docs/adr/README.md`

## 5. Integration

- [ ] 5.1 Run `just ci` and `just canary` on a clean clone, and check on the pull request's CI that the job summary shows the gate table

## Workflow follow-up

- Archive the change on the branch once implemented, so the main specifications are updated by the same merge.
- Follow-ups are tracked as issues: #16, #17, #18, #19, #20, #22.
