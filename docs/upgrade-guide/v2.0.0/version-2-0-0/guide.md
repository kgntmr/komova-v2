---
kind: upgrade-guide
description: "Komova's version is now 2.0.0; a plugin whose peer ranges stop below 2 is refused as incompatible."
---

# Komova is version 2.0.0

English | [中文](guide.zh.md)

## Change

Komova moves from the 0.4 prerelease line to version 2.0.0, and the Plugins page no longer shows the version of Komova's own packages. A plugin whose `peerDependencies` on Komova packages only allow 0.x versions is refused as incompatible. A version exemption names exact runtime versions, so one recorded for an earlier version no longer applies.

## Migration

1. In a plugin you maintain, widen each Komova peer range to include `^2.0.0`.
2. To keep running a plugin you have not updated, run `kmv plugin --profile <profile> allow-version <package@version> --kmv-version 2.0.0 --accept-risk`.
