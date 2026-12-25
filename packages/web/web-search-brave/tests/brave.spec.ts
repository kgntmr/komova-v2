/** Brave Search provider against a real local HTTP server: request shape, key handling, results, and failures. */
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterEach, describe, expect, it, onTestFinished } from 'vitest'
import { Context } from '@komova/cordis'
import WebRuntime from '@komova/kmv-web'
import * as bravePlugin from '@komova/kmv-web-search-brave'
import { boundedQuery, BraveSearchProvider, mapBraveResponse, type BraveSearchOptions } from '../src/provider.ts'
import { liveConfig } from '../../../settings/settings/tests/live-config.ts'

const KEY = 'brave-test-key'

interface Seen { url: URL; method: string | undefined; token: string | string[] | undefined }

/** Serve `answer` on loopback and record what reaches it. */
async function serve(answer: (request: IncomingMessage, response: ServerResponse) => void): Promise<{ baseURL: string; seen: Seen[] }> {
  const seen: Seen[] = []
  const server = createServer((request, response) => {
    seen.push({
      url: new URL(request.url ?? '/', 'http://fixture.test'), method: request.method, token: request.headers['x-subscription-token'],
    })
    answer(request, response)
  })
  await new Promise<void>((resolve) => { server.listen(0, '127.0.0.1', resolve) })
  onTestFinished(() => { server.closeAllConnections(); server.close() })
  return { baseURL: `http://127.0.0.1:${(server.address() as AddressInfo).port}/res/v1`, seen }
}

function json(status: number, body: unknown) {
  return (_request: IncomingMessage, response: ServerResponse): void => {
    response.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(body))
  }
}

function provider(options: Partial<BraveSearchOptions>): BraveSearchProvider {
  return new BraveSearchProvider(() => ({
    baseURL: 'http://127.0.0.1:1', count: 10, apiKeyEnv: 'BRAVE_API_KEY',
    resolveKey: () => Promise.resolve(KEY), keyConfigured: () => Promise.resolve(true), ...options,
  }))
}

const RESULTS = { web: { results: [
  { url: 'https://a.test/one', title: 'One', description: 'First result.', page_age: '2026-12-01T00:00:00' },
  { url: 'https://b.test/two' },
] } }

describe('Brave Search request', () => {
  it('sends the query, the bounded count, and the key in its own header', async () => {
    const { baseURL, seen } = await serve(json(200, RESULTS))
    const result = await provider({ baseURL }).search({ query: '  komova   news ', maxResults: 5 })
    expect(seen).toHaveLength(1)
    expect(seen[0]).toMatchObject({ method: 'GET', token: KEY })
    expect(seen[0]!.url.pathname).toBe('/res/v1/web/search')
    expect(Object.fromEntries(seen[0]!.url.searchParams)).toEqual({ q: 'komova news', count: '5', text_decorations: 'false' })
    expect(result).toEqual({
      truncated: false,
      sources: [
        { url: 'https://a.test/one', title: 'One', snippet: 'First result.', publishedAt: '2026-12-01T00:00:00' },
        { url: 'https://b.test/two' },
      ],
    })
  })

  it('bounds a query to 50 words and 400 characters', () => {
    expect(boundedQuery(Array.from({ length: 60 }, () => 'w').join(' ')).split(' ')).toHaveLength(50)
    expect(boundedQuery('x'.repeat(500))).toHaveLength(400)
  })

  it('does not follow a redirect, so the key stays with the configured host', async () => {
    const target = await serve(json(200, RESULTS))
    const origin = await serve((_request, response) => { response.writeHead(302, { location: `${target.baseURL}/web/search` }).end() })
    await expect(provider({ baseURL: origin.baseURL }).search({ query: 'q' })).rejects.toMatchObject({ code: 'WEB_PROVIDER_ERROR' })
    expect(target.seen).toEqual([])
  })
})

describe('Brave Search key', () => {
  it.each([undefined, '', '  '])('names the setting to change when the key is %j', async (key) => {
    const error = await provider({ resolveKey: () => Promise.resolve(key) }).search({ query: 'q' }).catch((failure: unknown) => failure)
    expect(error).toMatchObject({ code: 'WEB_PROVIDER_CREDENTIAL_MISSING' })
    expect(String(error)).toContain('BRAVE_API_KEY')
  })

  it('refuses an unusable key without quoting it', async () => {
    const error = await provider({ resolveKey: () => Promise.resolve('se\ncret') }).search({ query: 'q' }).catch((failure: unknown) => failure)
    expect(error).toMatchObject({ code: 'WEB_PROVIDER_MISCONFIGURED' })
    expect(String(error)).not.toContain('cret')
  })

  it('answers not ready when the credential store cannot be read', async () => {
    await expect(provider({ keyConfigured: () => Promise.reject(new Error('store down')) }).ready()).resolves.toBe(false)
  })
})

