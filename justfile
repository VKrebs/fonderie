# Fonderie follows its own product contract (ADR-0001): one recipe per quality gate, run by `just ci` (in Fonderie's
# block at the end of this file).
set windows-shell := ["powershell.exe", "-NoLogo", "-NoProfile", "-Command"]

# The skills CLI and OpenSpec collect anonymous usage data unless told not to.
export DO_NOT_TRACK := "1"

# Development tools, from the lockfile (never shipped to products).
install:
    npm ci --no-audit --no-fund

# JavaScript, JSON and YAML; Markdown is checked by markdownlint in `lint`.
format-check:
    npx prettier --check .

lint:
    npx eslint .
    npx markdownlint-cli2

test:
    npx vitest run --reporter=default --reporter=junit --outputFile.junit=reports/tests/junit.xml

# Stryker on the shipped scripts that changed, or on all of them on a full run.
mutation:
    node tools/mutation.mjs

# Fonderie adopts itself: fail if its own installed files differ from what it installs. The canary runs in CI.
checks:
    node skills/adopt-fonderie/scripts/sync.mjs --check

# Format JavaScript, JSON and YAML (Markdown is checked by markdownlint in `just ci`).
format:
    npx prettier --write .

# Reinstall Fonderie into itself after changing an asset (settings in .fonderie.json).
adopt-self:
    node skills/adopt-fonderie/scripts/sync.mjs

# Install Fonderie's own skills (from skills/) and OpenSpec's for Claude Code. Rerun after changing a skill.
setup:
    npx skills@1 add ./skills --skill "*" -a claude-code -y
    npx --yes @fission-ai/openspec@2 init --tools claude --scope project --no-animation

# Install Fonderie into an empty example product in _canary/ and check that a second run changes nothing: the same
# install and check as the CI's canary, which then also runs the product's `just ci`. The folder is emptied first, so
# an earlier run never changes the result.
canary:
    node -e "require('node:fs').rmSync('_canary', { recursive: true, force: true })"
    git init --quiet _canary
    node skills/adopt-fonderie/scripts/sync.mjs --target _canary --name "Example product" --description "Canary product built by Fonderie's CI."
    node skills/adopt-fonderie/scripts/sync.mjs --target _canary --check

# fonderie:begin (managed by Fonderie, do not edit inside this block)

# Every quality gate of this product, the same locally and in CI (Fonderie ADR-0001): runs the recipes install,
# format-check, lint, test and mutation (and checks, if any), checks their evidence and prints a summary.
ci:
    node .fonderie/gates.mjs

# fonderie:end
