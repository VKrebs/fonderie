---
name: adopt-fonderie
description: Sets up Fonderie in a repository, or refreshes it after an update. Writes the conventions, the agent adapters, the CI wiring and the default branch's ruleset with deterministic scripts, initialises OpenSpec, and can apply the ruleset on GitHub. Use when the user wants to adopt Fonderie in a new or existing repository, or to refresh Fonderie's files after updating the skills.
license: MIT
---

# Adopt Fonderie

Fonderie is installed, not copied by hand: this skill's script writes every file Fonderie provides, the same way each time. Never write or edit those files yourself; run the script.

## What the script manages

| Kind | Files | On every run |
| --- | --- | --- |
| Managed | `.github/workflows/fonderie.yml` (the whole CI), `.fonderie/gates.mjs` (the gate runner `just ci` runs), `.github/pull_request_template.md`, `docs/adr/adr-template.md`, `.github/rulesets/fonderie-main.json` and `.github/fonderie/rulesets.mjs` (unless rulesets are off), and for Claude Code `.claude/agents/*-reviewer.md` | Overwritten from Fonderie |
| Managed block | A marked block inside `AGENTS.md`, `CONTRIBUTING.md` and the `justfile` (the `ci` recipe, which runs the quality gates, and the `update-fonderie` recipe) | Only the block is replaced; the rest of the file belongs to the product. An older `update-fonderie` recipe written by Fonderie outside the block is replaced by the block; a recipe of the product's own named `update-fonderie` or `ci` stops the script before it writes anything |
| Starter | `README.md`, `CLAUDE.md` (Claude Code only), `mise.toml`, `justfile` (describes the gate recipes to add), `.editorconfig`, `.gitattributes`, `.gitignore`, `renovate.json`, `docs/adr/README.md`, the product's first ADR (inherit Fonderie's decisions; skipped if the repository already has ADRs) | Created only if missing, then owned by the product |
| Settings | `.fonderie.json` | Stores the answers, so later runs need no questions, and the Fonderie commit the files came from; keeps the maintainer's `mutationMinimum` and `skippedGates` |

The product can add its own rulesets as other files in `.github/rulesets/`: GitHub applies them together with Fonderie's.

## Steps

1. **Check the ground.** Make sure you are at the root of a Git repository. On Windows, check that Git keeps symbolic links (`git config core.symlinks` prints `true`): the skills CLI and OpenSpec link the agent folders (`.claude/skills/`) to `.agents/skills/`, and without link support the links break and switching branches can fail. If it is not `true`, tell the user to turn on Windows Developer Mode and run `git config --global core.symlinks true` before installing or updating skills. Check that mise is installed (`mise --version`): every Fonderie product needs it, locally as in CI. If it is missing, offer to install it the way <https://mise.jdx.dev/getting-started.html> recommends for the user's system, and do it only if they agree. Note whether it has a GitHub remote (`git remote -v`) and whether the GitHub CLI is signed in (`gh auth status`): steps 6 and 7 need them, so tell the user now if they are missing.
2. **Settings.** If `.fonderie.json` exists, this is an update: skip to step 3. Otherwise ask the user, in one round, with a recommended answer for each. Take the recommendations from the repository when it answers them (`README.md`, package metadata, the folder the skills were installed in):
    - product name;
    - one sentence describing the product;
    - repository visibility on GitHub, used if step 6 creates the repository: `public` (recommended: free GitHub features such as artifact attestations) or `private`;
    - the agents the skills were installed for: `claude-code`, `codex`, `cursor`, `github-copilot`, `opencode`;
    - whether to protect the default branch with Fonderie's ruleset: yes (recommended). A private repository needs a paid GitHub plan for rulesets: on GitHub Free, answer no.
