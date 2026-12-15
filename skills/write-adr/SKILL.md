---
name: write-adr
description: Decides whether a decision deserves an architecture decision record and writes it in MADR 4.0.0. Use when a significant technical choice is made or proposed, or when the user asks to record a decision.
license: MIT
---

# Write an ADR

ADRs are for the few decisions that shape a system and are expensive to undo. Too many ADRs bury the important ones.

## Does it deserve an ADR?

Write one only if all three are true:

1. **Hard to reverse**: changing it later would cost real rework.
2. **Surprising without context**: someone joining later would ask "why did they do that?".
3. **A real trade-off**: at least two serious options were weighed.

Otherwise put it where it belongs: a way of working goes in `CONTRIBUTING.md`, a constraint in the product vision (`docs/product/vision.md`), and a small choice in the pull request description.

## Writing it

1. Copy `docs/adr/adr-template.md` to `docs/adr/NNNN-title-with-dashes.md`, using the next free number.
2. Title: a short statement of the problem and the chosen solution.
3. **Context and Problem Statement**: two or three sentences, ending with the question being decided.
4. **Considered Options**: the real options only, chosen one first.
5. **Decision Outcome**: `Chosen option: "...", because ...`.
6. **Consequences**: honest "Good, because" and "Bad, because" lines. A decision with no downside was not a trade-off.
7. Add an optional MADR section, such as **More Information**, only when it helps.
8. `status: proposed` until the user accepts it, then `accepted`.
9. Write the ADR in the pull request that implements the decision, not in advance.

## Changing a decision

Never edit an accepted ADR to change its decision. Write a new ADR, and set the old one's status to `superseded by ADR-NNNN`.
