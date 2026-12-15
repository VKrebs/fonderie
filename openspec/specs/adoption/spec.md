# adoption Specification

## Purpose

Brings Fonderie into a repository and keeps it up to date, so that the repository becomes a product whose quality gates run through Fonderie, without overwriting what the product owns.

## Requirements

### Requirement: Adoption makes `just ci` run the quality gates

Adopting or updating Fonderie SHALL install the gate runner and a managed block in the justfile that defines the `ci` recipe as running it.

#### Scenario: A new repository

- **GIVEN** an empty repository
- **WHEN** the maintainer adopts Fonderie
- **THEN** the justfile's Fonderie block defines a `ci` recipe that runs the quality gates
- **AND** the justfile has no `ci` recipe outside the block

#### Scenario: An update with no change to the gates

- **GIVEN** a product that adopted this version of Fonderie and declares its gate recipes
- **WHEN** the maintainer updates Fonderie to the same version
- **THEN** the justfile is unchanged

#### Scenario: An update keeps the gate settings

- **GIVEN** a product whose `.fonderie.json` has `"mutationMinimum": 80` and `"skippedGates": { "mutation": "documentation only, no code" }`
- **WHEN** the maintainer updates Fonderie
- **THEN** `.fonderie.json` still has `"mutationMinimum": 80` and the same `skippedGates`

### Requirement: An update stops at a product's own `ci` recipe

When the product's justfile has a `ci` recipe outside Fonderie's block, adopting or updating Fonderie SHALL stop without changing any file, with a message naming the gate recipes to create.

#### Scenario: A product adopted before this change

- **GIVEN** a product whose justfile has its own `ci` recipe running `cargo fmt --check` and `cargo test`
- **WHEN** the maintainer updates Fonderie
- **THEN** no file changes
- **AND** the update fails with "the justfile has its own ci recipe, which Fonderie now provides: move its commands into the recipes install, format-check, lint, test and mutation (and checks for the others), then remove it"

### Requirement: Adoption skips no gate

Adoption SHALL write no skipped gate, so a newly adopted product's `just ci` fails until its gate recipes exist and pass.

#### Scenario: Adoption writes no skipped gate

- **GIVEN** an empty repository
- **WHEN** the maintainer adopts Fonderie
- **THEN** `.fonderie.json` has no `skippedGates`

#### Scenario: The first `just ci` asks for the gate recipes

- **GIVEN** a repository that has just adopted Fonderie and has no gate recipe
- **WHEN** the maintainer runs `just ci`
- **THEN** `just ci` fails with "add an `install` recipe to the justfile" and the four messages asking for `format-check`, `lint`, `test` and `mutation`

### Requirement: Adoption installs no ADR index

Adopting or updating Fonderie SHALL NOT write an index of the ADRs: the ADR files, with their numbered titles and their status, are their own index. An index the product already has is the product's own file and SHALL be left unchanged.

#### Scenario: A new repository gets no ADR index

- **GIVEN** an empty repository
- **WHEN** the maintainer adopts Fonderie
- **THEN** `docs/adr/README.md` does not exist

#### Scenario: An update does not bring back a deleted ADR index

- **GIVEN** a product that adopted an earlier version of Fonderie, then deleted its `docs/adr/README.md`
- **WHEN** the maintainer updates Fonderie
- **THEN** `docs/adr/README.md` does not exist

#### Scenario: An update keeps the product's own ADR index

- **GIVEN** a product whose `docs/adr/README.md` contains "# Decisions of the example product"
- **WHEN** the maintainer updates Fonderie
- **THEN** `docs/adr/README.md` still contains exactly "# Decisions of the example product"
