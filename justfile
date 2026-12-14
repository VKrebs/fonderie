# Fonderie follows its own product contract (ADR-0001).
set windows-shell := ["powershell.exe", "-NoLogo", "-NoProfile", "-Command"]

# The skills CLI and OpenSpec collect anonymous usage data unless told not to.
export DO_NOT_TRACK := "1"

# Every check of Fonderie. Fonderie adopts itself, so it also fails if its own installed files differ from what it
# installs. The canary runs in CI.
ci:
    npm ci --no-audit --no-fund
    node skills/adopt-fonderie/scripts/sync.mjs --check
    npx prettier --check .
    npx eslint .
    npx markdownlint-cli2
    npx vitest run
    npx stryker run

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

# Install Fonderie into an example product in _canary/ and check that a second run changes nothing, as the CI does.
canary:
    node skills/adopt-fonderie/scripts/sync.mjs --target _canary --name "Example product"
    node skills/adopt-fonderie/scripts/sync.mjs --target _canary --check
