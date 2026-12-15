# Design

## Context

Fonderie's documentation has two audiences that see different files. Products get what travels with a release: the managed blocks and files, the starter files and the skills. Only Fonderie's repository has `docs/` and `openspec/specs/`, at its default branch. A source that products need must therefore travel with the release: a link from a product to Fonderie's default branch describes a release the product may not have adopted.

## Goals / Non-Goals

**Goals:**

- Each subject has one source; every other mention is a link, or names the source.
- Every rule and fact that remains has a home; nothing a product relies on is lost.
- Nothing that ships to products mentions Fonderie's own repository layout or settings.

**Non-Goals:**

- Rewording rules: content moves or goes, its meaning stays.
- A tool that detects duplicated text.

## Decisions

### Where each subject lives

| Subject | Source | Was also in |
| --- | --- | --- |
| Behaviour of the scripts | `openspec/specs/` | `docs/reference/product-contract.md` (edge cases) |
| Decisions | `docs/adr/` | `docs/explanation/architecture.md` |
| Vision, scope, constraints | `docs/product/vision.md` | `docs/explanation/principles.md` |
| Ways of working | CONTRIBUTING block | `implement-change`, `peer-review`, the pull request template, the tutorial |
| Procedure of a step | its skill | CONTRIBUTING (reviewer counts), the tutorial, the how-to |
| ADR conventions | `write-adr` | `docs/adr/README.md` |
| Product contract (`mise.toml`, recipes, evidence, settings, installed CI, sync script, rulesets) | `skills/adopt-fonderie/references/product-contract.md` | CONTRIBUTING, `product-contract.md`, the starter justfile, `discover-product`, `adopt-fonderie`, the how-to, the tutorial |
| What Fonderie installs | `adopt-fonderie` skill | AGENTS "Fonderie-specific rules" |
| Which skill for which step | CONTRIBUTING workflow (and each skill's `description`) | AGENTS skills table, `skills/README.md` |

### The product contract lives in the skill, not in CONTRIBUTING

CONTRIBUTING is read by every contributor for ways of working; the recipe table matters once, when a product sets up its stack, and `just ci` names any missing recipe. A reference file in the `adopt-fonderie` skill travels with the release, sits next to the script that installs the contract, and is loaded by an agent only when needed. Documents name it ("the `adopt-fonderie` skill, `references/product-contract.md`") rather than link a path, since skills are installed in different folders in Fonderie and in products (#28).

### Principles become vision constraints

Six of the eleven principles restate a vision constraint, and three more are already covered (measured reliability by the vision's "Later", knowledge hierarchy by this change's rule, just in time by `write-adr` and CONTRIBUTING). "Every component is replaceable" and "Fonderie runs like a product" become vision constraints, and `principles.md` goes. Products never had a principles document, so `write-adr` now sends a constraint to the vision.

### Allowed restatements

- The AGENTS block's "Rules agents must not break": an entry point may summarise the rules whose breach does damage, one line each.
- Starter files (`mise.toml`, justfile) may state the one rule that applies where they are edited, since the product owns them after adoption.
- An archived OpenSpec change is a record of its time, not a source.

## Risks / Trade-offs

- An agent follows a rule written inline more reliably than one it must look up → the skills already require reading `CONTRIBUTING.md` before acting, and each pointer names the section.
- Existing products keep a `docs/adr/README.md` that no longer gets updated → the pull request says the maintainer may delete it; Fonderie never deletes a file the product owns.
- Fewer pages for newcomers (no tutorial) → the CONTRIBUTING workflow and the skills carry the steps; a tutorial can come back if a need shows up.
