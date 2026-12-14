# quality-gates Specification

## Purpose

Makes every product's merge gate include a formatter check, a linter, tests and mutation testing, and verifies from their evidence that they ran, whatever the product's stack, with the same verdict on a developer machine and in CI.

## Requirements

### Requirement: The quality gates run in a fixed order

`just ci` SHALL run the product's gate recipes in this order: `install`, `format-check`, `lint`, `test`, `mutation`, then `checks` when the justfile has it. It SHALL succeed only when every gate that runs passes.

#### Scenario: The gates run in order

- **GIVEN** a product whose justfile declares the recipes `mutation`, `test`, `lint`, `format-check` and `install`, in that order
- **WHEN** the maintainer runs `just ci`
- **THEN** the gates run in the order `install`, `format-check`, `lint`, `test`, `mutation`

#### Scenario: Every gate passes

- **GIVEN** a product whose recipes `install`, `format-check`, `lint`, `test` and `mutation` all pass and leave valid evidence
- **WHEN** the maintainer runs `just ci`
- **THEN** `just ci` exits with code 0

#### Scenario: The product's other checks run last

- **GIVEN** a product with the five gate recipes and a `checks` recipe, all passing
- **WHEN** the maintainer runs `just ci`
- **THEN** `checks` runs after `mutation`
- **AND** the summary lists `checks` as passed

#### Scenario: No checks recipe

- **GIVEN** a product with the five gate recipes and no `checks` recipe, all passing
- **WHEN** the maintainer runs `just ci`
- **THEN** `just ci` exits with code 0
- **AND** the summary does not list `checks`

### Requirement: Every gate runs even after one fails

When a gate other than `install` fails, the remaining gates SHALL still run, and `just ci` SHALL fail.

#### Scenario: The linter fails

- **GIVEN** a product whose `lint` recipe exits with code 1 and whose other gates pass
- **WHEN** the maintainer runs `just ci`
- **THEN** `test` and `mutation` still run
- **AND** the summary lists `lint` as failed and the others as passed
- **AND** `just ci` exits with a non-zero code

### Requirement: A failed install stops the run

When the `install` recipe fails, no other gate SHALL run, and `just ci` SHALL fail.

#### Scenario: Dependencies cannot be installed

- **GIVEN** a product whose `install` recipe exits with code 1
- **WHEN** the maintainer runs `just ci`
- **THEN** no other gate runs
- **AND** the summary lists `install` as failed
- **AND** `just ci` exits with a non-zero code

### Requirement: Missing gate recipes stop the run before any gate

Before running any gate, `just ci` SHALL check that every gate that is not skipped has a recipe in the justfile. When some are missing, it SHALL run no gate and fail with one message per missing recipe. When just cannot read the justfile, it SHALL run no gate and fail with just's error.

#### Scenario: No lint recipe

- **GIVEN** a product whose justfile has every gate recipe but `lint`, and whose settings do not skip `lint`
- **WHEN** the maintainer runs `just ci`
- **THEN** no gate runs
- **AND** `just ci` fails with "add a `lint` recipe to the justfile, or skip the gate in .fonderie.json"

#### Scenario: Several recipes missing

- **GIVEN** a product whose justfile has only an `install` recipe
- **WHEN** the maintainer runs `just ci`
- **THEN** no gate runs
- **AND** `just ci` fails with these four messages: "add a `format-check` recipe to the justfile, or skip the gate in .fonderie.json", "add a `lint` recipe to the justfile, or skip the gate in .fonderie.json", "add a `test` recipe to the justfile, or skip the gate in .fonderie.json", "add a `mutation` recipe to the justfile, or skip the gate in .fonderie.json"

#### Scenario: A skipped gate needs no recipe

- **GIVEN** a product whose `.fonderie.json` skips `mutation` with a reason, whose justfile has no `mutation` recipe, and whose other gates pass
- **WHEN** the maintainer runs `just ci`
- **THEN** no message asks for a `mutation` recipe
- **AND** `just ci` exits with code 0

#### Scenario: A justfile just cannot read

- **GIVEN** a product whose justfile has a syntax error
- **WHEN** the maintainer runs `just ci`
- **THEN** no gate runs
- **AND** `just ci` fails with "just cannot read the justfile:" followed by just's error, and asks for no recipe

#### Scenario: No install recipe

