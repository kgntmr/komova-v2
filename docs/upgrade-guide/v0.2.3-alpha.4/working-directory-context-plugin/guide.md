---
kind: upgrade-guide
description: "@komova/kmv-working-directory no longer adds the Current working directory line to model requests or checks the directory before each request; the new @komova/kmv-working-directory-context plugin does."
---

# `Current working directory` moves to `@komova/kmv-working-directory-context`

English | [中文](guide.zh.md)

## Change

`@komova/kmv-working-directory` used to register the required runtime-context line `Current working directory: "<path>".` and to validate the Session's directory before every prompt assembly, restoring the original project when the directory had disappeared. It now only records the directory, folds it into Session projections, and queues a notice when the directory changes; its `inject` no longer includes `systemPrompt`. The line and the check before each request belong to the new [`@komova/kmv-working-directory-context`](../../../../packages/context/working-directory-context/README.md) plugin, which the `kmv-base` and `kmv-sdk-minimal` bundles mount.

You are affected when your `cordis.yml`, profile, patch, or SDK host mounts `@komova/kmv-working-directory` without either bundle. Model requests from that composition carry no working-directory line, and nothing validates the directory before a request is assembled: a vanished directory is replaced by the original project only when a tool or another plugin next calls `ensure`. Compositions built on `kmv-base` or `kmv-sdk-minimal` need no change.

## Migration

1. Add the plugin after the working-directory row:

   ```yaml
   - name: '@komova/kmv-working-directory'
   - name: '@komova/kmv-working-directory-context'
   ```

   An SDK host that composes plugins in code mounts `@komova/kmv-working-directory-context` the same way, after `@komova/kmv-working-directory` and `@komova/kmv-system-prompt`.
2. Install the package where your composition resolves plugins, such as `npm install @komova/kmv-working-directory-context`.
3. Start a Session and send one message. Confirm that the request's runtime context contains `Current working directory:` followed by the Session's directory.
