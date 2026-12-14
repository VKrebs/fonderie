# Proposal

## Why

A product's merge gate today is whatever its `just ci` recipe runs, and the starter recipe runs nothing: a product can merge forever without a formatter, a linter, tests or mutation testing, and nothing in Fonderie notices. The vision promises that contributors, human or agent, go through the same quality gates, and that those gates are easy to enforce; this change makes Fonderie enforce them, deterministically and without knowing the product's stack.

## What Changes

- **BREAKING** The product contract changes: a product declares one justfile recipe per quality gate (`install`, `format-check`, `lint`, `test`, `mutation`, and optionally `checks`). Fonderie's managed block in the justfile now defines `ci`, which runs Fonderie's gate runner. A product's own `ci` recipe stops the update until the maintainer moves its commands into the gate recipes.
- The gate runner, installed in every product, runs every gate, checks their evidence (a JUnit XML test report, a mutation report in the mutation-testing report schema) and prints one summary, the same locally and in CI.
- Mutation testing has a minimum score, 90% by default and set per product in `.fonderie.json`, applied to the code a pull request changes ("clean as you code"). The runner gives the `mutation` recipe the list of changed files. A push to the default branch runs every mutant from an empty cache and reports the overall score without enforcing the minimum.
- A maintainer can skip a gate only on purpose, with a written reason in `.fonderie.json`; every summary shows it. Adoption skips nothing: a newly adopted product's CI stays red until its gates are set up, which is its first change.
- On GitHub, the installed CI copies the runner's summary into the run's job summary.
- Fonderie follows the new contract itself (`mutationMinimum` 90). ADR-0001 is rewritten; the vision's adoption outcome, the CONTRIBUTING block and the `discover-product` and `implement-change` skills are updated.

## Capabilities

### New Capabilities

- `quality-gates`: how a product's quality gates run, which evidence they must leave, the mutation minimum, skipped gates, the changed files given to mutation testing, and the summary.
- `adoption`: what adopting or updating Fonderie installs so that a product's quality gates run, and when it stops instead.

### Modified Capabilities

None: Fonderie has no specification yet.

## Impact

- Installed in products: the gate runner (`.fonderie/gates.mjs`), the justfile block, the installed CI (`fonderie.yml`), the CONTRIBUTING block, the starter justfile.
- `skills/adopt-fonderie/scripts/sync.mjs`, the `discover-product` and `implement-change` skills.
- Fonderie's own `justfile` and `.fonderie.json`.
- `docs/adr/0001-products-integrate-through-mise-and-quality-gate-recipes.md`, `docs/product/vision.md`, `docs/product/glossary.md`, `docs/adr/README.md`, `docs/reference/product-contract.md`.
- Every existing product: its next update stops until it declares its gate recipes, then its CI is red until the gates pass.
- Out of scope: GitLab (#19), coverage minimums, type checking, dependency licences (#16), vulnerability scanning (#17), tests for every scenario (#18), recipes per stack (#22), comments on pull requests.
