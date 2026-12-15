# Contributing to Fonderie

<!-- fonderie:begin (managed by Fonderie, do not edit inside this block) -->

This guide is for humans and agents alike. This block is maintained by [Fonderie](https://github.com/vkrebs/fonderie) through the `adopt-fonderie` skill: add product-specific rules outside it.

## Workflow

Each step has a skill ([list in Fonderie](https://github.com/vkrebs/fonderie/tree/main/skills)). Call it by name.

1. **Specify** with `specify`: an OpenSpec proposal with Given / When / Then scenarios, checked with `review-spec` before anything else.
2. **Tests first** with `implement-change`: the tests that encode the scenarios are written and shown failing, then the agent stops. A human approves the tests. Changing or removing an approved test, or testing a new scenario, needs approval again; adding tests or cases to an approved scenario does not.
3. **Implement** the smallest change that makes the approved tests pass, until `just ci` is green.
4. **Review** with `peer-review`, by reviewers with a fresh context: two (security and quality) when the diff touches anything that runs, one combined reviewer for documentation, specifications and other text, none when the diff changes no meaning. Every finding is fixed or answered in writing in the pull request.
5. **Archive** the OpenSpec change on the branch, once the implementation is done, so the main specification is updated by the same merge.
6. **Pull request.** One change, one pull request: the specification, its ADRs, the tests and the code together, on a short-lived branch, with green CI. The human approves the specification and the tests in the conversation, before the code exists. A human decides every merge: an agent merges only on the human's explicit go for that pull request, once its checks pass.

At the start of a product, `discover-product` captures its vision, users, scope and glossary. Whenever a decision is hard to reverse, `write-adr` records it.

A change with no behaviour a user could observe (tooling, CI, dependency updates, refactoring) skips the specification: it goes straight to a pull request that follows the template, with an ADR when the decision qualifies. `just ci` must pass, and a refactoring changes no test.

## Branches and commits

- **Trunk-based.** `main` is always releasable. Branches live a day or two at most. Unfinished work hides behind a feature flag.
- **Conventional Commits** (`feat:`, `fix:`, `docs:`, `refactor:`, `test:`, `chore:`, `ci:`), one topic per commit.

## Writing

- Everything is in English, in GitHub Flavored Markdown.
- Decisions that are expensive to reverse get an ADR in `docs/adr/` (MADR 4.0.0), written in the pull request that makes them.
- Documentation is updated in the same pull request as the change it describes.

## Quality gates

`just ci` runs the product's quality gates, the same locally and in CI, and fails until they all exist and pass. The justfile declares one recipe per gate, with the commands of the product's stack; Fonderie's block in the justfile defines `ci`.

| Recipe | Runs | Leaves |
| --- | --- | --- |
| `install` | Installs the dependencies from the lockfile without updating it (CI only runs `mise install` before) | |
| `format-check` | Fails when a file is not formatted | |
| `lint` | The linters | |
| `test` | The tests | A JUnit XML report in `reports/tests/` |
| `mutation` | Mutation testing, on the files listed in the file `FONDERIE_CHANGED_FILES` names when it is set | A mutation-testing report at `reports/mutation/mutation.json` |
| `checks` | Optional: any other check (a build, type checking) | |

- Every gate runs even when another fails, except after a failed `install`; a summary lists each gate, the test counts and the mutation score.
- The mutation score of the changed code must reach `mutationMinimum` in `.fonderie.json` (90 by default). A push to the default branch runs every mutant from an empty cache and reports the score without enforcing the minimum.
- A gate is skipped only on purpose, with its reason, under `skippedGates` in `.fonderie.json` (for example `{ "mutation": "documentation only, no code" }`); every summary shows it.

## Code

Formatting and everything else a tool can check is enforced by the stack's formatter and linter, run by `just ci` from the product's first change. The rules below are what a tool cannot check. Conventions specific to this product go after this block.

- Follow the patterns already in the codebase before introducing a new one.
- Name things with the words of the specification and the product glossary.
- Build only what the specification asks for: no speculative abstraction, option or extension point.
- Handle or propagate every error explicitly; never swallow one.
- Comments explain why, not what. No dead or commented-out code.
- Keep the diff to the change: a refactor gets its own pull request.

## Tests and data

- Every scenario is covered by an automated test that runs in `just ci`.
- Integration tests use real dependencies (for example a database started by Testcontainers), not mocks.
- Mutation testing has a minimum score, so a test suite that would miss a broken behaviour fails the CI. It stays fast: it mutates only the changed files, runs each mutant against the tests that cover it where the tool supports it, and keeps its incremental state in `.cache/`. Its reports go to `reports/`, which CI publishes with the run.
- The minimum is the rule. Below it, add tests of behaviour the specification already requires; a mutant that changes nothing anyone relies on (an equivalent mutant, log or diagnostic text) may be excluded where it occurs, with a comment giving the reason. Once the minimum is reached, leave the surviving mutants alone. Never add a requirement or rewrite code only to kill a mutant.
- When the product stores data, schema migrations stay compatible with the previous version of the code (expand/contract): add, migrate, then remove in a later release. Never drop or rename something in use directly, and never roll back by reverting a migration.

## Dependencies and secrets

- New dependencies are named and justified in the pull request, direct and transitive. Code is under OSI-approved licenses only, no BSL or SSPL; a package that only ships data (for example browser-support tables) may also be under CC0 or CC-BY-4.0.
- Secrets never enter the repository, not even in tests. gitleaks fails the CI.

<!-- fonderie:end -->

## Working on Fonderie itself

- **Setup**: `mise install`, then `just setup` once, to install Fonderie's own skills for Claude Code and initialise OpenSpec. Read `AGENTS.md` and `docs/explanation/principles.md` first.
- **Skills**: `skills/` is the source of truth. After changing a skill, run `just setup` again so your agent uses the new version.
- **What Fonderie installs** lives in `skills/adopt-fonderie/assets/` and is written by `skills/adopt-fonderie/scripts/sync.mjs`. Change it there, never in a product.
- **Fonderie adopts itself**: after changing an asset, run `just adopt-self` so this repository gets the change too. `just ci` fails while Fonderie's own installed files are out of date.
- **Fonderie's own rulesets**: `.github/rulesets/fonderie-main.json` is installed like in any product; `.github/rulesets/fonderie-self.json` adds the canary checks. A maintainer applies them with `node skills/adopt-fonderie/scripts/rulesets.mjs apply` after merging a change to either file.
- **The canary** installs Fonderie into an empty repository, checks that a second run changes nothing, then runs the product CI on it. Locally: `just canary`.
- **Quality gates**: Fonderie follows its own product contract. Its recipes are `install` (the development tools of `package.json`, never shipped to products), `format-check` (Prettier on JavaScript, JSON and YAML), `lint` (ESLint, and markdownlint on Markdown with compact tables, so a diff shows only the row that changed), `test` (Vitest, with a JUnit report), `mutation` (`tools/mutation.mjs`: Stryker on the shipped scripts that changed, minimum 90% in `.fonderie.json`) and `checks` (its installed files). `just format` fixes the formatting.
- **Tests** (Vitest) run the shipped scripts with a maintainer's arguments, in a throwaway repository, and check their exit code, what they print and what they write. They call each script's `run()` in the test process, so Stryker knows which tests cover each mutant and runs only those; `tests/cli.test.mjs` checks the command line itself in a separate process. GitHub is replaced by a fake `gh` and a fake `fetch`, and `just` by a fake in the gate runner's tests; `tests/cli.test.mjs` runs the gate runner with the real `just`.
- **Mutation testing** mutates only the shipped scripts a branch changes, runs each mutant against the tests that cover it, and keeps its results in `.cache/`. A mutant that changes nothing anyone can observe is excluded with a `// Stryker disable` comment giving the reason; Stryker ignores such a comment in the middle of a method chain or before `else` or `catch`, so the few equivalent mutants there are left in the report.
- **Documentation** follows Diátaxis (`docs/README.md`).
- **Respect ADR-0002**: everything Fonderie shares, the CI included, is installed by `adopt-fonderie` (skills, managed files and blocks), never copied by hand.
- **The installed CI** is `skills/adopt-fonderie/assets/github/workflows/fonderie.yml`. The canary (`ci.yml`) runs it on an example product, and Fonderie's own `fonderie.yml` is an installed copy. Its actions are pinned to commits; Renovate updates them in the asset, then `just adopt-self` refreshes the copy.
