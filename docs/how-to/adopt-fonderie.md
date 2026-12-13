# Adopt Fonderie in a repository

Works the same for a new repository and for an existing one.

1. Install Fonderie's skills for your agents (here Claude Code):

   ```sh
   npx skills@latest add vkrebs/fonderie --skill '*' -a claude-code
   ```

   The skills CLI collects anonymous usage data; set `DO_NOT_TRACK=1` to turn it off.

2. Ask your agent to run the `adopt-fonderie` skill. It asks for the product name, a description, the visibility (`public` or `private`), the agents and the Fonderie version, then writes Fonderie's files with a deterministic script and runs `openspec init`.
3. Read the script's report. If it shows `contract` lines (no `mise.toml`, no `justfile`, or no `ci` recipe), add what is missing: Fonderie never overwrites your files.
4. Commit everything, including `.fonderie.json` and the installed skills.
5. Create the repository on GitHub with the chosen visibility if it does not exist yet, and protect `main`: pull request required, the "Fonderie CI" check required, signed commits.
6. For a new product, run the `discover-product` skill, then set up the stack as the first change (see `docs/tutorials/first-feature.md`).

# Update Fonderie in a repository

1. `just update-fonderie` updates Fonderie's and OpenSpec's skills.
2. Ask your agent to run `adopt-fonderie` again: it reruns the script with the settings in `.fonderie.json`. Managed files and the Fonderie blocks are refreshed; everything else is left alone.
3. To move to another Fonderie version, change `fonderieRef` in `.fonderie.json` before rerunning.
