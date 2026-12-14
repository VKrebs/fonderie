---
status: accepted
date: @@TODAY@@
decision-makers: [product maintainers]
---

# Inherit Fonderie's decisions

## Context and Problem Statement

This product uses Fonderie, which holds the shared decisions (product contract, CI, agents, way of working). Which decisions does this product have to record itself?

## Considered Options

* Inherit Fonderie's ADRs and record only product-specific decisions here
* Copy all of Fonderie's ADRs into this repository

## Decision Outcome

Chosen option: "Inherit Fonderie's ADRs and record only product-specific decisions here", because the shared decisions then have a single source (<https://github.com/vkrebs/fonderie/tree/main/docs/adr>) and evolve with Fonderie.

### Consequences

* Good, because updating Fonderie (`just update-fonderie`) brings the evolution of the shared conventions.
* Bad, because departing from a Fonderie decision needs an explicit ADR here that says so.
