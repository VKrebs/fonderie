# Fonderie

Fonderie is an automated software factory that anyone can adopt. It turns a validated specification into software that is delivered, signed and measured. AI agents write code here, but they go through the same deterministic checks as a human.

Fonderie is stack-agnostic: it knows a product only through a small contract (declared toolchains and one justfile recipe per quality gate), and checks from the evidence they leave that its formatter, linter, tests and mutation testing really ran. It is installed into any repository, new or existing: it provides the conventions, the agent skills and the CI wiring, but no application code, so each product chooses its own stack. Fonderie runs like a product itself.

## Status

Early development, no release yet: GitHub and Claude Code are supported today. What Fonderie aims for, and what it leaves out, is in [`docs/product/vision.md`](docs/product/vision.md).

## Repository layout

| Path | Purpose |
| --- | --- |
| `AGENTS.md` | Entry point for agents and humans |
| `CONTRIBUTING.md` | How we work |
| `docs/explanation/principles.md` | Scope and principles |
| `docs/` | Documentation (Diátaxis); `docs/adr/` holds the decisions that are expensive to reverse (MADR 4.0.0) |
| `.github/workflows/ci.yml` | Fonderie's own CI: installs Fonderie into an empty example product and runs the installed CI on it (canary) |
| `.github/workflows/fonderie.yml`, `.github/fonderie/`, `.fonderie.json`, `.github/rulesets/` | Fonderie adopted in itself, like any product, plus a ruleset requiring its canary |
| `skills/` | Agent skills published by Fonderie (Agent Skills format), including `adopt-fonderie` which installs Fonderie into a repository |
| `.claude/` | Claude Code adapter: the reviewer subagents used by `peer-review` (security, quality, combined) |
| `justfile`, `mise.toml` | Fonderie's own product contract: `just ci` runs its quality gates and checks its installed files, `just setup` installs its skills, `just canary` tests what it installs |
| `tests/`, `tools/`, `package.json` | Tests of the shipped scripts, Fonderie's own mutation recipe, and the development tools its quality gates run (never shipped to products) |

## Prerequisites

- Git and [mise](https://mise.jdx.dev/), which installs each product's toolchains, including Node.js for the skills CLI and OpenSpec
- Whatever the product's stack needs, once it is chosen

## Adopt Fonderie in a repository

Install Fonderie's skills with the skills CLI, then run the `adopt-fonderie` skill: see [`docs/how-to/adopt-fonderie.md`](docs/how-to/adopt-fonderie.md), which also covers updates.

## License

MIT, see `LICENSE`.
