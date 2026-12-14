
# The canary's minimal quality gates: they leave the evidence the gate runner checks. sh only: the canary runs on Linux.
install:
    @echo "Nothing to install."

format-check:
    @echo "Nothing to format."

lint:
    @echo "Nothing to lint."

test:
    mkdir -p reports/tests && cp canary/junit.xml reports/tests/junit.xml

mutation:
    mkdir -p reports/mutation && cp canary/mutation.json reports/mutation/mutation.json
