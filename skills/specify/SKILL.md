---
name: specify
description: Turns an idea for a change into an agreed OpenSpec proposal by interviewing the user one decision at a time. Use when the user wants to add or change behaviour and the intent is not yet precise, before any test or code is written.
license: MIT
---

# Specify a change

A good specification is the result of decisions, not of guesses. This skill interviews the user until every decision the change depends on is made, then writes it as an OpenSpec proposal. It never writes tests or code.

## Before asking anything

1. Read `docs/product/vision.md`, `docs/product/glossary.md`, the relevant specifications in `openspec/specs/` and the ADRs in `docs/adr/`.
2. Look up facts yourself (existing behaviour, code, data, limits). Ask the user only for decisions.
3. Restate the goal of the change in one or two sentences and ask the user to confirm it.

## The interview

1. Map the decisions as a tree: each decision opens the decisions that depend on it.
2. Ask in rounds. A round contains every decision whose prerequisites are settled. Number the questions and give a recommended answer for each, worded so that "yes" accepts it.
3. Wait for the answers, recompute what can be asked next, and continue until no decision is left open.
4. Cover, at least:
    - the behaviour from the user's point of view, and who can trigger it;
    - inputs, outputs and their limits;
    - error paths and edge cases (empty, duplicate, concurrent, unauthorised, unavailable dependency);
    - non-functional needs that are observable: performance, security, privacy, accessibility;
    - what is explicitly out of scope.
5. Use the glossary terms. When a new term appears, agree on it and add it to the glossary.
6. Justify each decision by its own merits. Never by a decision that has not been made yet (for example "because we will probably use framework X"): either make that decision now, or leave it out of the reasoning.

## Writing the proposal

1. Summarise the decisions and ask the user to confirm that nothing is missing.
2. Create the OpenSpec change (OpenSpec's `openspec-propose` skill, or the `openspec` CLI): a proposal, specification deltas (ADDED / MODIFIED / REMOVED) and tasks. A task is work done and checked on the branch before the pull request. Green CI is never a task, since the merge gate requires it, and a check that only the forge's CI can show (a job summary, a cache) goes in the pull request's "How to review" section, not in the tasks.
3. Write each scenario as Given / When / Then, with concrete values and one observable behaviour per scenario.
4. Keep implementation details out of the specification unless they are part of an external contract.
5. When a decision of this change passes the ADR test (hard to reverse, surprising without context, the result of a real trade-off; a stack choice always does), write the ADR now with the `write-adr` skill, with status `proposed`. It ships with the specification, so the user reviews the decision with it; the change that implements it sets the status to `accepted`.
6. Run the `review-spec` skill on the change and fix what it finds before handing over.
