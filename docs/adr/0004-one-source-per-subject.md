---
status: accepted
date: 2026-12-15
decision-makers: [vkrebs]
---

# One source per subject, which other documents link to

## Context and Problem Statement

Fonderie's rules were restated in many documents: the quality gates in about ten, the license rule in six. A change had to edit every copy, and copies that were missed drifted until they contradicted each other. Products only get what travels with a release (the managed blocks, the starter files, the skills), not Fonderie's `docs/` or specifications. Where should each subject be written, and how do other documents refer to it?

## Considered Options

* One source per subject, travelling with the release when products need it; other documents link to it or name it
* Restate the rules where they are used, and keep the copies in sync by review
* Generate the copies from one source with a script

## Decision Outcome

Chosen option: "One source per subject", because a change then edits one place, and nothing can contradict a rule that is written once. The sources are the specifications for behaviour, the ADRs for decisions, `docs/product/` for the vision and the terms, `CONTRIBUTING.md` for the ways of working, each skill for the procedure of its step, and the `adopt-fonderie` skill for what Fonderie installs and the product contract. The rule is written in the CONTRIBUTING block, so products follow it too.

### Consequences

* Good, because a change to a rule edits one file, and a reviewer checks one place.
* Good, because what a product reads matches the release it adopted, never Fonderie's default branch.
* Bad, because an agent follows a rule it must look up a little less reliably than one written in its skill; skills mitigate it by requiring `CONTRIBUTING.md` to be read and by naming the section.
* Bad, because the skills assume an adopted product: a skill used alone, without Fonderie's `CONTRIBUTING.md` and sibling skills, misses the rules it points to.
* Bad, because readers follow more links, and some pages (the tutorial, the explanations) go until a need for them shows up.

## More Information

Two restatements stay on purpose: the AGENTS block's "Rules agents must not break", a one-line summary of the rules whose breach does damage, and the comments of starter files (`mise.toml`, justfile), which state the rule that applies where the product edits them. Syncing copies by review is what failed before this decision; generating them would add a build step to Markdown for little gain over a link.
