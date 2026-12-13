---
name: review-spec
description: Reviews an OpenSpec change before any test or code is written, checking that its requirements and scenarios are testable, unambiguous and complete. Use after a proposal is drafted, or when the user asks whether a specification is ready.
license: MIT
---

# Review a specification

Tests are written from the scenarios, so every weakness in a scenario becomes a weak test. Review the change as a tester who has to write those tests without asking anyone.

## Steps

1. Read the change in `openspec/changes/<id>/`, the specifications it modifies, `docs/product/glossary.md` and the related ADRs.
2. Run `openspec validate <id>` when the CLI is available, and report its errors.
3. Go through the checklist below.
4. Report your findings, then a verdict: **ready** or **needs changes**.

## Checklist

- **Coverage**: every requirement has at least one scenario, and every scenario belongs to a requirement.
- **One behaviour per scenario**: a single trigger and an observable outcome. Split scenarios that test several things.
- **Concrete**: real example values, no "some", "valid", "appropriate" or "etc." left to interpretation.
- **Testable**: the outcome can be checked from outside (a response, a stored state, a visible message, an emitted event).
- **Unhappy paths**: errors, limits, permissions and unavailable dependencies are specified, not only the happy path.
- **No implementation leak**: no tables, classes or frameworks unless they are part of an external contract.
- **Consistent**: the terms match the glossary; nothing contradicts existing specifications or ADRs; ADDED / MODIFIED / REMOVED are used correctly.
- **Decisions recorded**: a decision that passes the ADR test (a stack choice, for example) has a `proposed` ADR in the same change, and no decision is justified by another that has not been made.
- **Measurable non-functional needs**: "fast" becomes a number with a unit and a percentile.
- **Right size**: one capability and a few days of work at most. Propose a split otherwise.

## Output format

For each finding, most severe first: severity (blocking, major, minor), location (file and requirement or scenario), problem, and a suggested rewrite. If you find nothing, say so and list what you checked. Do not invent findings.

A finding that the user decides not to fix now, but that a later change must handle (for example "a future change must MODIFY this requirement"), is written into the change's `proposal.md` under a "Notes for later changes" heading. A finding that lives only in the conversation is lost.
