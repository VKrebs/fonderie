# Adopt and update Fonderie

## Adopt Fonderie in a repository

Works the same for a new repository and for an existing one.

1. Install Fonderie's skills for your agents (here Claude Code):

   ```sh
   npx skills@1 add vkrebs/fonderie --skill "*" -a claude-code
   ```

   Keep the double quotes around `*`: they work in PowerShell, the Windows command prompt and Unix shells, whereas single quotes are passed literally by the Windows command prompt.

   The skills CLI collects anonymous usage data; set `DO_NOT_TRACK=1` to turn it off.

2. Ask your agent to run the `adopt-fonderie` skill. It asks for the product name, a description, the visibility (`public` or `private`), the agents and whether to protect the default branch, then writes Fonderie's files with a deterministic script and runs `openspec init`.
3. Read the script's report. If it shows `contract` lines (no `mise.toml` or no `justfile`), add what is missing: Fonderie never overwrites your files. `just ci` now fails and names the quality gate recipes to add (`install`, `format-check`, `lint`, `test`, `mutation`): the CI stays red until they exist and pass, which is the product's first change.
4. Commit everything, including `.fonderie.json` and the installed skills. The skills CLI and OpenSpec put the skills in `.agents/skills/` and link the agent folders to them (for Claude Code, `.claude/skills/`). On Windows, turn on Developer Mode and run `git config --global core.symlinks true` before installing skills: without it the links break, switching branches can fail, and the skills end up committed twice.
5. If the repository is not on GitHub yet, the skill offers to create it with the chosen visibility and push; or create it yourself. The skill then offers to protect the default branch: it applies `.github/rulesets/` with your GitHub CLI (`gh`, signed in with admin rights). Accept, or apply later by asking your agent to run that step.
6. Install the [Renovate app](https://github.com/apps/renovate) once on your GitHub account, if it is not there yet, so that `renovate.json` takes effect. Choosing "All repositories" covers every future product.
7. For a new product, run the `discover-product` skill, then set up the stack as the first change (see `docs/tutorials/first-feature.md`).

## Update Fonderie in a repository

1. `just update-fonderie` updates Fonderie's and OpenSpec's skills.
2. Ask your agent to run `adopt-fonderie` again: it reruns the script with the settings in `.fonderie.json`. Managed files and the Fonderie blocks are refreshed; everything else is left alone. If the justfile still has its own `ci` recipe from before Fonderie ran the quality gates, the script stops without changing anything: move that recipe's commands into the gate recipes, remove it, and run the skill again.
3. The update arrives as a pull request: its CI already runs the updated `.github/workflows/fonderie.yml`, so the new Fonderie is tested on this product before it is merged. `.fonderie.json` records the Fonderie commit it came from.
4. If the update changed `.github/rulesets/fonderie-main.json`, merge it, then let the skill apply it: until then, the `Rulesets · drift` check fails on the default branch.
