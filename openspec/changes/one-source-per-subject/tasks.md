# Tasks

## 1. No ADR index

- [ ] 1.1 Write the tests of the `adoption` scenarios in `tests/sync.test.mjs`: the first adoption creates no `docs/adr/README.md` (removed from the list of created files, and from the "already has ADRs" test), an update does not recreate a deleted `docs/adr/README.md`, and an update leaves a product's own `docs/adr/README.md` unchanged; stop for the maintainer's approval, and verify they fail for the right reason
- [ ] 1.2 Remove `docs/adr/README.md` from the starters of `sync.mjs` and from the assets, until those tests pass
- [ ] 1.3 Make `write-adr` the only source of ADR conventions: no index step, a changed decision always gets a superseding ADR (no pre-release exception), a way of working goes in `CONTRIBUTING.md` and a constraint in the vision; point the ADR template's comment to `write-adr`; delete Fonderie's `docs/adr/README.md`; verify that `write-adr` keeps every convention the README stated except the index and the exception

## 2. The rule

- [ ] 2.1 In the CONTRIBUTING block: add the rule under "Writing", remove the reviewer counts from step 4, replace the link to Fonderie's skill list with "Call it by name"; in the AGENTS block, replace the skills table with a pointer to the CONTRIBUTING workflow; in "Working on Fonderie itself" and AGENTS' Fonderie-specific rules, name the `adopt-fonderie` skill as the source for what Fonderie installs instead of listing the files, and drop Diátaxis and the principles; run `just adopt-self` and verify `just ci` passes

## 3. The product contract

- [ ] 3.1 Write `skills/adopt-fonderie/references/product-contract.md` from `docs/reference/product-contract.md` and CONTRIBUTING's quality gates table, without `fonderieItself`, which moves to "Working on Fonderie itself"; verify every fact of both sources is kept except the edge cases the `quality-gates` specification holds
- [ ] 3.2 Reduce CONTRIBUTING's quality gates section to the ways of working and the name of the reference; point the starter justfile's comment, `discover-product` and `adopt-fonderie` to it; add native toolchain files to the starter `mise.toml` comment; delete `docs/reference/`; run `just adopt-self`

## 4. Skills point to their sources

- [ ] 4.1 Point `implement-change`, `peer-review` and the pull request template to the CONTRIBUTING section for licenses, the mutation minimum and approved tests instead of restating them; remove the Fonderie path from the reviewer agents; run `just adopt-self`, then `just setup`
- [ ] 4.2 Verify that no file that ships to products (`skills/`, `skills/adopt-fonderie/assets/`) mentions Fonderie's own repository layout or settings, other than naming Fonderie as the source and its ADRs as applying

## 5. Fonderie's documentation

- [ ] 5.1 Add "Every component is replaceable" and "Fonderie runs like a product" to the vision's constraints; delete `docs/explanation/`
- [ ] 5.2 Move the install steps of the how-to that come before the `adopt-fonderie` skill (the install command and its quoting, `DO_NOT_TRACK`, Git symbolic links on Windows) into the README; delete `docs/how-to/`, `docs/tutorials/` and `docs/README.md`; update the README's layout table; reduce `skills/README.md` to its introduction, the install pointer and the acknowledgements

## 6. Integration

- [ ] 6.1 Verify that `git grep` finds no reference to a deleted file outside archived changes, and that `just ci` and `just canary` pass

## Workflow follow-up

- Archive the change on the branch once implemented, so the main specifications are updated by the same merge.
- The pull request tells maintainers of existing products that they may delete their `docs/adr/README.md`.
- Follow-ups are tracked as issues: #28, #29.
