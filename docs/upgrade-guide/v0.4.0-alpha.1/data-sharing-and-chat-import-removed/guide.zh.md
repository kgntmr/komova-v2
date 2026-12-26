---
kind: upgrade-guide
description: "向 DeepSeek 上传会话日志和 DeepSeek 对话导入功能已移除，相关设置与插件一并删除。"
---

# 会话日志上传与 DeepSeek 对话导入已移除

[English](guide.md) | 中文

## 变更

Komova 不再向 DeepSeek 上传会话日志。`dsh_session_log` 请求字段、`x-deepseek-harness-session-type` 与 `x-deepseek-harness-subagent-parent-session-id` 标头，以及 `KMV_SESSION_LOG_ALLOW_CUSTOM_ENDPOINTS` 变量均已删除。反馈保存在会话日志中，只会经由默认关闭的 OTel 会话上传离开本机。

从 DeepSeek 导出文件导入对话的功能也已删除，包括 `ctx.komovaAccount.openChatHistoryExport()`。**设置 → 通用设置 → 数据管理** 不再存在，其插件插槽 `settings.general.group.data.item` 同样删除。

删除的包为 `@komova/kmv-session-log-deepseek`、`@komova/kmv-client-ui-settings-session-log` 和 `@komova/kmv-deepseek-chat-import`。

已有会话仍可打开。此前导入的会话保留为普通会话，`session-log-deepseek/delivery-accepted` 事件仍可读取。

## 迁移

1. 在 `cordis.patch.yml` 与 overlay 中删除 id 为 `session-log-deepseek`、`ui-settings-session-log` 或 `deepseek-chat-import` 的条目。残留的覆盖条目只会记录 `patch: entry … not found`；残留的、插入已删除包的 `insert` 条目会加载失败。
2. 曾在 `settings.general.group.data.item` 注册配置行的插件，改为注册到 `settings.general.item` 或自建分组。调用过 `ctx.sessionLogDeepSeek.registerExclusion()` 的插件删除该调用。
3. 运行 `kmv web --dump-config`，确认三个 id 均未出现。