3. **Run the script** from the repository root, with the path of this skill's folder:

    ```sh
    node <this skill's folder>/scripts/sync.mjs --name "<name>" --description "<sentence>" --visibility <public|private> --agents <a,b> --rulesets <true|false>
    ```

    On an update, run it with no arguments. Show the user its report: `created`, `updated`, `block updated`, `unchanged`, `kept`, `skipped`. If it stops because the justfile has its own `ci` recipe (a product adopted before Fonderie ran the quality gates), help the user move that recipe's commands into the gate recipes (`install`, `format-check`, `lint`, `test`, `mutation`, and `checks` for the others), with the evidence `test` and `mutation` must leave (see the product's `CONTRIBUTING.md`), remove the old recipe, then run the script again.
4. **Contract.** If the report shows `contract` lines (no `mise.toml`, no `justfile`), help the user add what is missing, without overwriting their files. Then run `just ci`: until the product's quality gates exist and pass, it fails and names the missing recipes. Tell the user this is expected, and recommend setting the gates up as the product's first change (see the `discover-product` skill). Never skip a gate on the user's behalf: skipping is the maintainer's decision, written with its reason in `.fonderie.json`.
5. **OpenSpec.** If there is no `openspec/` folder, initialise it inside the repository, with telemetry off (environment variable `DO_NOT_TRACK=1`) and no prompts:

    ```sh
    npx --yes @fission-ai/openspec@2 init --tools <tools> --scope project --no-animation
    ```

    `<tools>` lists the agents from the settings, comma-separated, with OpenSpec's names: `claude-code` is `claude`; `codex`, `cursor`, `github-copilot` and `opencode` keep their names. OpenSpec writes its skills to `.agents/skills/`, which most agents read directly; for Claude Code it adds symbolic links in `.claude/skills/`, or copies on Windows. Commit both. If the command fails (no network, for example), tell the user to run it themselves; never create `openspec/` by hand.
6. **Commit.** Commit everything, including `.fonderie.json` and the installed skills, after the user agrees.
    - **First adoption, default branch not protected yet**: commit on the default branch and push. If the repository is not on GitHub yet, offer to create it with the visibility from the settings, and only if the user agrees run `gh repo create <owner>/<name> --<public|private> --source . --push`.
    - **Otherwise** (an update, or the default branch is already protected): never commit to the default branch. Create a short-lived branch such as `chore/update-fonderie`, commit, push and open a pull request. A human decides the merge; merge only on their explicit go, once the checks pass.
7. **Protect the default branch** (only if rulesets are on). `rulesets.mjs apply` applies **every** file in `.github/rulesets/`, not only Fonderie's. Ask the user before doing it, and list in the question each file with the name of its ruleset and what it enforces (for `fonderie-main.json`: no deletion or force push, a pull request required, the `fonderie / just ci` and `fonderie / Secrets · gitleaks` checks required). Say that afterwards nobody can push to the default branch directly, only through pull requests. If they agree, run from the repository root:

    ```sh
    node <this skill's folder>/scripts/rulesets.mjs apply
    ```

    It uses the user's own GitHub CLI (`gh`), signed in with admin rights on the repository; if `gh` is missing or signed out, say so and stop this step. It creates or updates one ruleset per file and lists rulesets that exist on GitHub but in no file, without touching them. Fonderie's CI checks after each push to the default branch that GitHub still matches the files (job `Rulesets · drift`), and fails until they are applied:
    - on a first adoption, step 6 pushed before this step, so that first check has failed: once the rulesets are applied, re-run it (`gh run rerun <run id> --failed`, using the latest `Fonderie CI` run on the default branch from `gh run list`) and check that it passes;
    - when step 6 opened a pull request that changes `.github/rulesets/`, apply before the pull request is merged.
8. **Finish.** Remind the user that Renovate needs its GitHub app, installed once on their account (<https://github.com/apps/renovate>), to act on `renovate.json`. For a new product, the next step is the `discover-product` skill.

## Rules

- Never edit inside a Fonderie block by hand: the next run would overwrite it. Product rules go outside the block.
- To change something the script manages, change it in Fonderie, then update.
- If the script reports a broken block marker, stop and ask the user to fix it.
