---
status: accepted
date: 2026-12-14
decision-makers: [vkrebs]
---

# Products integrate through `mise.toml` and one justfile recipe per quality gate

## Context and Problem Statement

Fonderie must not be tied to one technology stack: products use many languages and frameworks. Yet it must make sure every product's merge gate has a formatter check, a linter, tests and mutation testing, and that they really ran: a single `ci` recipe owned by the product can run nothing and still pass. What does Fonderie need from a product, independently of its stack, to run and verify its quality gates?

## Considered Options

* A stack-agnostic product contract with named gates: the product declares its tools in `mise.toml` and one justfile recipe per quality gate; Fonderie defines `ci`, runs the recipes and checks the evidence they leave
* A stack-agnostic product contract with a single `ci` recipe owned by the product
* Fonderie hard-codes the stacks it supports
* Dev containers as the contract
* Nix as the contract

## Decision Outcome

Chosen option: "A stack-agnostic product contract with named gates", because any stack can join by writing a few recipes, the same command runs on a developer machine and in CI on any forge, and Fonderie can verify from standard reports that each gate exists and ran, without knowing the stack and without calling an AI model.

The product contract:

* The product declares its tools in `mise.toml`, `just` and Node among them, with exact versions (`node = "26.15.0"`, not `node = "26"`), plus any native toolchain file of its ecosystem (for example `rust-toolchain.toml`). Exact versions are a convention kept by review and Renovate, not checked by a script.
* The product's `justfile` declares the recipes `install` (dependencies from the lockfile), `format-check`, `lint`, `test` and `mutation`, and optionally `checks` for its other checks.
* `test` writes a JUnit XML report to `reports/tests/`; `mutation` writes a report in the mutation-testing report schema to `reports/mutation/mutation.json`, and receives the changed files in `FONDERIE_CHANGED_FILES`.
* Fonderie's managed block defines `ci`, which runs the installed gate runner: it runs every gate, checks the evidence against the mutation minimum (`mutationMinimum` in `.fonderie.json`, 90 by default) and prints one summary. A gate is skipped only when the maintainer writes it, with a reason, in `.fonderie.json`.

New contract points (container image, telemetry, deployment manifest) are added by later ADRs, when Fonderie starts using them.

### Consequences

* Good, because Fonderie ships no stack: each product chooses its stack in its first change and records it as a product ADR. Stack-specific help (skills, checks) is added to Fonderie only when several products share the same stack.
* Good, because a gate cannot be dropped silently: a missing recipe or missing evidence fails `just ci`, and a skipped gate is written down with its reason and shown in every summary.
* Good, because the gate logic is reproducible locally, and developers install only mise: it installs just and Node with the product's other tools.
* Bad, because a product's mutation tool must write the mutation-testing report schema: Stryker does natively, other tools need a conversion.
* Bad, because a product can no longer shape `ci` freely: its other checks go in `checks`, and an existing product must split its own `ci` recipe when it updates Fonderie.
* Bad, because stack-specific CI optimisations (build caches, for example) must come from the product; the installed CI only offers a generic `.cache/` folder kept between runs.
* Bad, because just runs recipes in Windows PowerShell on Windows and in `sh` elsewhere, so a recipe line must work in both shells, or the product writes a recipe per platform.

## More Information

Why the other options were rejected: a single `ci` recipe owned by the product (Fonderie's first contract) let a product merge with no gate at all, unnoticed; hard-coded stacks make every new stack a change to Fonderie; dev containers make every command depend on Docker and are heavier on Windows; Nix is powerful but has a steep learning curve and no native Windows support.

Why these tools and formats: mise covers every language with exact versions, runs natively on Windows, and Renovate updates it; asdf has no Windows support, proto covers fewer tools, and devbox needs Nix. just is a plain command runner whose recipes read like the commands they run; Task (go-task) runs the same recipe on every platform with its built-in shell but is written in YAML, mise's own tasks have the same shell limit as just, Make is awkward on Windows, and package-manager scripts (npm scripts) tie the product to one stack. If the shell limit becomes real friction, Task is the alternative to reconsider. JUnit XML is the test report format the most tools write (Vitest, Jest, pytest, Maven, Gradle, cargo-nextest, gotestsum, PHPUnit); TAP has fewer tools, and CTRF is younger. The mutation-testing report schema is the open format of the Stryker family.

Decided in the OpenSpec change `require-product-quality-gates`.
