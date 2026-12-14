---
status: accepted
date: 2026-12-14
decision-makers: [vkrebs]
---

# Products install everything Fonderie shares

## Context and Problem Statement

Products share CI logic, agent skills, agent adapters and conventions with Fonderie. Copying shared logic into every product by hand makes it drift, a project template only helps new repositories, and template updates conflict as soon as copied files diverge. A CI referenced from Fonderie's repository (a reusable workflow at `@main`) changes every product at once, with no pull request and no test on the product's side. How do products, new or existing, receive what Fonderie shares?

## Considered Options

* Install everything, the CI included, with the skills CLI and a deterministic script shipped in the `adopt-fonderie` skill
* Reference the CI as a reusable workflow, and install the rest
* A project template (Copier) that generates products and keeps factory-owned files in sync
* Products live inside the Fonderie repository

## Decision Outcome

Chosen option: "Install everything, the CI included", because it works the same for new and existing repositories, uses a single distribution channel, keeps everything Fonderie writes reproducible, and lets a change to Fonderie reach a product only through an update pull request whose CI already runs the new files, so the update is tested on that product before it is merged.

The files below are those of a product on GitHub, the forge Fonderie supports today. GitLab gets its own equivalents (its CI file, its branch protection, its merge request template) in the change that adds it; the kinds and how they evolve stay the same.

| Kind | Files | How it evolves |
| --- | --- | --- |
| Installed skills | Fonderie's skills and OpenSpec's, in each agent's skill folder, committed | `just update-fonderie` |
| Managed files | `.github/workflows/fonderie.yml` (the whole installed CI), `.github/fonderie/rulesets.mjs`, `.github/rulesets/fonderie-main.json`, `.github/pull_request_template.md`, the ADR template, the Claude Code reviewer adapters | Rewritten by the script on every run |
| Managed blocks | A marked block inside `AGENTS.md`, `CONTRIBUTING.md` and the `justfile` | Only the block is rewritten; the rest belongs to the product |
| Starters | `README.md`, `mise.toml`, `justfile`, editor and Git settings, `renovate.json`, product ADRs | Created if missing, then owned by the product |
| Never provided | Application code | Written by the product, starting with its first change |

`.fonderie.json` records the Fonderie commit the product was installed from (`fonderieCommit`, read from `skills-lock.json`), to become a release once Fonderie has releases. Fonderie pins the actions of the installed CI to commits and keeps them up to date; products tell Renovate to ignore `fonderie.yml`, which the next update would overwrite.

### Consequences

* Good, because Fonderie can be adopted by an existing repository, not only by new ones.
* Good, because nothing in Fonderie changes a product without a pull request in that product, tested by its own CI.
* Good, because the installed CI is readable in the product's repository and does not depend on Fonderie's repository at run time, and Fonderie's canary runs the very CI that products install.
* Good, because new capabilities can arrive later as optional parts of `adopt-fonderie`, enabled in `.fonderie.json`.
* Bad, because the block-based update is ours to maintain and simpler than a three-way merge: anything edited inside a managed block is overwritten.
* Bad, because every product holds a copy of the installed CI, and a fix reaches a product only when it updates Fonderie. The script keeps the copies identical, and `adopt-fonderie --check` shows a hand edit.
* Bad, because the script runs on the maintainer's machine; it is small, dependency-free and readable, but it is code.

## More Information

Why the other options were rejected:

* A reusable workflow at `@main` changed every product's CI with each merge in Fonderie. Pinning it to releases would need a release model before it is safe, and still leaves the CI unreadable from the product.
* A Copier template only helps new repositories and conflicts on update once copied files diverge.
* Products living inside the Fonderie repository would make adopters fork the factory together with their products, and visibility could not be chosen per product.

Releases remain useful for the skills and for telling maintainers how far behind their product is; how they work is decided in the change that introduces them.