describe('Brave Search failures', () => {
  it.each([
    [422, { error: { code: 'SUBSCRIPTION_TOKEN_INVALID', detail: 'The provided subscription token is invalid.' } }, 'check the Brave Search API key'],
    [401, 'not an object', 'check the Brave Search API key'],
    [429, { error: { code: 'RATE_LIMITED' } }, 'usage limit'],
    [500, {}, 'HTTP 500'],
  ])('reports HTTP %i', async (status, body, message) => {
    const { baseURL } = await serve(json(status, body))
    const error = await provider({ baseURL }).search({ query: 'q' }).catch((failure: unknown) => failure)
    expect(error).toMatchObject({ code: 'WEB_PROVIDER_ERROR' })
    expect(String(error)).toContain(message)
    expect(String(error)).not.toContain(KEY)
  })

  it('reports cancellation before and during the request', async () => {
    const { baseURL, seen } = await serve(() => { controller.abort() })
    const controller = new AbortController()
    await expect(provider({ baseURL }).search({ query: 'q' }, AbortSignal.abort())).rejects.toMatchObject({ code: 'WEB_ABORTED' })
    expect(seen).toEqual([])
    await expect(provider({ baseURL }).search({ query: 'q' }, controller.signal)).rejects.toMatchObject({ code: 'WEB_ABORTED' })
  })

  it('reports cancellation while the body is still arriving', async () => {
    const { baseURL } = await serve((_request, response) => {
      response.writeHead(200, { 'content-type': 'application/json' }).write('{"web":')
      setTimeout(() => { controller.abort() }, 50)
    })
    const controller = new AbortController()
    await expect(provider({ baseURL }).search({ query: 'q' }, controller.signal)).rejects.toMatchObject({ code: 'WEB_ABORTED' })
  })

  it('refuses a successful response that is not JSON', async () => {
    const { baseURL } = await serve((_request, response) => { response.writeHead(200).end('<html>') })
    await expect(provider({ baseURL }).search({ query: 'q' })).rejects.toMatchObject({ code: 'WEB_PROVIDER_ERROR' })
  })

  it('returns titles and descriptions as text, without the HTML escapes the API adds', () => {
    const item = { url: 'https://a.test/?x=1&amp;y=2', title: 'Tom &amp; &#39;Jerry&#x27;', description: '&lt;b&gt; &quot;q&quot; &amp;lt; &#x110000; &nope;' }
    expect(mapBraveResponse({ web: { results: [item] } }).sources).toEqual([
      { url: item.url, title: "Tom & 'Jerry'", snippet: '<b> "q" &lt; &#x110000; &nope;' },
    ])
  })

  it('reads a response without web results as empty and refuses malformed ones', () => {
    expect(mapBraveResponse({ query: {} })).toEqual({ sources: [], truncated: false })
    for (const body of [undefined, [], { web: [] }, { web: { results: {} } }, { web: { results: [{ title: 'no url' }] } }, { web: { results: ['x'] } }]) {
      expect(() => mapBraveResponse(body)).toThrow(expect.objectContaining({ code: 'WEB_PROVIDER_ERROR' }) as Error)
    }
  })
})

describe('web-search-brave plugin', () => {
  const roots: Context[] = []
  afterEach(async () => { for (const ctx of roots.splice(0)) await ctx.fiber.dispose() })

  it('is chosen once its key is set, and follows a saved setting without remounting', async () => {
    const { baseURL, seen } = await serve(json(200, RESULTS))
    const ctx = new Context()
    roots.push(ctx)
    await ctx.plugin(WebRuntime, {})
    ctx.web.registerSearchProvider({
      id: 'deepseek-search-api', available: () => true, search: () => Promise.resolve({ content: 'deepseek', sources: [], truncated: false }),
    })
    const env = `KMV_TEST_BRAVE_${process.pid}`
    const live = await liveConfig(ctx, bravePlugin, { apiKeyEnv: env, baseURL: `${baseURL}/` })
    await expect(ctx.web.search({ query: 'q' })).resolves.toMatchObject({ content: 'deepseek' })
    process.env[env] = KEY
    onTestFinished(() => { Reflect.deleteProperty(process.env, env) })
    await expect(ctx.web.searchReady()).resolves.toBe(true)
    await live.update({ count: 3 })
    expect((await ctx.web.search({ query: 'q' })).sources).toHaveLength(2)
    expect(seen.at(-1)!.url.searchParams.get('count')).toBe('3')
    expect(ctx.web.listProviders().search).toContainEqual(expect.objectContaining({ id: 'brave-search', title: 'Brave Search' }))
  })
})
