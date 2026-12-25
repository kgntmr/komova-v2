---
kind: upgrade-guide
description: "`agent-instructions` 行不再接受 `kmvHome`；指令加载始终从 `$KMV_HOME` 或 `~/.kmv` 解析 komova home。"
---

# 指令加载只解析一个 komova home

[English](guide.md) | 中文

## 变更

`@komova/kmv-agent-instructions` 移除了 `kmvHome` 配置字段。该插件通过 `@komova/kmv-home-paths` 的 `resolveKmvHome()` 解析 komova home，与 komova 其他消费方一致：`$KMV_HOME` 已设置且非空白时以它为准，否则使用 `~/.kmv`，并展开波浪号。

`cordis.yml`、profile patch 或 `--patch` overlay 中 `agent-instructions` 行上残留的 `kmvHome` 不再有任何效果：该行会保留这个多余键，插件忽略它，指令加载跟随进程 home。其他 provider（如 `kmv-skill-filesystem`、`kmv-shell-env`）保留各自的 home 字段；本次删除只覆盖指令加载器。

## 迁移

1. 从 `cordis.yml`、`$KMV_HOME/cordis.patch.yml`、`$KMV_HOME/profiles/<profile>/cordis.patch.yml` 以及任何 `--patch` overlay 的 `agent-instructions` 行中删除 `kmvHome`。
2. 若该覆盖原本指向非默认 home，改为在进程中导出 `KMV_HOME`，让所有 komova 消费方读取同一个 home。
3. 用 `kmv --profile <profile> --dump-config` 确认 `agent-instructions` 行只剩其余字段，并确认新会话的首次请求在该文件存在时显示 `Instructions from: $KMV_HOME/AGENTS.md`（或 `~/.kmv/AGENTS.md`）。
