---
description: "ctx.web 的 Brave Search 后端：如何添加密钥、一次搜索发送什么，以及适用哪些上限。"
kind: "package-reference"
---

# @komova/kmv-web-search-brave

[English](README.md) | 中文

## 概述

`kmv-web-search-brave` 让 Komova 使用用户自己的密钥通过 Brave Search API 搜索公共网页。它注册为 web 服务（`ctx.web`）的 `brave-search` 提供方；配置密钥后，自动选择的搜索在所有模型上都使用它。密钥只发送到 Brave 端点，模型或调用方执行搜索之前不会发出任何请求。Brave 按该密钥对搜索计费。

## 目录

- [使用此包](#use-this-package)
- [理解实现](#understand-the-implementation)
- [进一步探索](#further-exploration)
- [模型体验](#model-experience)
- [已知限制与后续工作](#known-limitations-and-deferred-work)
- [开发备注](#dev-note)

-----

<a id="use-this-package"></a>
## 使用此包

base 组合已挂载此提供方。在**插件 → 网页搜索与获取 → Brave Search** 中添加密钥，或在启动 Komova 前设置 `BRAVE_API_KEY` 环境变量。

```yaml
- name: '@komova/kmv-web'
- name: '@komova/kmv-web-search-brave'
```

| 字段 | 默认值 | 含义 |
|---|---|---|
| `apiKeyEnv` | `BRAVE_API_KEY` | 存放密钥的凭据引用 |
| `count` | `10` | 每次搜索请求的结果数，1 到 20 |
| `baseURL` | `https://api.search.brave.com/res/v1` | API 基础地址；其后追加 `/web/search` |

生成的[配置目录](../../../docs/config-catalog.zh.md#komovakmv-web-search-brave)列出全部可用字段。设置修改对下一次搜索生效。

### 一次搜索发送什么

每次搜索是一个 `GET` 请求，包含查询、结果数，以及 `x-subscription-token` 请求头中的密钥。查询最多保留 50 个词和 400 个字符，即该 API 接受的上限。重定向会失败，因此密钥不会随之转发。

### 失败

| 代码 | 含义 |
|---|---|
| `WEB_PROVIDER_CREDENTIAL_MISSING` | 未配置密钥 |
| `WEB_PROVIDER_MISCONFIGURED` | 密钥包含不可能出现在密钥中的字符 |
| `WEB_PROVIDER_ERROR` | Brave 拒绝了请求、达到上限，或响应无效 |
| `WEB_ABORTED` | 搜索已取消 |

-----

<a id="understand-the-implementation"></a>
## 理解实现

<details>
<summary>实现细节——点击展开</summary>

| 文件 | 作用 |
|---|---|
| [`src/index.ts`](src/index.ts) | 插件入口：配置 schema 与提供方注册 |
| [`src/provider.ts`](src/provider.ts) | 请求、查询上限、响应校验与失败消息 |

`ready()` 报告是否已配置密钥，不读取密钥本身。web 服务据此仅在存在密钥时优先使用 Brave。

</details>

-----

<a id="further-exploration"></a>
## 进一步探索

- [kmv-web](../web/README.zh.md#provider-selection)：web 服务如何选择搜索提供方。
- [网页搜索设置](../../client/ui-settings-web-search/README.zh.md)：保存密钥与结果数的页面。
- [Web 子系统](../../../docs/subsystems/web.zh.md)：共用的请求、结果与错误词汇。

-----

<a id="model-experience"></a>
## 模型体验

通过 `kmv-tool-web` 间接影响：该工具渲染结果的标题、地址、日期与描述。失败以本提供方的消息到达模型，消息说明用户可以修改什么。

#### 对 KV Cache 的影响

不直接造成失效；请求前缀的变化由上述消费方负责。

## 已知限制与后续工作

<a id="known-limitations-and-deferred-work"></a>

- **仅网页结果**：忽略 Brave 响应中的新闻、图片与视频。
- **没有筛选条件**：国家、语言与时效使用 Brave 的默认值。

<a id="dev-note"></a>
### 开发备注

<details>
<summary>维护者工作上下文——点击展开</summary>

无。

</details>
