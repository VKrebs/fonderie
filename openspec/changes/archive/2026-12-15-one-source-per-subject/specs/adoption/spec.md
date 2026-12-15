# Spec Delta

## ADDED Requirements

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
