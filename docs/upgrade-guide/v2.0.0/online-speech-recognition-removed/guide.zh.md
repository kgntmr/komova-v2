---
kind: upgrade-guide
description: "语音输入已移除 DeepSeek 在线语音识别；现在只使用本地 SenseVoice 模型识别。"
---

# 语音输入已移除在线语音识别

[English](guide.md) | 中文

## 变更

可选的语音输入组合包不再包含 DeepSeek 在线识别，`@komova/kmv-speech-to-text-deepseek` 包已删除。录音不会发送到任何在线服务。

语音输入现在需要本地 SenseVoice 模型，可在 **插件 → 语音输入** 中下载一次。Windows ARM64 不支持该模型，因此在该平台上语音输入没有可用的识别器。此前保存的在线服务选择在你改选之前不会匹配任何服务。

## 迁移

1. 在 `cordis.patch.yml` 与覆盖文件中，删除 id 为 `speech-to-text-deepseek` 的条目，并从 `speech-to-text` 的 `autoOrder` 或 `defaultProvider` 中移除 `deepseek-asr`。
2. 如果此前选择了在线服务，打开 **插件 → 语音输入**，在识别服务中选择 SenseVoice 选项并下载本地模型。之后可以改回 **自动**。
