# Fonderie architecture

A change always goes through the same chain, whether it comes from an agent or a human: specify, implement, check, release, deploy, observe. Fonderie provides this chain to every product and applies it to itself.

- **The merge gate is deterministic**: it calls no AI model and depends on no vendor or quota. Agents are pluggable clients behind a vendor-neutral contract (principles 1 and 2).
- **Products are known only through a contract**: declared toolchains (`mise.toml`) and one justfile recipe per quality gate. The CI installs the tools and runs `just ci`, which runs every gate and checks the evidence they leave, whatever the stack (ADR-0001).
- **Fonderie is installed, not copied by hand**: the `adopt-fonderie` skill installs everything Fonderie shares (skills, the CI, managed files and blocks) with a deterministic script, in new and existing repositories alike. A Fonderie change reaches a product only through an update pull request in that product, tested by its own CI (ADR-0002).
- **Intent is captured before code**: changes are OpenSpec deltas with Given / When / Then scenarios, and their tests are approved before the implementation (ADR-0003).
