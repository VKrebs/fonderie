# Principles and scope

This page states what Fonderie is for and the principles every design choice must respect. It changes through ordinary pull requests. Decisions that are expensive to reverse are recorded separately, as ADRs in `docs/adr/`.

## Scope

Fonderie is an open source software factory that anyone can adopt: it turns a validated specification into software that is delivered, signed and measured, with AI agents writing code under the same checks as humans. Its problem, users, scope and non-goals are in the product vision (`docs/product/vision.md`), and its terms in the glossary (`docs/product/glossary.md`).

Its users are individuals and teams, so nothing assumes a single user: identities, roles and everything expressed as code.

## Principles

1. **Deterministic foundation, agents on top.** Every check that gates a merge is deterministic and calls no model, so it is reproducible and independent of any vendor's availability or quotas. Agents open pull requests; a human decides every merge, and an agent merges only on that human's explicit go.
2. **Vendor-neutral agents.** Agents work through a neutral contract: `AGENTS.md`, `CONTRIBUTING.md`, the specifications and Fonderie's skills in the open Agent Skills format. Tool-specific files (today `.claude/` for Claude Code) are thin adapters. Which agent is used, and where it runs, is configuration.
3. **Open source first.** Components use OSI-approved licenses; packages that only ship data may also use CC0 or CC-BY-4.0. A proprietary service is acceptable only when it is free, replaceable and has no good open source alternative. No BSL or SSPL.
4. **Every component is replaceable.** Components meet at standard interfaces (OCI images, OpenAPI, OpenTelemetry, Markdown, Git). Changing or removing a component, experimental or not, should touch one place.
5. **Stack- and forge-agnostic.** The factory knows products only through a contract, never through their technology (ADR-0001). What is specific to one forge (GitHub, GitLab) is kept apart from the rest, so a product can live on either.
6. **Everything as code.** Infrastructure, repository settings, policies and agent definitions are versioned and reviewed like code.
7. **Knowledge hierarchy.** Specifications (what) and ADRs (why) are authoritative. Documentation and wikis (how things are done today) are derived and never authoritative.
8. **Measured reliability.** Progress is measured with the four DORA metrics, and artefacts aim for SLSA level 2.
9. **Fonderie runs like a product.** It uses everything it provides, including its own CI, specifications and reviewer agents. It is released so that maintainers choose when to update; how releases work is decided in the change that introduces them.
10. **Decide just in time.** Decisions are recorded when they are made, in the pull request that implements them.
11. **English and Markdown.** Everything is written in English, in GitHub Flavored Markdown.
