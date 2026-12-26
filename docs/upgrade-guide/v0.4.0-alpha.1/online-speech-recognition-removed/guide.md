---
kind: upgrade-guide
description: "The DeepSeek online speech recognition provider is removed from Voice input; recognition now runs only with the local SenseVoice model."
---

# Online speech recognition is removed from Voice input

English | [中文](guide.zh.md)

## Change

The optional Voice input bundle no longer includes DeepSeek online recognition, and the package `@komova/kmv-speech-to-text-deepseek` is removed. No recording is sent to an online service.

Voice input now needs the local SenseVoice model, downloaded once from **Plugins → Voice input**. Windows ARM64 does not support that model, so Voice input has no recognizer there. A saved choice of the online service selects no provider until you choose another one.

## Migration

1. In `cordis.patch.yml` and overlays, delete entries with the id `speech-to-text-deepseek`, and remove `deepseek-asr` from `autoOrder` or `defaultProvider` of `speech-to-text`.
2. If the online service was selected, open **Plugins → Voice input**, choose the SenseVoice option under Recognition service, and download the local model. You can switch back to **Automatic** afterwards.
