# Fonderie skills

Skills that Fonderie teaches coding agents, in the open [Agent Skills](https://agentskills.io/) format: one folder per skill, each with a `SKILL.md`. This folder is the source of truth for the vendor-neutral agent contract. Each skill says when to use it in its `description`; the workflow in [`CONTRIBUTING.md`](../CONTRIBUTING.md) says which one each step needs.

## Install

Install them with the [skills CLI](https://github.com/vercel-labs/skills), then run `adopt-fonderie`: see the [README](../README.md#adopt-fonderie-in-a-repository).

## Acknowledgements

These skills are written from scratch, in our own words, but they owe a lot to the work of others, which we studied:

- [Matt Pocock's skills](https://github.com/mattpocock/skills) (MIT): grilling interviews, shared domain language, the criteria for an ADR, code review against the originating spec.
- [Superpowers](https://github.com/obra/superpowers) by Jesse Vincent (MIT): design refinement before code, test-driven development discipline, review for spec compliance then code quality, verification before completion.
- [Trail of Bits skills](https://github.com/trailofbits/skills) (CC BY-SA 4.0): security-focused review of code changes. Nothing is copied from them, because of the share-alike license.
- [Anthropic's skills](https://github.com/anthropics/skills) (Apache 2.0 for the examples): how to structure a skill.
- [OpenSpec](https://github.com/Fission-AI/OpenSpec) (MIT): the specification workflow our skills hand off to. Its own skills are installed alongside ours, not rewritten.
