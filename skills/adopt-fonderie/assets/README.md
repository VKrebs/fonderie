# @@NAME@@

@@DESCRIPTION@@

This product uses [Fonderie](https://github.com/vkrebs/fonderie). Working conventions are in `AGENTS.md` and `CONTRIBUTING.md`.

## Getting started

Prerequisites: [mise](https://mise.jdx.dev/), which installs the tools declared in `mise.toml`.

```sh
mise install
just ci      # every check of the product, the same command as in CI
```

## Updating Fonderie

```sh
just update-fonderie
```
