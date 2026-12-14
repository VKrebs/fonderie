---
status: superseded by ADR-0004
date: 2026-12-10
decision-makers: [vkrebs]
---

# Share by reference, install the rest

## Context and Problem Statement

Products share CI logic, agent skills, agent adapters and conventions with Fonderie. Copying shared logic into every product makes it drift, a project template only helps new repositories, and template updates conflict as soon as copied files diverge. How do products, new or existing, receive what Fonderie shares?

## Considered Options

* Reference what can be referenced; install the rest with the skills CLI and a deterministic setup script shipped in the `adopt-fonderie` skill
* A project template (Copier) that generates products and keeps factory-owned files in sync
* Products live inside the Fonderie repository

## Decision Outcome

Chosen option: "Reference what can be referenced; install the rest with the skills CLI and a deterministic setup script shipped in the `adopt-fonderie` skill", because it works the same for new and existing repositories, uses a single distribution channel, and keeps everything Fonderie writes reproducible.

| Kind | Files | How it evolves |
| --- | --- | --- |
| Referenced | Reusable workflow (`product-ci.yml@<version>`) | The product bumps the version in `.fonderie.json` and reruns the script |
| Installed skills | Fonderie's skills and OpenSpec's, in each agent's skill folder, committed | `npx skills update`, `openspec update` |
| Managed files | `.github/workflows/fonderie.yml`, the ADR template, the Claude Code reviewer adapters | Rewritten by the script on every run |
| Managed blocks | A marked block inside `AGENTS.md` and `CONTRIBUTING.md` | Only the block is rewritten; the rest belongs to the product |
| Starters | `README.md`, `mise.toml`, `justfile`, editor and Git settings, `renovate.json`, product ADRs | Created if missing, then owned by the product |
| Never provided | Application code | Written by the product, starting with its first change |

### Consequences

* Good, because Fonderie can be adopted by an existing repository, not only by new ones.
* Good, because one tool (the skills CLI) distributes everything, and the script writes the same files every time.
* Good, because new capabilities (CI checks per stack, wiki generation and interconnection, observability) can arrive later as optional parts of `adopt-fonderie`, enabled in `.fonderie.json`.
* Bad, because the block-based update is ours to maintain and simpler than a three-way merge: anything edited inside a managed block is overwritten.
* Bad, because the setup script runs on the user's machine; it is small, dependency-free and readable, but it is code.

## More Information

Products living inside the Fonderie repository were rejected because adopters would have to fork the factory together with its products, and visibility could not be chosen per product.
