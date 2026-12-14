---
status: accepted
date: 2026-12-14
decision-makers: [vkrebs]
---

# Products install everything Fonderie shares, the CI included

## Context and Problem Statement

ADR-0002 had products call Fonderie's reusable workflow by reference (`product-ci.yml@<version>`) and install everything else. In practice products referenced `@main`, so every merge in Fonderie changed the CI of every product at once, with no pull request and no test on the product's side. Pinning a release instead needs a release model that Fonderie does not have yet. How should the CI, like the rest of what Fonderie shares, reach products?

## Considered Options

* Install the whole CI as a managed file, refreshed by `adopt-fonderie` like the other managed files
* Keep the reference and pin it to release tags, upgraded by Renovate
* Keep the reference to `@main`

## Decision Outcome

Chosen option: "Install the whole CI as a managed file", because a change to the CI then reaches a product only through `just update-fonderie` and `adopt-fonderie`, in a pull request whose CI already runs the new workflow, so the upgrade is tested on that product before it is merged; and because it needs no release model to be safe.

| Kind | Files | How it evolves |
| --- | --- | --- |
| Installed skills | Fonderie's skills and OpenSpec's, in each agent's skill folder, committed | `just update-fonderie` |
| Managed files | `.github/workflows/fonderie.yml` (the whole CI), `.github/fonderie/rulesets.mjs`, `.github/rulesets/fonderie-main.json`, `.github/pull_request_template.md`, the ADR template, the Claude Code reviewer adapters | Rewritten by the script on every run |
| Managed blocks | A marked block inside `AGENTS.md`, `CONTRIBUTING.md` and the `justfile` | Only the block is rewritten; the rest belongs to the product |
| Starters | `README.md`, `mise.toml`, `justfile`, editor and Git settings, `renovate.json`, product ADRs | Created if missing, then owned by the product |
| Never provided | Application code | Written by the product, starting with its first change |

`.fonderie.json` records the Fonderie commit the product was installed from (`fonderieCommit`, read from `skills-lock.json`), to become a release tag once Fonderie has releases. Fonderie pins the actions of the installed workflow to commits and keeps them up to date; products tell Renovate to ignore `fonderie.yml`, which the next update would overwrite. The check names stay the same (`fonderie / just ci`, `fonderie / Secrets · gitleaks`), so existing rulesets keep working.

This supersedes ADR-0002, whose other choices are carried over unchanged.

### Consequences

* Good, because nothing in Fonderie changes a product's CI without a pull request in that product, tested by its own CI.
* Good, because the product's CI is readable in its own repository and does not depend on Fonderie's repository at run time.
* Good, because Fonderie's canary runs the very workflow that products install.
* Bad, because a fix to the CI reaches a product only when it updates Fonderie; a reminder when a product falls behind comes later.
* Bad, because every product holds a copy of the workflow; the script keeps it identical, and `adopt-fonderie --check` shows a hand edit.

## More Information

Release tags remain useful for the skills and for telling products how far behind they are; the release model is decided in Phase 1. Products living inside the Fonderie repository and a Copier template stay rejected, for the reasons given in ADR-0002.
