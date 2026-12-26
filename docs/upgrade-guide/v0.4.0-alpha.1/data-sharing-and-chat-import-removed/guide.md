---
kind: upgrade-guide
description: "Session-log upload to DeepSeek and DeepSeek chat import are removed, together with their settings and plugins."
---

# Session-log upload and DeepSeek chat import are removed

English | [中文](guide.zh.md)

## Change

Komova no longer uploads the Session log to DeepSeek. The `dsh_session_log` request field, the `x-deepseek-harness-session-type` and `x-deepseek-harness-subagent-parent-session-id` headers, and the `KMV_SESSION_LOG_ALLOW_CUSTOM_ENDPOINTS` variable are gone. Feedback stays in the Session log and leaves the machine only through OTel session upload, which is off by default.

Importing chats from a DeepSeek export is gone too, including `ctx.komovaAccount.openChatHistoryExport()`. **Settings → General → Data management** no longer exists, and neither does its plugin slot `settings.general.group.data.item`.

The removed packages are `@komova/kmv-session-log-deepseek`, `@komova/kmv-client-ui-settings-session-log` and `@komova/kmv-deepseek-chat-import`.

Existing Sessions still open. Sessions imported earlier stay as ordinary Sessions, and the `session-log-deepseek/delivery-accepted` event stays readable.

## Migration

1. In `cordis.patch.yml` and overlays, delete entries with the id `session-log-deepseek`, `ui-settings-session-log` or `deepseek-chat-import`. A leftover override only logs `patch: entry … not found`. A leftover `insert` of a removed package fails to load.
2. Plugins that registered a row in `settings.general.group.data.item` register in `settings.general.item` or in their own group instead. Plugins that called `ctx.sessionLogDeepSeek.registerExclusion()` delete that call.
3. Run `kmv web --dump-config` and confirm that none of the three ids appears.
