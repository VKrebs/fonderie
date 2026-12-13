---
name: adopt-fonderie
description: Sets up Fonderie in a repository, or refreshes it after an update. Writes the conventions, the agent adapters and the CI wiring with a deterministic script, then initialises OpenSpec. Use when the user wants to adopt Fonderie in a new or existing repository, or to refresh Fonderie's files after updating the skills.
license: MIT
---

# Adopt Fonderie

Fonderie is installed, not copied by hand: this skill's script writes every file Fonderie provides, the same way each time. Never write or edit those files yourself; run the script.

## What the script manages

| Kind | Files | On every run |
| --- | --- | --- |
| Managed | `.github/workflows/fonderie.yml`, `docs/adr/adr-template.md`, and for Claude Code `.claude/agents/*-reviewer.md` | Overwritten from Fonderie |
| Managed block | A marked block inside `AGENTS.md` and `CONTRIBUTING.md` | Only the block is replaced; the rest of the file belongs to the product |
| Starter | `README.md`, `CLAUDE.md` (Claude Code only), `mise.toml`, `justfile`, `.editorconfig`, `.gitattributes`, `.gitignore`, `renovate.json`, `docs/adr/README.md`, the product's first ADR (inherit Fonderie's decisions; skipped if the repository already has ADRs) | Created only if missing, then owned by the product |
| Settings | `.fonderie.json` | Stores the answers, so later runs need no questions |

## Steps

1. Make sure you are at the root of a Git repository.
2. **Settings.** If `.fonderie.json` exists, this is an update: skip to step 3. Otherwise ask the user, in one round, with a recommended answer for each:
    - product name;
    - one sentence describing the product;
    - repository visibility: `public` (recommended: free GitHub features such as artifact attestations) or `private`;
    - the agents the skills were installed for: `claude-code`, `codex`, `cursor`, `github-copilot`, `opencode`;
    - the Fonderie version to call: `main` until v1, then a release tag.
3. **Run the script** from the repository root, with the path of this skill's folder:

    ```sh
    node <this skill's folder>/scripts/sync.mjs --name "<name>" --description "<sentence>" --visibility <public|private> --agents <a,b> --fonderie-ref <ref>
    ```

    On an update, run it with no arguments. Show the user its report: `created`, `updated`, `block updated`, `unchanged`, `kept`, `skipped`.
4. **Contract.** If the report shows `contract` lines (no `mise.toml`, no `justfile`, no `ci` recipe), help the user add what is missing, without overwriting their files.
5. **OpenSpec.** If there is no `openspec/` folder, run `npx @fission-ai/openspec@latest init`.
6. **Finish.** Suggest committing everything, including `.fonderie.json` and the installed skills. For a new product, the next step is the `discover-product` skill.

## Rules

- Never edit inside a Fonderie block by hand: the next run would overwrite it. Product rules go outside the block.
- To change something the script manages, change it in Fonderie, then update.
- If the script reports a broken block marker, stop and ask the user to fix it.
