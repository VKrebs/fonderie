# Fonderie product contract: `just ci` runs every check of this product, locally and in CI.
set windows-shell := ["powershell.exe", "-NoLogo", "-NoProfile", "-Command"]

# The skills CLI and OpenSpec collect anonymous usage data unless told not to.
export DO_NOT_TRACK := "1"

# Every check of the product. Add the format, lint and test commands of your stack here.
ci:
    @echo "No checks yet: add this product's checks to the ci recipe once its stack is chosen."

# Update Fonderie's and OpenSpec's skills, then ask your agent to run the adopt-fonderie skill.
update-fonderie:
    npx skills@latest update
    npx --yes @fission-ai/openspec@2 update
    @echo "Now ask your agent to run the adopt-fonderie skill to refresh Fonderie's managed files."
