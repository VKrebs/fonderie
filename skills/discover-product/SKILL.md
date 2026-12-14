---
name: discover-product
description: Captures a product's vision, users, scope and domain glossary before any feature is specified. Use when starting a new product, when the user describes a product idea, or when docs/product/ is missing or out of date.
license: MIT
---

# Discover the product

Features are specified against a shared understanding of the product. This skill builds that understanding with the user and writes it down, so every later specification, test and review uses the same words and the same boundaries.

## Output

- `docs/product/vision.md`: problem, users and roles, desired outcomes, scope, non-goals, constraints, open questions.
- `docs/product/glossary.md`: one entry per domain term, with its definition and the synonyms to avoid.
- A short list of candidate first changes, smallest first.

## How to run the interview

1. Read what already exists: `README.md`, `docs/product/`, `openspec/specs/`, `docs/adr/`. Never ask the user for something the repository already answers.
2. Ask in rounds. A round contains every question whose answer does not depend on another open question. Number the questions, and give your recommended answer for each, worded so that "yes" accepts it.
3. Wait for the answers, then ask the next round. Stop when every topic below is answered or explicitly marked as open.
4. Never invent an answer. Anything the user does not know yet goes under "Open questions".

## Topics, in this order

1. **Problem**: what hurts today, for whom, and how it is handled now.
2. **Users and roles**: who uses the product and what each role may do.
3. **Outcomes**: what changes for users when the product works, and how we would notice.
4. **Scope**: what is in, and what is explicitly out (non-goals).
5. **Constraints**: privacy, data ownership, platforms, budget, regulations, integrations. Record constraints, not solutions: no language, framework, service or hosting here. Choosing them is a decision for the change that needs it, recorded with the `write-adr` skill.
6. **Domain language**: every noun and verb the user relies on. Agree on one term per concept and record it in the glossary.

## Finishing

1. Write both files, using the glossary terms everywhere in the vision.
2. Propose the first changes, smallest first. The first one sets up the quality gates before any other feature: the justfile recipes `install`, `format-check`, `lint`, `test` and `mutation` (see the quality gates in `CONTRIBUTING.md`), until `just ci`, which fails on a newly adopted product, is green:
    - **Empty product (no code yet)**: a walking skeleton, the thinnest real feature that goes through every layer the product will have (for example screen, logic and storage), with unit and end-to-end tests, mutation testing, a formatter and a linter, each in its gate recipe. Propose the stack for each layer with its main alternative, and record the choice with the `write-adr` skill. Deployment joins the skeleton once Fonderie supports it.
    - **Existing product**: read the justfile's gate recipes, and what its own commands already check. If the formatter check, the linter, the existing tests or mutation testing are missing, the first change is a quality baseline that adds them as gate recipes, with the tools the product's ecosystem already uses, and fixes or explicitly baselines what they report. If there are no tests, it starts with a few that pin the current behaviour of the most used paths. Features come after.
    - **Evidence and mutation testing**, in both cases: the `test` recipe writes a JUnit XML report to `reports/tests/`, and the `mutation` recipe runs a mutation testing tool for the stack (for example Stryker for JavaScript and TypeScript, cargo-mutants for Rust, mutmut for Python, PIT for the JVM) on the files listed in `FONDERIE_CHANGED_FILES`, writing a mutation-testing report to `reports/mutation/mutation.json`. The gate runner fails below the product's minimum (90% by default). A layer or language added later brings its own quality gates in the change that adds it.
3. Ask the user to review both files before any feature is specified. They become inputs to the `specify` skill.
