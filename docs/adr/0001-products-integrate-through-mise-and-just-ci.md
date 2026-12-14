---
status: accepted
date: 2026-12-10
decision-makers: [vkrebs]
---

# Products integrate through `mise.toml` and a `just ci` recipe

## Context and Problem Statement

Fonderie must not be tied to one technology stack: products use many languages and frameworks. A CI that hard-codes Rust and Node jobs makes every new stack a change to Fonderie. What does Fonderie need from a product, independently of its stack?

## Considered Options

* A stack-agnostic product contract: the product declares its tools in `mise.toml` and exposes a `just ci` recipe; the installed CI only installs the declared tools and runs the recipe
* Fonderie hard-codes the stacks it supports
* Dev containers as the contract
* Nix as the contract

## Decision Outcome

Chosen option: "A stack-agnostic product contract" built on `mise.toml` and `just ci`, because any stack can join by satisfying the contract, and the same commands run on a developer machine and in CI, on any forge.

The product contract:

* The product declares its tools in `mise.toml`, `just` among them, with exact versions (`node = "26.15.0"`, not `node = "26"`), plus any native toolchain file of its ecosystem (for example `rust-toolchain.toml`). Exact versions are a convention kept by review and Renovate, not checked by a script.
* The product exposes a `justfile` with a `ci` recipe that runs every check.

New contract points (container image, telemetry, deployment manifest) are added by later ADRs, when Fonderie starts using them.

### Consequences

* Good, because Fonderie ships no stack: each product chooses its stack in its first change and records it as a product ADR. Stack-specific help (skills, checks) is added to Fonderie only when several products share the same stack.
* Good, because CI logic is owned and versioned by the product, and reproducible locally.
* Good, because developers install only mise: it installs just with the product's other tools.
* Bad, because stack-specific CI optimisations (build caches, for example) must come from the product; the installed CI only offers a generic `.cache/` folder kept between runs.
* Bad, because just runs recipes in Windows PowerShell on Windows and in `sh` elsewhere, so a recipe line must work in both shells, or the product writes a recipe per platform.

## More Information

Why the other options were rejected: dev containers make every command depend on Docker and are heavier on Windows; Nix is powerful but has a steep learning curve and no native Windows support.

Why these two tools: mise covers every language with exact versions, runs natively on Windows, and Renovate updates it; asdf has no Windows support, proto covers fewer tools, and devbox needs Nix. just is a plain command runner whose recipes read like the commands they run; Task (go-task) runs the same recipe on every platform with its built-in shell but is written in YAML, mise's own tasks have the same shell limit as just, Make is awkward on Windows, and package-manager scripts (npm scripts) tie the product to one stack. If the shell limit becomes real friction, Task is the alternative to reconsider.
