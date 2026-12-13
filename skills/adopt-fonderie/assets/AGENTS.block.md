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
- **Never merge.** Open a pull request; a human merges.
- **Never change a specification** to match the code without human approval. Specifications and ADRs are authoritative; docs and wikis are derived.
- **Never commit a secret**, not even in a test.
- Name and justify every new dependency in the pull request.
