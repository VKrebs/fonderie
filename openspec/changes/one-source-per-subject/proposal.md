# Proposal

## Why

The same rules are restated in many documents, and the copies drift. The change `require-product-quality-gates` had to update about ten documents saying the same thing (#26), and some copies already disagree: the `write-adr` skill forbids editing an accepted ADR while `docs/adr/README.md` allows it, and the AGENTS block and `skills/README.md` describe `adopt-fonderie` differently. Some copies also point products at files they do not have, such as `write-adr`'s "principles document". The more places restate a rule, the more a change must edit and the more it can miss.

## What Changes

- **One source per subject** (ADR-0004): the specifications for behaviour, the ADRs for decisions, `docs/product/` for the vision and the terms, `CONTRIBUTING.md` for the ways of working, each skill for the procedure of its step, and in Fonderie the `adopt-fonderie` skill for what Fonderie installs. Other documents link to the source instead of restating it. The rule is written in the CONTRIBUTING block, so every product gets it.
- **The product contract** gets one source that travels with each release: a reference in the `adopt-fonderie` skill (`references/product-contract.md`): `mise.toml`, the gate recipes and their evidence, `.fonderie.json`, the installed CI, the sync script and rulesets. CONTRIBUTING's quality gates section keeps only the ways of working, and the starter justfile points to the reference instead of listing the recipes.
- **Skills point to CONTRIBUTING** for rules (licenses, mutation minimum, approved tests) instead of restating them. CONTRIBUTING drops the reviewer counts, which `peer-review` holds, and its link to Fonderie's skill list; the AGENTS block replaces its skills table with a pointer to the workflow. Its "Rules agents must not break" stay, as the one summary allowed in an entry point.
- **Adoption installs no ADR index**: the ADR files, with their numbered titles and their status in the front matter, are their own index. `write-adr` becomes the only source for ADR conventions and no longer updates an index. The exception that let Fonderie rewrite accepted ADRs before its first release goes.
- **Removed from Fonderie's documentation**: `docs/explanation/` (principles and architecture: their content is in the vision and the ADRs, and two principles become vision constraints), `docs/reference/product-contract.md`, the tutorial, the how-to (its install steps move to the README), `docs/README.md`, `docs/adr/README.md`.
- **Nothing specific to Fonderie ships to products**: the reviewer agents no longer mention Fonderie's `skills/` path, and the `fonderieItself` setting is documented in Fonderie's own CONTRIBUTING only.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `adoption`: adopting Fonderie no longer installs an ADR index.

## Impact

- Installed in products: the CONTRIBUTING and AGENTS blocks, the pull request template, the ADR template, the reviewer agents, the starter justfile and `mise.toml`; `docs/adr/README.md` is no longer installed.
- `skills/`: `adopt-fonderie` (script, skill, new reference), `discover-product`, `implement-change`, `peer-review`, `write-adr`, `skills/README.md`.
- Fonderie's own documentation: `README.md`, `CONTRIBUTING.md`, `AGENTS.md`, `docs/product/vision.md`, `docs/adr/`.
- Existing products: on their next update they get the shorter blocks and skills. Their own `docs/adr/README.md` stays, since the product owns it, but `write-adr` no longer maintains it: the maintainer may delete it.
- Out of scope: an automated check for duplicated text; installing Fonderie's own skills the way products do (#28); removing the `canary` input from the installed workflow (#29).
