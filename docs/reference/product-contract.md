# Product contract and installed files

## The contract (ADR-0001)

Fonderie's CI knows a product only through this contract, whatever its stack:

| Element | Requirement |
| --- | --- |
| `mise.toml` | Declares the product's tools and their versions |
| Native toolchain files | Allowed when the ecosystem has one (for example `rust-toolchain.toml`) |
| `justfile` | Exposes a `ci` recipe that runs every check |
| `.github/workflows/fonderie.yml` | Calls `vkrebs/fonderie/.github/workflows/product-ci.yml@<version>` |

The reusable workflow installs mise, runs `mise install`, then `mise exec -- just ci`, and scans the Git history with gitleaks.

## Settings: `.fonderie.json`

| Key | Purpose | Default |
| --- | --- | --- |
| `name` | Product name | required |
| `description` | One sentence describing the product | empty |
| `visibility` | Intended repository visibility on GitHub: `public` or `private`. Informational for now: it guides the repository creation | `public` |
| `agents` | Agents the skills are installed for: `claude-code`, `codex`, `cursor`, `github-copilot`, `opencode` | `claude-code` |
| `fonderieRef` | Fonderie version whose workflow the product calls | `main` (until v1) |

## Installed files (ADR-0002)

The files `adopt-fonderie` writes, and what happens to each on later runs, are listed in the skill itself: [`skills/adopt-fonderie/SKILL.md`](../../skills/adopt-fonderie/SKILL.md#what-the-script-manages). The skill is the source of truth because it travels with the script into every product.

The starter `justfile` has a `ci` recipe with no checks yet and an `update-fonderie` recipe. The starter `mise.toml` declares just and Node.

## The sync script

`skills/adopt-fonderie/scripts/sync.mjs`, run by the skill. Node only, no dependencies.

| Option | Effect |
| --- | --- |
| `--name`, `--description`, `--visibility`, `--agents`, `--fonderie-ref` | Settings, stored in `.fonderie.json` (needed on the first run only) |
| `--target <dir>` | Repository to install into (default: current folder) |
| `--check` | Writes nothing; exits with code 1 if a managed file or block is out of date |
