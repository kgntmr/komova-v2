---
kind: upgrade-guide
description: "The `agent-instructions` row no longer accepts `kmvHome`; instruction loading always resolves the Komova home from `$KMV_HOME` or `~/.kmv`."
---

# Instruction loading resolves one Komova home

English | [中文](guide.zh.md)

## Change

`@komova/kmv-agent-instructions` removed its `kmvHome` config field. The plugin resolves the Komova home through `resolveKmvHome()` from `@komova/kmv-home-paths`, like every other Komova consumer: the home is `$KMV_HOME` when it is set and non-blank, otherwise `~/.kmv`, with tilde expansion.

A `cordis.yml`, profile patch, or `--patch` overlay that still sets `kmvHome` on the `agent-instructions` row has no effect: the row keeps the stray key and the plugin ignores it, so instruction loading follows the process home. Other providers, such as `kmv-skill-filesystem` and `kmv-shell-env`, keep their own home fields; this removal covers the instruction loader only.

## Migration

1. Delete `kmvHome` from the `agent-instructions` row in `cordis.yml`, `$KMV_HOME/cordis.patch.yml`, `$KMV_HOME/profiles/<profile>/cordis.patch.yml`, and any `--patch` overlay.
2. Where the override pointed at a non-default home, export `KMV_HOME` for the process instead, so every Komova consumer reads that home.
3. Confirm with `kmv --profile <profile> --dump-config` that the `agent-instructions` row lists only its remaining fields, and that a new session's first request shows `Instructions from: $KMV_HOME/AGENTS.md` (or `~/.kmv/AGENTS.md`) when that file exists.
