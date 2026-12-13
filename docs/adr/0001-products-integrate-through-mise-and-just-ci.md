---
status: accepted
date: 2026-12-10
decision-makers: [vkrebs]
---

# Products integrate through `mise.toml` and a `just ci` recipe

## Context and Problem Statement

Fonderie must not be tied to one technology stack: adopters will use other languages and frameworks. A CI that hard-codes Rust and Node jobs makes every new stack a change to the factory. What does the factory need from a product, independently of its stack?

## Considered Options

* A stack-agnostic contract: the product declares its tools in `mise.toml` and exposes a `just ci` recipe; the factory only installs the declared tools and runs the recipe
* The factory hard-codes the stacks it supports
* Dev containers as the contract
* Nix as the contract

## Decision Outcome

Chosen option: "A stack-agnostic contract" built on `mise.toml` and `just ci`, because any stack can join by satisfying the contract, and the same commands run on a developer machine and in CI.

The contract, as of phase 0:

* The product declares its tools in `mise.toml` (versions chosen by the product), plus any native toolchain file of its ecosystem (for example `rust-toolchain.toml`).
* The product exposes a `justfile` with a `ci` recipe that runs every check.

New contract points (container image, telemetry, deployment manifest) are added by later ADRs, when the factory starts using them.

### Consequences

* Good, because the factory ships no stack: each product chooses its stack in its first change and records it as a product ADR. Stack-specific help (skills, checks) is added to Fonderie only when several products share the same stack.
* Good, because CI logic is owned and versioned by the product, and reproducible locally.
* Bad, because stack-specific CI optimisations (build caches, for example) must come from the product or be added generically later.
* Bad, because developers need two extra tools: mise and just.

## More Information

Why the other options were rejected: dev containers make every command depend on Docker and are heavier on Windows; Nix is powerful but has a steep learning curve for adopters.
