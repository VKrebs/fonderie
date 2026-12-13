# Take a first feature end to end

This tutorial is the phase 0 exit criterion: a small feature goes from an OpenSpec proposal to `main`, written by an agent, reviewed by both reviewer agents, with green CI. Each step uses a Fonderie skill.

## Before you start

- A repository where Fonderie is adopted (`docs/how-to/adopt-fonderie.md`), pushed to GitHub, with `main` protected.
- For a new product, the `discover-product` skill has been run: `docs/product/vision.md` and `docs/product/glossary.md` exist.
- Whatever the product's tests need to run locally (for example Docker or Podman for Testcontainers).

## 1. Specify the change

Run the `specify` skill with a tiny but real feature, for example: "the API answers `GET /health` with `ok`". A new product has no stack yet, so this first change also sets one up: record that choice with the `write-adr` skill.

`specify` interviews you until every decision is made, then creates the OpenSpec change and runs `review-spec` on it. Read `openspec/changes/<id>/`: the proposal, the tasks and the Given / When / Then scenarios. Edit until the intent is exactly right.

## 2. Approve the tests

Run the `implement-change` skill. It writes the tests for the scenarios, shows them failing for the right reason, then stops. Read the tests and approve them, or ask for changes.

## 3. Let the agent implement

After your approval, `implement-change` implements the change. For this first change it includes the stack setup: toolchains in `mise.toml`, and the stack's formatter, linter and tests in the `ci` recipe of the `justfile`. Write the product's own coding conventions, if any, in `CONTRIBUTING.md` after the Fonderie block. The agent runs `just ci` until it is green.

## 4. Review

`implement-change` ends with the `peer-review` skill: two reviewers with a fresh context (security; quality and architecture) review the diff. Decide, for each finding, whether it is fixed or answered.

## 5. Merge

The agent archives the OpenSpec change on the branch, then opens one pull request with the specification, the ADR, the tests and the code. Wait for green CI, then merge it yourself: the main specification is updated by the same merge.

## What to note for the retrospective

- Total time, and the time you spent reviewing.
- Reviewer findings: useful, useless, missed (a problem found later).
- Which skill or step got in the way, and what Fonderie should change.
