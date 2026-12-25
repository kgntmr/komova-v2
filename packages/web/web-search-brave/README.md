---
description: "The Brave Search backend for ctx.web: how to add a key, what one search sends, and which limits apply."
kind: "package-reference"
---

# @komova/kmv-web-search-brave

English | [中文](README.zh.md)

## Summary

With `kmv-web-search-brave`, Komova searches the public web through the Brave Search API using the user's own key. It registers as the `brave-search` provider of the web service (`ctx.web`), and an automatic search uses it on every model as soon as a key is configured. The key goes only to the Brave endpoint, and nothing is requested until the model or a caller runs a search. Brave bills searches to that key.

## Table of Contents

- [Use this package](#use-this-package)
- [Understand the implementation](#understand-the-implementation)
- [Further Exploration](#further-exploration)
- [Model Experience](#model-experience)
- [Known Limitations and Deferred Work](#known-limitations-and-deferred-work)
- [Dev Note](#dev-note)

-----

<a id="use-this-package"></a>
## Use this package

The base composition mounts this provider. Add a key under **Plugins → Web search and fetch → Brave Search**, or set the `BRAVE_API_KEY` environment variable before starting Komova.

```yaml
- name: '@komova/kmv-web'
- name: '@komova/kmv-web-search-brave'
```

| Field | Default | Meaning |
|---|---|---|
| `apiKeyEnv` | `BRAVE_API_KEY` | Credential reference that holds the key |
| `count` | `10` | Results requested per search, from 1 through 20 |
| `baseURL` | `https://api.search.brave.com/res/v1` | API base; `/web/search` is appended |

The generated [configuration catalog](../../../docs/config-catalog.md#komovakmv-web-search-brave) lists every accepted field. Settings changes apply to the next search.

### What one search sends

Each search is one `GET` request with the query, the result count, and the key in the `x-subscription-token` header. A query keeps at most 50 words and 400 characters, the most the API accepts. Redirects fail, so the key never follows one.

### Failures

| Code | Meaning |
|---|---|
| `WEB_PROVIDER_CREDENTIAL_MISSING` | No key is configured |
| `WEB_PROVIDER_MISCONFIGURED` | The key contains characters a key cannot have |
| `WEB_PROVIDER_ERROR` | Brave refused the request, a limit was reached, or the response was invalid |
| `WEB_ABORTED` | The search was cancelled |

-----

<a id="understand-the-implementation"></a>
## Understand the implementation

<details>
<summary>Implementation internals — click to expand</summary>

| File | Role |
|---|---|
| [`src/index.ts`](src/index.ts) | Plugin entry: config schema and provider registration |
| [`src/provider.ts`](src/provider.ts) | Request, query bounds, response validation, and failure messages |

`ready()` reports whether a key is configured without reading it. The web service uses that answer to prefer Brave only while a key exists.

</details>

-----

<a id="further-exploration"></a>
## Further Exploration

- [kmv-web](../web/README.md#provider-selection) — how the web service chooses a search provider.
- [Web search settings](../../client/ui-settings-web-search/README.md) — the page that stores the key and the result count.
- [Web subsystem](../../../docs/subsystems/web.md) — the shared request, result, and error vocabulary.

-----

<a id="model-experience"></a>
## Model Experience

Indirectly, through `kmv-tool-web`, which renders the result titles, addresses, dates, and descriptions. Failures reach the model as the messages of this provider, which name what the user can change.

#### KV Cache effect

No direct invalidation; the named consumer owns any request-prefix changes.

## Known Limitations and Deferred Work

<a id="known-limitations-and-deferred-work"></a>

- **Web results only** — news, images, and videos in a Brave response are ignored.
- **No filters** — country, language, and freshness use the Brave defaults.

<a id="dev-note"></a>
### Dev Note

<details>
<summary>Working context for maintainers — click to expand</summary>

None.

</details>
