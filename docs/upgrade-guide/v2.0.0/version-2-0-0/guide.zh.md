---
kind: upgrade-guide
description: "Komova 版本现为 2.0.0；peer 版本范围止于 2 以下的插件会因不兼容而被拒绝。"
---

# Komova 版本为 2.0.0

[English](guide.md) | 中文

## 变更

Komova 从 0.4 预发布版本线升级到 2.0.0，插件页面不再显示 Komova 自身各包的版本。对 Komova 各包的 `peerDependencies` 只允许 0.x 版本的插件会因不兼容而被拒绝。版本豁免记录的是确切的运行时版本，因此此前版本的豁免不再生效。

## 迁移

1. 在你维护的插件中，将每个 Komova peer 版本范围放宽到包含 `^2.0.0`。
2. 若要继续运行尚未更新的插件，执行 `kmv plugin --profile <profile> allow-version <package@version> --kmv-version 2.0.0 --accept-risk`。
