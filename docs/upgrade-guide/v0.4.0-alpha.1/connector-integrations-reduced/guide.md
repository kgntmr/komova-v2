---
kind: upgrade-guide
description: "The Feishu, WeCom, DingTalk, Tencent Meeting, and Tencent Docs integrations are removed; Notion and Linear now ship with Komova, switched off."
---

# Only the Notion and Linear integrations remain

English | [中文](guide.zh.md)

## Change

The packages `@komova/kmv-feishu`, `@komova/kmv-wecom`, `@komova/kmv-dingtalk`, `@komova/kmv-tencent-meeting`, and `@komova/kmv-tencent-docs` are removed, with their Plugins page entries, skills, and suggestion cards.

`@komova/kmv-notion` and `@komova/kmv-linear` are now part of the Komova installation. They are switched off until you switch them on, need no download, and cannot be uninstalled from the Plugins page.

## Migration

1. If a profile lists one of the removed packages, uninstall it from the Plugins page, or remove it from the profile's `package.json` dependencies and bundle selection.
2. In `cordis.patch.yml` and overlays, delete entries with the ids `feishu`, `wecom`, `dingtalk`, `tencent-meeting`, and `tencent-docs`.
3. To use Notion or Linear, open **Plugins → Integrations** or the plugin's page, switch it on, and connect your account. A previously saved connection is used again.
