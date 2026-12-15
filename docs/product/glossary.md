# Fonderie glossary

One term per concept. Specifications, tests, code, documentation and reviews use these terms, and avoid the synonyms listed with them. Terms are added as they appear in changes.

| Term | Definition | Avoid |
| --- | --- | --- |
| **Fonderie** | The software factory: the workflow, skills, installed CI and conventions that a product adopts | framework, template, toolkit |
| **Product** | A repository that has adopted Fonderie. Fonderie is itself a product | project, app, consumer |
| **Maintainer** | The role of a human who adopts and updates Fonderie in a product, approves specifications and tests, and decides every merge. Never an agent | owner, admin, approver |
| **Contributor** | The role of a human or an agent who proposes changes: drafts specifications, writes tests and code, opens pull requests | developer, author, committer |
| **Agent** | An AI coding agent, such as Claude Code or Codex | bot, AI, assistant |
| **Reviewer** | An agent with a fresh, read-only context that reviews a branch through one lens (security or quality) or both. It advises and never blocks a merge | reviewer bot, AI review |
| **Skill** | Instructions for an agent, in the Agent Skills format, for one step of the workflow | prompt, command, recipe |
| **Adapter** | A file specific to one agent that connects it to Fonderie's neutral contract, such as a Claude Code subagent definition | plugin, integration |
| **Adopt** | Bring Fonderie into a repository for the first time, which makes it a product | onboard, bootstrap |
| **Install** | Write what Fonderie shares (skills, the installed CI, conventions) into a product, when it adopts or updates Fonderie | copy, scaffold |
| **Update** | Bring a product to a newer release of Fonderie, through one pull request | upgrade, sync, refresh |
| **Release** | A versioned edition of Fonderie that a product adopts or updates to | version, tag, edition |
| **Product contract** | All Fonderie knows about a product: its tools, declared with exact versions, and one justfile recipe per quality gate | interface, integration |
| **Installed CI** | The CI pipeline that Fonderie installs in a product, which runs the product contract and the quality gates | reusable workflow, the pipeline |
| **Quality gate** | One deterministic check run by the installed CI: formatter, linter, tests, mutation testing, secret scanning | check (alone), AI check |
| **Merge gate** | Every required quality gate, plus the maintainer's decision | merge check, approval |
| **Evidence** | The report a quality gate leaves to show it ran: a JUnit XML report for the tests, a mutation-testing report for mutation testing | artefact, proof, output |
| **Mutation minimum** | The lowest mutation score a pull request's changed code may have, set per product (90% by default) | threshold, coverage target |
| **Skipped gate** | A quality gate the maintainer chose not to run, with the reason written in the product's settings and shown in every summary | waiver, exemption, opt-out |
| **Full run** | A run of mutation testing on all the code, from an empty cache, on each push to the default branch; it reports the score without enforcing the minimum | nightly run, complete run |
| **Change** | One unit of intent, in OpenSpec: a proposal, delta specifications and tasks. One change, one pull request | feature, ticket, story |
| **Specification** | The living description of what a product does, in `openspec/specs/`. Authoritative over code and documentation | spec doc, requirements doc |
| **Scenario** | One Given / When / Then example in a specification, covered by an automated test | acceptance criterion, test case |
| **Forge** | The service that hosts a product's repository and runs its CI: GitHub or GitLab | platform, SCM, host |
| **Pull request** | A proposed merge into the default branch, reviewed and decided by the maintainer. In text shown to GitLab users, use GitLab's own term, "merge request" | PR (in specifications), patch |
| **Branch protection** | The rules that protect a product's default branch (required quality gates, no force push, pull requests only), kept as code. On GitHub it is implemented with rulesets | ruleset (outside GitHub-specific text), branch rules |