- **GIVEN** a product whose justfile has every gate recipe but `install`
- **WHEN** the maintainer runs `just ci`
- **THEN** no gate runs
- **AND** `just ci` fails with "add an `install` recipe to the justfile"

### Requirement: A maintainer can skip a gate on purpose

A gate listed under `skippedGates` in `.fonderie.json`, with its reason, SHALL not run, and every summary SHALL show it with its reason. Only `format-check`, `lint`, `test` and `mutation` can be skipped. Nothing is skipped unless the maintainer writes it.

#### Scenario: Mutation testing skipped for a documentation-only product

- **GIVEN** a product whose `.fonderie.json` has `"skippedGates": { "mutation": "documentation only, no code" }` and whose other gates pass
- **WHEN** the maintainer runs `just ci`
- **THEN** the `mutation` recipe does not run
- **AND** the summary lists `mutation` as skipped, with "documentation only, no code"
- **AND** `just ci` exits with code 0

### Requirement: Invalid gate settings stop the run before any gate

`just ci` SHALL refuse to run any gate, with a message naming the problem, when `.fonderie.json` is not valid JSON, when `mutationMinimum` is not a number from 0 to 100, when `skippedGates` does not map gates to reasons, names a gate other than `format-check`, `lint`, `test` or `mutation`, or gives an empty reason.

#### Scenario: Settings that are not JSON

- **GIVEN** a product whose `.fonderie.json` contains `{ "name":`
- **WHEN** the maintainer runs `just ci`
- **THEN** no gate runs
- **AND** `just ci` fails with ".fonderie.json is not valid JSON"

#### Scenario: Skipped gates that are not mapped to reasons

- **GIVEN** a product whose `.fonderie.json` has `"skippedGates": ["lint"]`
- **WHEN** the maintainer runs `just ci`
- **THEN** no gate runs
- **AND** `just ci` fails with "skippedGates must map each gate to its reason"

#### Scenario: Minimum out of range

- **GIVEN** a product whose `.fonderie.json` has `"mutationMinimum": 120`
- **WHEN** the maintainer runs `just ci`
- **THEN** no gate runs
- **AND** `just ci` fails with "mutationMinimum must be a number from 0 to 100"

#### Scenario: Minimum written as text

- **GIVEN** a product whose `.fonderie.json` has `"mutationMinimum": "90"`
- **WHEN** the maintainer runs `just ci`
- **THEN** no gate runs
- **AND** `just ci` fails with "mutationMinimum must be a number from 0 to 100"

#### Scenario: Skipping a gate that cannot be skipped

- **GIVEN** a product whose `.fonderie.json` has `"skippedGates": { "install": "nothing to install" }`
- **WHEN** the maintainer runs `just ci`
- **THEN** no gate runs
- **AND** `just ci` fails with "skippedGates: install cannot be skipped (format-check, lint, test, mutation can)"

#### Scenario: Skipping without a reason

- **GIVEN** a product whose `.fonderie.json` has `"skippedGates": { "lint": "" }`
- **WHEN** the maintainer runs `just ci`
- **THEN** no gate runs
- **AND** `just ci` fails with "skippedGates: give the reason for skipping lint"

### Requirement: Evidence comes from the current run only

Before running the gates, `just ci` SHALL empty `reports/tests/` and `reports/mutation/`, so that no report from an earlier run counts as evidence.

#### Scenario: A test report left by an earlier run

- **GIVEN** a product whose `reports/tests/` holds a passing JUnit report from an earlier run
- **AND** whose `test` recipe passes without writing a report
- **WHEN** the maintainer runs `just ci`
- **THEN** the `test` gate fails with "no test report in reports/tests/"

### Requirement: The tests leave a JUnit XML report

The `test` gate SHALL pass only when its recipe passes and `reports/tests/` holds at least one valid JUnit XML file, in which at least one test ran and no test failed. A test counts as run when it is not skipped, and as failed when it has a failure or an error. The summary SHALL show the number of passed, failed and skipped tests, and the name of each failed test.

#### Scenario: Passing tests

- **GIVEN** a `test` recipe that passes and writes a JUnit report with 12 test cases, 2 of them skipped
- **WHEN** the maintainer runs `just ci`
- **THEN** the `test` gate passes
- **AND** the summary shows 10 passed, 0 failed and 2 skipped

#### Scenario: The test recipe fails

- **GIVEN** a `test` recipe that exits with code 1 after writing a JUnit report with 5 passing test cases
- **WHEN** the maintainer runs `just ci`
- **THEN** the `test` gate fails

