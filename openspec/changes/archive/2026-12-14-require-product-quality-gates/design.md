# Design

## Context

See proposal.md for the motivation and specs/ for the behaviour. Today the installed CI runs `mise exec -- just ci` and gives it `FONDERIE_BASE_REF`, a `.cache/` kept per branch (a new branch starts from the default branch's) and a published `reports/` folder. The justfile's Fonderie block holds only `update-fonderie`, and is not installed in Fonderie itself (`fonderieItself`). Everything Fonderie installs is written by `sync.mjs`, dependency-free Node; the product contract already requires Node (starter `mise.toml`).

## Goals / Non-Goals

**Goals:**

- One gate runner, the same on a developer machine and in CI, on any forge: GitHub-specific parts stay in the installed workflow, or behind a variable GitHub sets.
- No dependency in what Fonderie installs, and no action or service beyond those the installed CI already uses.

**Non-Goals:**

- Knowing the product's stack: the runner calls recipes and reads reports, never a tool.
- Making a product's mutation tool fast: Fonderie gives the changed files and the cache; the recipe uses them.

## Decisions

### A gate runner in Node, installed at `.fonderie/gates.mjs`

The justfile block defines `ci` as `node .fonderie/gates.mjs`. The runner reads `.fonderie.json`, lists the justfile's recipes with `just --summary`, empties the report folders, runs `just <gate>` for each gate with the output streamed to the console, reads the evidence and prints the summary. Like `sync.mjs` and `rulesets.mjs`, it exports `run()` returning the exit code, so its tests run in process.

- Alternative: `ci: install format-check lint test mutation` with just dependencies. Rejected: just stops at the first failure, cannot check evidence, and cannot skip a gate from `.fonderie.json`.
- Alternative: one CI job per gate. Rejected: not runnable locally, and every job would install the toolchains again.
- `.fonderie/` rather than `.github/fonderie/`: the runner is forge-neutral; `rulesets.mjs` stays under `.github/` because it is GitHub-specific.

### The justfile block holds `ci` in every product, Fonderie included

The block always defines `ci`; `update-fonderie` stays in it only for products (`fonderieItself` keeps it out). `sync.mjs` stops when a `ci` recipe exists outside the block (a line matching `^ci\b[^:=]*:` outside the markers), before writing anything, like it does for an own `update-fonderie` recipe. The "the justfile has no `ci` recipe" warning goes: the block provides it.

### JUnit and mutation reports read without a library

- JUnit: every `.xml` file under `reports/tests/` (recursively) is checked for well-formedness by a small tokenizer (balanced elements, quoted attributes, one root), then each `<testcase>` is classified as failed (child `<failure>` or `<error>`), skipped (child `<skipped>`) or passed. Summary attributes (`tests`, `failures`) are ignored: they differ between dialects. A library (for example fast-xml-parser) was rejected to keep installed files dependency-free.
- Mutation: `reports/mutation/mutation.json` must parse as JSON with a `schemaVersion` and a `files` object whose entries hold a `mutants` array of objects with a `status`. Killed and Timeout count as detected; Survived and NoCoverage as undetected; every other status (Ignored, CompileError, RuntimeError, Pending) is left out. The score is shown with up to two decimals, and compared unrounded with the minimum.

### Changed files from Git

The base is `FONDERIE_BASE_REF`, otherwise the target of `refs/remotes/origin/HEAD`. The runner writes to `.cache/fonderie/changed-files.txt` the union of `git diff --name-only --diff-filter=AMR -M <merge-base>` (committed and uncommitted changes) and `git ls-files --others --exclude-standard` (untracked files Git does not ignore; none in CI); it sets `FONDERIE_CHANGED_FILES` to that path for the `mutation` recipe only. Without a base (no `origin/HEAD` and no `FONDERIE_BASE_REF`), or on a full run, the variable is not set. A `FONDERIE_BASE_REF` that Git cannot resolve stops the run before any gate: only the installed CI sets it, so an unknown ref means a misconfigured CI, and mutating everything instead would hide it.

### A full run on the default branch

On a push to the default branch, the installed CI sets `FONDERIE_FULL_RUN=true` and does not restore `.cache/` (the cache action is split into its restore and save steps, and the restore is skipped). The runner then gives no changed files and reports the score without enforcing the minimum. The cache that run saves is the one new branches start from, so a branch cannot hand a tampered cache to another branch.

### The job summary through `GITHUB_STEP_SUMMARY`

When `GITHUB_STEP_SUMMARY` is set, the runner appends its summary there as Markdown, in addition to the console. No workflow step and no third-party action is needed; on other forges the variable is absent and nothing changes.

### Fonderie follows the contract

Fonderie's justfile declares `install` (`npm ci`), `format-check` (Prettier), `lint` (ESLint and markdownlint), `test` (Vitest with its JUnit reporter to `reports/tests/`), `mutation` (Stryker with its JSON reporter, which writes `reports/mutation/mutation.json`, mutating only the shipped scripts listed in `FONDERIE_CHANGED_FILES`) and `checks` (`sync.mjs --check`). `.fonderie.json` sets `mutationMinimum` to 90.

### The canary gives its example product minimal gates

The canary installs Fonderie into an empty product, whose CI is now red by design. The canary action therefore adds minimal gate recipes to the example product (a test recipe writing a one-test JUnit report, a mutation recipe writing a report with one killed mutant), so the canary still proves the whole installed CI, the runner included.

## Risks / Trade-offs

- [A product's test tool writes a JUnit dialect the tokenizer rejects] → The tokenizer only checks structure, not a schema; tests cover the dialects of Vitest, Jest, pytest, Maven Surefire and cargo-nextest.
- [A mutation tool cannot write the mutation-testing report schema] → Stryker writes it natively; for others, the per-stack recipes (#22) give a conversion. The gate can be skipped with a reason meanwhile.
- [A product's mutation tool receives no changed source file and writes no report] → The recipe must still write a report with no mutants; Fonderie's own recipe does, and #22 will show how per stack.
- [Full runs on the default branch get slow on a large product] → They never block a pull request; the installed CI's 45-minute timeout bounds them.
- [`just --summary` output changes in a later just version] → just is pinned by each product's `mise.toml`; the runner's tests run it on the version Fonderie pins.
- [Every existing product's next update stops] → Intended (BREAKING): the message says which recipes to create. Only the author's products exist today.

## Migration Plan

1. Release the change in Fonderie (runner, block, CI, sync, docs, Fonderie's own recipes).
2. In each existing product, `just update-fonderie` then `adopt-fonderie` stops on the product's own `ci` recipe; the maintainer moves its commands into the gate recipes, writes the evidence, and runs the update again.
3. Until a product's gates pass, its CI is red; a gate can be skipped meanwhile with a written reason.

Rollback: revert the Fonderie change; a product goes back by updating Fonderie again, then restoring its own `ci` recipe.
