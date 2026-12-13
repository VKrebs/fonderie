# Fonderie

Fonderie is an automated software factory that anyone can adopt. It turns a validated specification into software that is delivered, signed and measured. AI agents write code here, but they go through the same deterministic checks as a human.

Fonderie is stack-agnostic: it knows a product only through a small contract (declared toolchains and a `just ci` recipe). It is installed into any repository, new or existing: it provides the conventions, the agent skills and the CI wiring, but no application code, so each product chooses its own stack. Fonderie runs like a product itself.

## Status

Phase 0 — walking skeleton. Exit criterion: a small feature goes from an OpenSpec proposal to `main`, written by an agent, reviewed by the reviewer agents, with green CI.

## Repository layout

| Path | Purpose |
| --- | --- |
| `AGENTS.md` | Entry point for agents and humans |
| `CONTRIBUTING.md` | How we work |
| `docs/explanation/principles.md` | Scope and principles |
| `docs/` | Documentation (Diátaxis); `docs/adr/` holds the decisions that are expensive to reverse (MADR 4.0.0) |
| `.github/workflows/product-ci.yml` | Stack-agnostic reusable CI called by every product |
| `.github/workflows/ci.yml` | Fonderie's own CI: installs Fonderie into an empty example product and tests it (canary) |
| `.github/workflows/fonderie.yml`, `.fonderie.json`, `.github/rulesets/` | Fonderie adopted in itself, like any product, plus a ruleset requiring its canary |
| `skills/` | Agent skills published by Fonderie (Agent Skills format), including `adopt-fonderie` which installs Fonderie into a repository |
| `.claude/` | Claude Code adapter: the two reviewer subagents used by `peer-review` |
| `justfile`, `mise.toml` | Fonderie's own product contract: `just ci` checks its installed files, `just setup` installs its skills, `just canary` tests what it installs |

## Prerequisites

- Git and [mise](https://mise.jdx.dev/), which installs each product's toolchains, including Node.js for the skills CLI and OpenSpec
- Whatever the product's stack needs, once it is chosen

## Adopt Fonderie in a repository

Install Fonderie's skills with the skills CLI, then run the `adopt-fonderie` skill: see [`docs/how-to/adopt-fonderie.md`](docs/how-to/adopt-fonderie.md), which also covers updates.

## License

MIT, see `LICENSE`.