#### Scenario: A failed test

- **GIVEN** a `test` recipe whose JUnit report has a test case "rejects an empty name" with a failure
- **WHEN** the maintainer runs `just ci`
- **THEN** the `test` gate fails
- **AND** the summary names "rejects an empty name" as failed

#### Scenario: A test with an error

- **GIVEN** a `test` recipe whose JUnit report has a test case with an error
- **WHEN** the maintainer runs `just ci`
- **THEN** the `test` gate fails and counts that test as failed

#### Scenario: No test report

- **GIVEN** a `test` recipe that passes and writes nothing to `reports/tests/`
- **WHEN** the maintainer runs `just ci`
- **THEN** the `test` gate fails with "no test report in reports/tests/"

#### Scenario: A report that is not XML

- **GIVEN** a `test` recipe that writes `reports/tests/results.xml` containing "not xml"
- **WHEN** the maintainer runs `just ci`
- **THEN** the `test` gate fails with "reports/tests/results.xml is not valid XML"

#### Scenario: No test ran

- **GIVEN** a `test` recipe whose JUnit report has 3 test cases, all skipped
- **WHEN** the maintainer runs `just ci`
- **THEN** the `test` gate fails with "no test ran"

#### Scenario: Several report files

- **GIVEN** a `test` recipe that writes two JUnit files, one with 4 passing tests and one with 3 passing tests
- **WHEN** the maintainer runs `just ci`
- **THEN** the summary shows 7 passed

### Requirement: Mutation testing leaves a mutation report

The `mutation` gate SHALL pass only when its recipe passes and `reports/mutation/mutation.json` is a valid report in the mutation-testing report schema whose score reaches the minimum. The score is killed and timed-out mutants over killed, timed-out, survived and uncovered mutants; other mutants are left out. A report without such mutants passes. The summary SHALL show the score and the minimum.

#### Scenario: Score at the minimum

- **GIVEN** a minimum of 90 and a mutation report with 8 killed, 1 timed-out, 1 survived and 2 ignored mutants
- **WHEN** the maintainer runs `just ci`
- **THEN** the `mutation` gate passes with a score of 90%

#### Scenario: Score below the minimum

- **GIVEN** a minimum of 90 and a mutation report with 7 killed, 2 survived and 1 uncovered mutant
- **WHEN** the maintainer runs `just ci`
- **THEN** the `mutation` gate fails with "mutation score 70% is below the minimum of 90%"

#### Scenario: A score that is not a whole number

- **GIVEN** a minimum of 60 and a mutation report with 2 killed and 1 survived mutant
- **WHEN** the maintainer runs `just ci`
- **THEN** the summary shows a mutation score of 66.67%

#### Scenario: The mutation recipe fails on a pull request

- **GIVEN** a pull request whose `mutation` recipe exits with code 1 after writing a report with 10 killed mutants
- **WHEN** the installed CI runs
- **THEN** the `mutation` gate fails

#### Scenario: No mutant

- **GIVEN** a mutation report with no mutant, because the change touches no source file
- **WHEN** the maintainer runs `just ci`
- **THEN** the `mutation` gate passes
- **AND** the summary shows "no mutants"

#### Scenario: No mutation report

- **GIVEN** a `mutation` recipe that passes and writes no `reports/mutation/mutation.json`
- **WHEN** the maintainer runs `just ci`
- **THEN** the `mutation` gate fails with "no mutation report at reports/mutation/mutation.json"

#### Scenario: A report that is not a mutation report

- **GIVEN** a `mutation` recipe that writes `{ "score": 100 }` to `reports/mutation/mutation.json`
- **WHEN** the maintainer runs `just ci`
- **THEN** the `mutation` gate fails with "reports/mutation/mutation.json is not a mutation-testing report"

### Requirement: The mutation minimum is 90% unless the product sets it

The minimum mutation score SHALL be the `mutationMinimum` of `.fonderie.json`, or 90 when it is not set.

#### Scenario: Default minimum

- **GIVEN** a product whose `.fonderie.json` has no `mutationMinimum` and a mutation report scoring 85%
- **WHEN** the maintainer runs `just ci`
- **THEN** the `mutation` gate fails with "mutation score 85% is below the minimum of 90%"

#### Scenario: Minimum set by the product

- **GIVEN** a product whose `.fonderie.json` has `"mutationMinimum": 80` and a mutation report scoring 85%
- **WHEN** the maintainer runs `just ci`
- **THEN** the `mutation` gate passes

