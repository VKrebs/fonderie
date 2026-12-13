---
status: accepted
date: 2026-12-10
decision-makers: [vkrebs]
---

# Spec-anchored development with OpenSpec

## Context and Problem Statement

When agents write the code, the specification is what humans review and what stays true over time. Reviewing intent is faster and more reliable than reviewing an implementation. How do we capture and maintain intent?

## Considered Options

* Spec-anchored development with OpenSpec: changes as deltas (ADDED / MODIFIED / REMOVED) against living specifications, archived once merged
* GitHub Spec Kit
* No spec framework: `AGENTS.md` and issues only
* Spec-as-source: code fully regenerated from specifications

## Decision Outcome

Chosen option: "Spec-anchored development with OpenSpec", because it is lightweight and tool-agnostic, and its deltas fit pull request review on long-lived products.

### Consequences

* Good, because intent is reviewed before any code, and tests derived from the scenarios are approved before the implementation.
* Good, because the specifications are plain Markdown, so the tool can be replaced without losing them.
* Bad, because keeping the main specification current requires discipline (archiving every change).
* Bad, because the tooling is young and its format may change.

## More Information

Why the other options were rejected: Spec Kit is heavier and suited to greenfield work; spec-as-source is not mature enough yet.
