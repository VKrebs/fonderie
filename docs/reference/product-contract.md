# Product contract and installed files

## The contract (ADR-0001)

Fonderie's CI knows a product only through this contract, whatever its stack:

| Element | Requirement |
| --- | --- |
| `mise.toml` | Declares the product's tools with exact versions (`node = "26.15.0"`, not `node = "26"`), so every machine and every CI run uses the same ones. Renovate proposes the upgrades |
| Native toolchain files | Allowed when the ecosystem has one (for example `rust-toolchain.toml`) |
| `justfile` | Exposes a `ci` recipe that runs every check. It is self-contained: on a fresh clone where only `mise install` has run, it installs the product's dependencies itself, from the lockfile without updating it (for example `pnpm install --frozen-lockfile`, `npm ci`, `cargo build --locked`) |
| `.github/workflows/fonderie.yml` | Fonderie's CI, installed and refreshed by `adopt-fonderie` (ADR-0004) |

The installed workflow, `.github/workflows/fonderie.yml`, installs mise, runs `mise install`, then `mise exec -- just ci`, and scans the Git history with gitleaks. It gives `just ci`:

| What | Use |
| --- | --- |
| The full Git history | Compare the branch with its base, for tools that only check what changed |
| `FONDERIE_BASE_REF` | The branch to compare with: `origin/<target>` on a pull request, `origin/<default branch>` on a push |
| `.cache/` | Kept between runs, per branch, starting from the default branch's on a new branch: incremental state, such as Stryker's |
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
| `fonderieItself` | Set by hand in Fonderie's own repository only: Fonderie adopts itself without the `update-fonderie` recipe | absent |
| `rulesets` | Install Fonderie's ruleset for the default branch (`.github/rulesets/fonderie-main.json`). Rulesets on private repositories need a paid GitHub plan | `true` |

## Installed files (ADR-0004)

The files `adopt-fonderie` writes, and what happens to each on later runs, are listed in the skill itself: [`skills/adopt-fonderie/SKILL.md`](../../skills/adopt-fonderie/SKILL.md#what-the-script-manages). The skill is the source of truth because it travels with the script into every product.

The starter `justfile` has a `ci` recipe with no checks yet; the `update-fonderie` recipe is in Fonderie's managed block at its end. The starter `mise.toml` declares just and Node.

## The sync script

`skills/adopt-fonderie/scripts/sync.mjs`, run by the skill. Node only, no dependencies.

| Option | Effect |
| --- | --- |
| `--name`, `--description`, `--visibility`, `--agents`, `--rulesets` | Settings, stored in `.fonderie.json` (needed on the first run only) |
| `--target <dir>` | Repository to install into (default: current folder) |
| `--check` | Writes nothing; exits with code 1 if a managed file or block is out of date |

## Rulesets

Each file in `.github/rulesets/` is one GitHub ruleset, in the JSON format of GitHub's REST API (the format GitHub exports). `fonderie-main.json` is managed by Fonderie: on the default branch it forbids deletion and force pushes, requires a pull request (no approval needed, conversations resolved) and requires the `fonderie / just ci` and `fonderie / Secrets · gitleaks` checks. A product adds its own rulesets as other files; GitHub applies them all together.

`skills/adopt-fonderie/scripts/rulesets.mjs`, Node only, no dependencies:

| Command | Effect |
| --- | --- |
| `apply` | Creates or updates each ruleset, matched by name, with the user's signed-in GitHub CLI. Needs admin rights; run by a human through `adopt-fonderie`, never by CI |
| `check` | Read-only. Exits with code 1 if GitHub's rulesets differ from the files: a missing ruleset, a changed setting, or a repository ruleset that is in no file. Settings GitHub adds on its own are ignored |

The installed CI runs `check` after every push to the default branch (job `fonderie / Rulesets · drift`), with the copy of the script installed at `.github/fonderie/rulesets.mjs`. It does not run on pull requests: a pull request that changes a ruleset file is applied before it is merged.
