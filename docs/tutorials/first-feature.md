# Take a first change end to end

This tutorial takes a small change from an OpenSpec proposal to `main`: written by an agent, reviewed by reviewer agents with a fresh context, with green CI. Each step uses a Fonderie skill.

## Before you start

- A repository where Fonderie is adopted (`docs/how-to/adopt-fonderie.md`), pushed to GitHub, with `main` protected.
- For a new product, the `discover-product` skill has been run: `docs/product/vision.md` and `docs/product/glossary.md` exist.
- Whatever the product's tests need to run locally (for example Docker or Podman for Testcontainers).

## 1. Specify the change

Run the `specify` skill on the first change `discover-product` proposed. For a new product it is a walking skeleton: the thinnest real feature through every layer the product will have, for example "a member opens the app and sees whose turn it is for each chore", with seeded data. A new product has no stack yet, so this change also sets one up: the agent proposes it, layer by layer, with the tests, formatter and linter that `just ci` will run, and records the choice with the `write-adr` skill. For an existing product, the first change is a quality baseline instead: it sets up the gate recipes with the tools the product already uses.

`specify` interviews you until every decision is made, then creates the OpenSpec change and runs `review-spec` on it. Read `openspec/changes/<id>/`: the proposal, the tasks and the Given / When / Then scenarios. Edit until the intent is exactly right.

## 2. Approve the tests

Run the `implement-change` skill. It writes the tests for the scenarios, shows them failing for the right reason, then stops. Read the tests and approve them, or ask for changes.

## 3. Let the agent implement

After your approval, `implement-change` implements the change. For this first change it includes the stack setup: toolchains in `mise.toml`, and the stack's formatter, linter, unit and end-to-end tests and mutation testing in the gate recipes of the `justfile` (`install`, `format-check`, `lint`, `test`, `mutation`), with the evidence `test` and `mutation` must leave. Write the product's own coding conventions, if any, in `CONTRIBUTING.md` after the Fonderie block. The agent runs `just ci` until it is green.

## 4. Review

`implement-change` ends with the `peer-review` skill: reviewers with a fresh context review the diff, two (security; quality and architecture) when it touches anything that runs, one combined reviewer otherwise. Decide, for each finding, whether it is fixed or answered.

## 5. Merge

The agent archives the OpenSpec change on the branch, then opens one pull request with the specification, the ADR, the tests and the code. Wait for green CI, then merge it yourself: the main specification is updated by the same merge.

## What to note for the retrospective

- Total time, and the time you spent reviewing.
- Reviewer findings: useful, useless, missed (a problem found later).
- Which skill or step got in the way, and what Fonderie should change.
