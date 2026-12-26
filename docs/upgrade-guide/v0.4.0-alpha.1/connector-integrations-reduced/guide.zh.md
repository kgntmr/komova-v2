---
kind: upgrade-guide
description: "已移除飞书、企业微信、钉钉、腾讯会议与腾讯文档集成；Notion 与 Linear 现在随 Komova 一起分发，默认关闭。"
---

# 仅保留 Notion 与 Linear 集成

[English](guide.md) | 中文

## 变更

`@komova/kmv-feishu`、`@komova/kmv-wecom`、`@komova/kmv-dingtalk`、`@komova/kmv-tencent-meeting` 与 `@komova/kmv-tencent-docs` 包已删除，其插件页条目、技能和推荐卡片也一并移除。

`@komova/kmv-notion` 与 `@komova/kmv-linear` 现在是 Komova 安装内容的一部分。它们默认关闭，需手动开启，无需下载，也不能从插件页卸载。

## 迁移

1. 如果某个配置列出了已删除的包，请在插件页将其卸载，或从该配置的 `package.json` 依赖和组合包选择中移除。
2. 在 `cordis.patch.yml` 与覆盖文件中，删除 id 为 `feishu`、`wecom`、`dingtalk`、`tencent-meeting` 与 `tencent-docs` 的条目。
3. 如需使用 Notion 或 Linear，打开 **插件 → 集成** 或该插件的页面，开启插件并连接账户。此前保存的连接会继续使用。
