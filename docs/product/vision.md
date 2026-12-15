# Fonderie product vision

Fonderie is an engineering system around AI agents. It is adopted by a product, new or existing, and turns a validated specification into software that is delivered, signed and measured, with agents and humans going through the same quality gates. The words in this page are defined in the [glossary](glossary.md).

## Problem

Agents write code quickly, but nothing makes that code go through a shared, repeatable path from agreed intent to merge. Each repository handles it its own way: a CI written by hand, conventions copied by hand, informal review, and no record of what was asked for. The quality of agent-written code ("vibe coding") then depends on the person and the day.

Fonderie gives every product the same engineering system: quality gates that are easy to enforce, and a workflow that reduces friction instead of adding it, so that changes written by agents reach the quality of reviewed engineering work.

## Users and roles

Fonderie is open source. Its users are individuals and teams who build products with agents. Its author is the first of them; the design assumes several users and teams from the start.

| Role | Who | May |
| --- | --- | --- |
| **Maintainer** | Always a human | Adopt and update Fonderie in a product, choose which paid forge features to use, approve specifications and tests, decide every merge |
| **Contributor** | A human or an agent | Propose changes: draft specifications, write tests and code, open pull requests. Merge only on the maintainer's explicit go for that pull request |

An agent is never a maintainer. Reviewers are agents that advise contributors and maintainers; they hold no role of their own.

## Outcomes

1. Every merged change traces back to an approved specification and approved tests.
2. A repository, new or existing, gets the whole workflow by adopting Fonderie. Its installed CI stays red until its quality gates are set up, which is its first change.
3. A maintainer adopts a chosen release of Fonderie, then updates to a newer one through a single pull request tested by the product's own CI. Nothing in Fonderie changes a product without such a pull request.
4. Contributors, human or agent, go through the same quality gates.

How we notice:

- First signal: an agent takes a small change from proposal to the default branch, reviewed by the reviewers, with a green installed CI, in Fonderie itself and in another product.
- Later: the four DORA metrics, measured per product.
- Time to adopt Fonderie: to be measured, target still open.

## Scope

### In scope

- **Workflow and conventions**: specify, tests first, implement, review, merge, written for humans and agents alike.
- **Skills** for every step of the workflow.
- **Installed CI** that runs the product contract and the quality gates: formatter, linter, tests, mutation testing, secret scanning. Fonderie checks from their evidence that the gates ran, and mutation testing applies its minimum to the code each pull request changes.
- **Branch protection** as code, applied to the product's default branch.
- **Reviewers**: security and quality, each with a fresh context.
- **Adopt and update**, in new and existing repositories.
- **Releases** of Fonderie, so that maintainers choose when to update.
- **Forges**: GitHub today, GitLab next.
- **Agents**: Claude Code today; the goal is to support every agent Fonderie lists (Codex, Cursor, GitHub Copilot, OpenCode).

### Later

No dates; each arrives when a product needs it.

- A wiki for agents
- A check of the licences of a product's dependencies
- A scheduled scan of a product's dependencies for known vulnerabilities
- A check that every scenario of the specifications is tested
- Observability
- DORA measurement
- Signed artefacts (SLSA level 2)
- Deployment

### Non-goals

- **No application code.** Each product chooses its own stack and writes its own code.
- **No stack-specific quality gates** until several products share a stack.
- **No hosted service.** Fonderie lives in the product's repository and runs in its forge's CI.
- **No merge without a maintainer.** Fonderie automates the path to a merge, never the decision.

## Constraints

- **Deterministic merge gate.** Every quality gate is an ordinary program that gives the same result for the same input; none calls an AI model. Reviewers advise but never block a merge. The merge gate is therefore reproducible, costs no model usage, and does not depend on a vendor's availability or quotas.
- **Stack-agnostic.** Fonderie knows a product only through the product contract.
- **Forge-neutral.** GitHub and GitLab are both target forges; what is specific to one forge is kept apart from the rest.
- **Agent-neutral.** Agents work through a neutral contract (instructions, specifications and skills in open formats); what is specific to one agent is a thin adapter.
- **Every component is replaceable.** Components meet at standard interfaces (OCI images, OpenAPI, OpenTelemetry, Markdown, Git), so changing or removing one touches one place.
- **Fonderie runs like a product.** It adopts itself and uses everything it provides: its installed CI, specifications and reviewers.
- **Platforms.** Maintainers and contributors work on Windows, macOS or Linux.
- **Budget.** Everything works on the forges' free tiers. Paid forge features (for example branch protection on a private GitHub repository) are optional, chosen by the maintainer when adopting.
- **Privacy.** Fonderie collects no data about the products and people that use it, and turns off the telemetry of the tools it runs.
- **Licenses.** Components are under OSI-approved licenses; packages that only ship data may also use CC0 or CC-BY-4.0. No BSL or SSPL. A proprietary service is acceptable only when it is free, replaceable and has no good open source alternative.
- **Everything as code.** Forge settings, policies and agent definitions are versioned and reviewed like code.
- **English and Markdown.** Everything is written in English, in GitHub Flavored Markdown.

## Open questions

- What is the target time for a maintainer to adopt Fonderie?
- How do releases work: version numbering, release channels, signing, and how a maintainer learns that their product is behind?
- How does branch protection map onto GitLab (protected branches, approval rules), and which of those features are free on each forge?
- What does "supporting" an agent mean: the skills only, or also its reviewer adapters and anything else Claude Code gets today?
- What do open source adopters need that a single author does not (distribution, documentation, support), and what in Fonderie must change for it?
