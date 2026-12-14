# Architecture decision records

An ADR records an **architecturally significant decision**: one that shapes the structure, the interfaces, the dependencies or the quality attributes of Fonderie, and that is expensive to reverse. Principles live in `docs/explanation/principles.md`, ways of working in `CONTRIBUTING.md`, and the roadmap outside the repository.

## Convention

- Format: [MADR 4.0.0](https://adr.github.io/madr/), minimal template, with YAML front matter (`status`, `date`, `decision-makers`). Start from `adr-template.md`. Optional MADR sections (such as *More Information*) may be added when useful.
- Files: `NNNN-title-with-dashes.md` in this folder, numbered sequentially from 0001.
- Status values (MADR): `proposed`, `accepted`, `rejected`, `deprecated`, `superseded by ADR-NNNN`.
- Language and format: English, GitHub Flavored Markdown.
- **Just in time**: an ADR is written when the decision is made, in the pull request that implements it, not in advance.
- A decision is never edited silently: a new ADR supersedes it, and the old one gets `status: superseded by ADR-NNNN`.

## Index

| ADR | Decision | Status |
| --- | --- | --- |
| [0001](0001-products-integrate-through-mise-and-just-ci.md) | Products integrate through `mise.toml` and a `just ci` recipe | accepted |
| [0002](0002-share-by-reference-install-the-rest.md) | Share by reference, install the rest | superseded by ADR-0004 |
| [0003](0003-spec-anchored-development-with-openspec.md) | Spec-anchored development with OpenSpec | accepted |
| [0004](0004-products-install-everything-including-the-ci.md) | Products install everything Fonderie shares, the CI included | accepted |