### Requirement: Mutation testing is given the changed files

The `mutation` recipe SHALL receive, in `FONDERIE_CHANGED_FILES`, the path of a file listing one per line the files added, modified or renamed (under their new path) since the base, committed or not, and the untracked files Git does not ignore. The base is `FONDERIE_BASE_REF`, or `origin/<default branch>` when it is not set. Deleted files SHALL not be listed. Without a base, `FONDERIE_CHANGED_FILES` SHALL not be set; an unknown `FONDERIE_BASE_REF` SHALL fail.

#### Scenario: A pull request that changes two files

- **GIVEN** a branch that, since `FONDERIE_BASE_REF`, modifies `src/a.js`, adds `src/b.js`, renames `src/c.js` to `src/d.js` and deletes `src/e.js`
- **WHEN** `just ci` runs the `mutation` recipe
- **THEN** the file named by `FONDERIE_CHANGED_FILES` lists `src/a.js`, `src/b.js` and `src/d.js`, and nothing else

#### Scenario: A local run

- **GIVEN** a maintainer's clone where `FONDERIE_BASE_REF` is not set and `origin/main` is the default branch
- **AND** a branch that modifies `src/a.js` since `origin/main`
- **WHEN** the maintainer runs `just ci`
- **THEN** the file named by `FONDERIE_CHANGED_FILES` lists `src/a.js`

#### Scenario: Uncommitted and untracked files

- **GIVEN** a maintainer's clone with an uncommitted change to `src/a.js`, a new untracked file `src/f.js` and an ignored file `build/out.js`
- **WHEN** the maintainer runs `just ci`
- **THEN** the file named by `FONDERIE_CHANGED_FILES` lists `src/a.js` and `src/f.js`, and not `build/out.js`

#### Scenario: No base to compare with

- **GIVEN** a clone with no `origin` remote and no `FONDERIE_BASE_REF`
- **WHEN** the maintainer runs `just ci`
- **THEN** the `mutation` recipe runs without `FONDERIE_CHANGED_FILES`

#### Scenario: An unknown base

- **GIVEN** `FONDERIE_BASE_REF` set to `origin/release`, a ref the clone does not have
- **WHEN** `just ci` runs
- **THEN** no gate runs
- **AND** `just ci` fails with "FONDERIE_BASE_REF origin/release is not a known ref"

### Requirement: The default branch runs every mutant without enforcing the minimum

On a push to the default branch, the installed CI SHALL run mutation testing from an empty `.cache/` and without `FONDERIE_CHANGED_FILES`, and the `mutation` gate SHALL report the score without failing for being below the minimum.

#### Scenario: A merge into a product with old, poorly tested code

- **GIVEN** a product whose minimum is 90 and whose whole code scores 60%
- **WHEN** a pull request is merged and the installed CI runs on the default branch
- **THEN** the `mutation` recipe runs without `FONDERIE_CHANGED_FILES` and without the `.cache/` of earlier runs
- **AND** the summary shows a score of 60% with "minimum not applied to a full run"
- **AND** the `mutation` gate passes

#### Scenario: Mutation testing crashes on the default branch

- **GIVEN** a `mutation` recipe that exits with code 1 on the default branch
- **WHEN** the installed CI runs on the default branch
- **THEN** the `mutation` gate fails

### Requirement: One summary, locally and in CI

`just ci` SHALL end with a summary listing each gate with its result (passed, failed, skipped with its reason, not run), followed by the test counts, the failed tests and the mutation score. On GitHub, the installed CI SHALL show the same summary as the run's job summary. The verdict and the summary SHALL be the same on Windows, macOS and Linux.

#### Scenario: Summary in a GitHub run

- **GIVEN** a pull request on GitHub whose `test` gate fails on "rejects an empty name"
- **WHEN** the installed CI runs
- **THEN** the run's job summary lists each gate with its result and names "rejects an empty name" as failed

#### Scenario: The same verdict on every platform

- **GIVEN** the same product, with a `lint` recipe that fails, on a Windows machine and on a Linux machine
- **WHEN** the maintainer runs `just ci` on each
- **THEN** both runs fail and print the same summary

#### Scenario: Gates not run after a failed install

- **GIVEN** a product whose `install` recipe fails
- **WHEN** the maintainer runs `just ci`
- **THEN** the summary lists `format-check`, `lint`, `test` and `mutation` as not run
