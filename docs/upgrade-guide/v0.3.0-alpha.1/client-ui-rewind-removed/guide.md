---
kind: upgrade-guide
description: "The experimental `@komova/kmv-client-ui-rewind` bundle, its `ctx.rewind` service and `rewind` Remote, and its sent-message retract control are removed."
---

# `@komova/kmv-client-ui-rewind` removed

English | [中文](guide.zh.md)

## Change

In 0.3.0-alpha.1, `@komova/kmv-client-ui-rewind` shipped as an opt-in experimental bundle installed with `kmv plugin --profile <name> add @komova/kmv-client-ui-rewind`. Its `cordis.patch.yml` inserted `{id: rewind, name: '@komova/kmv-client-ui-rewind'}`, providing `ctx.rewind` and the `rewind.rewind` Remote on the Host and adding **Retract and redo from here** under sent messages in Web.

The next release removes `@komova/kmv-client-ui-rewind`, all of its entry points (`.`, `./client`, `./remote`, `./typert`, `./types`, `./cordis.patch.yml`, and `./locale/*.json`), `ctx.rewind`, and the `rewind` Remote. Profiles that still select `@komova/kmv-client-ui-rewind` in `kmv.profile.bundles` or insert an `id: rewind` row naming `@komova/kmv-client-ui-rewind` in `cordis.patch.yml` or a `--patch` overlay cannot load that bundle or row after upgrading: an installed `0.3.0-alpha.1` registry copy fails the runtime peer-version check with no newer version published, and a development `link:` dependency points to a deleted workspace directory.

Existing Sessions created with `origin: 'rewind'` and their archived sources remain readable and listed as ordinary Sessions ([persistence record](../../../persistence-changes/2026-12-03-session-origin-rewind.md)). Deployments that never installed or referenced `@komova/kmv-client-ui-rewind` are unaffected.

## Migration

1. For each profile that installed the bundle, stop any non-HMR `kmv` process using that profile and run `kmv plugin --profile <name> remove @komova/kmv-client-ui-rewind`. For a profile directory managed by another tool, remove `@komova/kmv-client-ui-rewind` from `kmv.profile.bundles` and `dependencies` in `$KMV_HOME/profiles/<name>/package.json` and reinstall its dependencies.
2. Remove any `id: rewind` or `name: '@komova/kmv-client-ui-rewind'` entries from `$KMV_HOME/profiles/<name>/cordis.patch.yml`, `$KMV_HOME/cordis.patch.yml`, and `--patch` overlays, and remove any `@komova/kmv-client-ui-rewind@...` key from `$KMV_HOME/profiles/<name>/compatibility.json`.
3. Remove imports of `@komova/kmv-client-ui-rewind` (and its subpaths) and references to `ctx.rewind` or the `rewind` Remote from external plugins.
4. Run `kmv --profile <name> --dump-config` and confirm that neither `@komova/kmv-client-ui-rewind` nor an `id: rewind` row appears in the resolved tree, the Plugins page shows no failed `@komova/kmv-client-ui-rewind` bundle, and existing `origin: 'rewind'` Sessions still open from the sidebar.
