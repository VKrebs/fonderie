# Fonderie skills

Skills that Fonderie teaches coding agents, in the open [Agent Skills](https://agentskills.io/) format: one folder per skill, each with a `SKILL.md`. This folder is the source of truth for the vendor-neutral agent contract (see the principles in `docs/explanation/principles.md`).

## Install

Install them with the [skills CLI](https://github.com/vercel-labs/skills), then run `adopt-fonderie`: see [`docs/how-to/adopt-fonderie.md`](../docs/how-to/adopt-fonderie.md).

## Skills

| Skill | Use it when |
| --- | --- |
| [`discover-product`](discover-product/SKILL.md) | Starting a product: capture vision, users, scope and the domain glossary |
| [`specify`](specify/SKILL.md) | An idea for a change needs to become an agreed OpenSpec proposal |
| [`review-spec`](review-spec/SKILL.md) | A proposal is drafted and must be checked before tests are written |
| [`implement-change`](implement-change/SKILL.md) | An approved change must be built: tests first, human approval, then code |
| [`peer-review`](peer-review/SKILL.md) | A branch is ready for review, before the pull request |
| [`write-adr`](write-adr/SKILL.md) | A decision may deserve an ADR |
| [`adopt-fonderie`](adopt-fonderie/SKILL.md) | Installing Fonderie into a repository, or refreshing it after an update |

The workflow they form: `adopt-fonderie` and `discover-product` once, then for each change `specify` → `review-spec` → `implement-change` (which ends with `peer-review`), and `write-adr` whenever a decision qualifies.

## Acknowledgements

These skills are written from scratch, in our own words, but they owe a lot to the work of others, which we studied:

- [Matt Pocock's skills](https://github.com/mattpocock/skills) (MIT): grilling interviews, shared domain language, the criteria for an ADR, code review against the originating spec.
- [Superpowers](https://github.com/obra/superpowers) by Jesse Vincent (MIT): design refinement before code, test-driven development discipline, review for spec compliance then code quality, verification before completion.
- [Trail of Bits skills](https://github.com/trailofbits/skills) (CC BY-SA 4.0): security-focused review of code changes. Nothing is copied from them, because of the share-alike license.
- [Anthropic's skills](https://github.com/anthropics/skills) (Apache 2.0 for the examples): how to structure a skill.
- [OpenSpec](https://github.com/Fission-AI/OpenSpec) (MIT): the specification workflow our skills hand off to. Its own skills are installed alongside ours, not rewritten.
