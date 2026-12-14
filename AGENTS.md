# AGENTS.md — Fonderie

Fonderie is an automated software factory that anyone can adopt. It is installed into any repository and turns a validated specification into software that is delivered, signed and measured.

<!-- fonderie:begin (managed by Fonderie, do not edit inside this block) -->

Entry point for any agent (and any human) working in this repository. This block is maintained by [Fonderie](https://github.com/vkrebs/fonderie) through the `adopt-fonderie` skill: add product-specific rules outside it.

## Read before working

| Document | Why |
| --- | --- |
| `CONTRIBUTING.md` | How we work: specify, tests first, implement, review, merge |
| `openspec/` | What the product must do |
| `docs/adr/` | Product decisions that are expensive to reverse (Fonderie's own ADRs apply too) |

## Skills

Installed from Fonderie with the skills CLI. Use them by name. Do not improvise a step that has a skill.

| Skill | Use it when |
| --- | --- |
| `discover-product` | Starting a product: capture vision, users, scope and the domain glossary |
| `specify` | An idea for a change needs to become an agreed OpenSpec proposal |
| `review-spec` | A proposal is drafted and must be checked before tests are written |
| `implement-change` | An approved change must be built: tests first, human approval, then code |
| `peer-review` | A branch is ready for review, before the pull request |
| `write-adr` | A decision may deserve an ADR |
| `adopt-fonderie` | Refreshing Fonderie's files after an update |

## Rules agents must not break

- After writing the tests for a change, **stop and wait** for human approval before implementing.
- **Never merge on your own initiative.** Open a pull request; a human decides the merge. Merge only on the human's explicit go for that pull request, once its checks pass.
- **Never change a specification** to match the code without human approval. Specifications and ADRs are authoritative; docs and wikis are derived.
- **Never commit a secret**, not even in a test.
- Name and justify every new dependency in the pull request.
- **Share what others need to know.** Something learned about working in this repository (a pitfall, a safe order of steps) goes into its documentation through a pull request, or into Fonderie when it concerns Fonderie, not only into an agent's memory.

<!-- fonderie:end -->

## Fonderie-specific rules

Fonderie adopts itself: the block above is the one every product gets. This section adds what is specific to the factory.

- **What this repository is**: the skills (`skills/`, including `adopt-fonderie`, which installs Fonderie into a repository), the CI it installs in every product (`skills/adopt-fonderie/assets/github/workflows/fonderie.yml`), the reviewer adapters it installs (`skills/adopt-fonderie/assets/`) and the documentation.
- **Read also** `docs/explanation/principles.md`: every change must respect the principles.
- **Skills come from `skills/`**, not from the skills CLI's copy of a release: run `just setup` after changing one.
- **Never hand-edit a file that `adopt-fonderie` manages** in this repository either (the blocks above, `.github/workflows/fonderie.yml`, `.github/fonderie/`, `.github/pull_request_template.md`, `.github/rulesets/fonderie-main.json`, `.claude/agents/`, `docs/adr/adr-template.md`). Change the asset, then run `just adopt-self`.
