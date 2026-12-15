# Product contract and installed files

Everything Fonderie knows about a product, and what the files Fonderie installs do with it. This reference travels with the skill, so it always matches the release of Fonderie the product adopted.

## The contract

Fonderie's CI knows a product only through this contract, whatever its stack (Fonderie ADR-0001):

| Element | Requirement |
| --- | --- |
| `mise.toml` | Declares the product's tools with exact versions (`node = "26.15.0"`, not `node = "26"`), so every machine and every CI run uses the same ones. Renovate proposes the upgrades |
| Native toolchain files | Allowed when the ecosystem has one (for example `rust-toolchain.toml`) |
| `justfile` | Declares one recipe per quality gate: `install`, `format-check`, `lint`, `test`, `mutation`, and optionally `checks`. Fonderie's managed block defines `ci`, which runs them |
| `.github/workflows/fonderie.yml` | Fonderie's CI, installed and refreshed by `adopt-fonderie` (Fonderie ADR-0002) |

## Quality gates

`just ci` runs `.fonderie/gates.mjs`, the gate runner, the same locally and in CI. It reads `.fonderie.json`, checks that every gate that is not skipped has a recipe, empties `reports/tests/` and `reports/mutation/`, runs the recipes in this order, checks their evidence, and prints a summary of each gate, the test counts and the mutation score (also the GitHub job summary in CI). It fails when a gate fails; every gate runs even after another fails, except after a failed `install`.

| Recipe | Must | Evidence |
| --- | --- | --- |
| `install` | Install the dependencies from the lockfile without updating it (for example `pnpm install --frozen-lockfile`, `npm ci`, `cargo build --locked`): CI only runs `mise install` before `just ci` | |
| `format-check` | Fail when a file is not formatted | |
| `lint` | Run the linters | |
| `test` | Run the tests | At least one JUnit XML file in `reports/tests/`, with at least one test that ran and none failed (a failure or an error) |
| `mutation` | Run mutation testing on the files listed in the file `FONDERIE_CHANGED_FILES` names, or on everything when it is not set; run each mutant against the tests that cover it where the tool supports it, and keep incremental state in `.cache/` | `reports/mutation/mutation.json` in the mutation-testing report schema, with a score (killed and timed-out mutants over killed, timed-out, survived and uncovered ones) of at least `mutationMinimum`; a report with no mutant passes |
| `checks` | Optional: any other check (a build, type checking) | |

`FONDERIE_CHANGED_FILES` lists the files added, modified or renamed since the base (`FONDERIE_BASE_REF`, or `origin/<default branch>` locally), committed or not, and the untracked files Git does not ignore. A `FONDERIE_BASE_REF` Git does not know stops the run.

A gate is skipped only on purpose, with its reason, under `skippedGates` in `.fonderie.json`; every summary shows it.

## The installed CI

The installed workflow, `.github/workflows/fonderie.yml`, installs mise, runs `mise install`, then `mise exec -- just ci`, and scans the Git history with gitleaks. It gives `just ci`:

| What | Use |
| --- | --- |
| The full Git history | Compare the branch with its base, for tools that only check what changed |
| `FONDERIE_BASE_REF` | The branch to compare with: `origin/<target>` on a pull request, `origin/<default branch>` on a push |
| `.cache/` | Kept between runs, per branch, starting from the default branch's on a new branch: incremental state, such as Stryker's. Not restored on a full run |
| `FONDERIE_FULL_RUN` | `true` on a push to the default branch: mutation testing runs every mutant from an empty `.cache/` and reports the score without enforcing the minimum; the cache it saves is the one new branches start from |
| `reports/` | Published with the run as the `reports` artifact (14 days), even when `just ci` fails: mutation or coverage reports for reviewers |

Both folders belong in `.gitignore` (the starter `.gitignore` has them).

## Settings: `.fonderie.json`

| Key | Purpose | Default |
| --- | --- | --- |
| `name` | Product name | required |
| `description` | One sentence describing the product | empty |
| `visibility` | Intended repository visibility on GitHub: `public` or `private`. Used when `adopt-fonderie` creates the repository on GitHub | `public` |
| `agents` | Agents the skills are installed for: `claude-code`, `codex`, `cursor`, `github-copilot`, `opencode` | `claude-code` |
| `fonderieCommit` | Written by the script: the Fonderie commit the skills were installed from (from `skills-lock.json`); a release tag once Fonderie has releases | written |
| `rulesets` | Install Fonderie's ruleset for the default branch (`.github/rulesets/fonderie-main.json`). Rulesets on private repositories need a paid GitHub plan | `true` |
| `mutationMinimum` | Set by hand: the lowest mutation score, from 0 to 100, the changed code of a pull request may have | `90` |
| `skippedGates` | Set by hand, on purpose: the gates `format-check`, `lint`, `test` or `mutation` not to run, each with its reason, for example `{ "mutation": "documentation only, no code" }`. Every summary shows them | none |

## Installed files

The files the script writes, and what happens to each on later runs, are listed in the skill: [What the script manages](../SKILL.md#what-the-script-manages).

The starter `justfile` has no gate recipe yet, so `just ci` fails and names the missing ones until the product sets them up; the `ci` and `update-fonderie` recipes are in Fonderie's managed block at its end. The starter `mise.toml` declares just and Node.

## The sync script

`scripts/sync.mjs`, run by the skill. Node only, no dependencies.

| Option | Effect |
| --- | --- |
| `--name`, `--description`, `--visibility`, `--agents`, `--rulesets` | Settings, stored in `.fonderie.json` (needed on the first run only) |
| `--target <dir>` | Repository to install into (default: current folder) |
| `--check` | Writes nothing; exits with code 1 if a managed file or block is out of date |

## Rulesets

Each file in `.github/rulesets/` is one GitHub ruleset, in the JSON format of GitHub's REST API (the format GitHub exports). `fonderie-main.json` is managed by Fonderie: on the default branch it forbids deletion and force pushes, requires a pull request (no approval needed, conversations resolved) and requires the `fonderie / just ci` and `fonderie / Secrets · gitleaks` checks. A product adds its own rulesets as other files; GitHub applies them all together.

`scripts/rulesets.mjs`, Node only, no dependencies:

| Command | Effect |
| --- | --- |
| `apply` | Creates or updates each ruleset, matched by name, with the user's signed-in GitHub CLI. Needs admin rights; run by a human through `adopt-fonderie`, never by CI |
| `check` | Read-only. Exits with code 1 if GitHub's rulesets differ from the files: a missing ruleset, a changed setting, or a repository ruleset that is in no file. Settings GitHub adds on its own are ignored |

The installed CI runs `check` after every push to the default branch (job `fonderie / Rulesets · drift`), with the copy of the script installed at `.github/fonderie/rulesets.mjs`. It does not run on pull requests: a pull request that changes a ruleset file is applied before it is merged.
