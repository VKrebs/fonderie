# Fonderie follows its own product contract (ADR-0001).
set windows-shell := ["powershell.exe", "-NoLogo", "-NoProfile", "-Command"]

# The skills CLI and OpenSpec collect anonymous usage data unless told not to.
export DO_NOT_TRACK := "1"

# Fonderie adopts itself: fail if its own installed files differ from what it installs. The canary runs in CI.
ci:
    node skills/adopt-fonderie/scripts/sync.mjs --check

# Reinstall Fonderie into itself after changing an asset (settings in .fonderie.json).
adopt-self:
    node skills/adopt-fonderie/scripts/sync.mjs

# Install Fonderie's own skills (from skills/) and OpenSpec's for Claude Code. Rerun after changing a skill.
setup:
    npx skills@latest add ./skills --skill "*" -a claude-code -y
    npx --yes @fission-ai/openspec@2 init --tools claude --scope project --no-animation

# Install Fonderie into an example product in _canary/ and check that a second run changes nothing, as the CI does.
canary:
    node skills/adopt-fonderie/scripts/sync.mjs --target _canary --name "Example product"
    node skills/adopt-fonderie/scripts/sync.mjs --target _canary --check
