/** Which kinds a request can authenticate with, in which order, and where each one is sent. */
import { afterEach, describe, expect, it } from 'vitest'
import { KomovaAuthError } from '@komova/kmv-komova-auth'
import { disposeMounted, mount, request, summary } from './komova.ts'

const OFFICIAL = 'https://api.deepseek.com/v1/tools/search'
const ROUTE = 'https://route.deepseek.test/anthropic'
const ACCOUNT = 'https://account.deepseek.test/anthropic'

afterEach(disposeMounted)

describe('billing order', () => {
  it.each([
    ['api-key', undefined, ['api-key']],
    ['api-key', 'komova-account', ['api-key']],
    ['account', 'deepseek-official', ['account']],
    ['auto', 'deepseek-official', ['api-key']],
    ['auto', 'komova-account', ['account', 'api-key']],
    ['auto', 'moonshotai', ['api-key', 'account']],
    ['auto', undefined, ['api-key', 'account']],
    [undefined, undefined, ['api-key', 'account']],
  ] as const)('tries %j billing on route %j as %j while both DeepSeek model routes are connected', async (billing, route, kinds) => {
    const ctx = await mount()
    ctx.effect(() => ctx.komovaAuth.connect('api-key', 'deepseek-official', () => ({ baseURL: ROUTE })))
    ctx.effect(() => ctx.komovaAuth.connect('account', 'komova-account', () => ({ baseURL: ACCOUNT })))
    const entries = ctx.komovaAuth.candidates(request({ ...billing === undefined ? {} : { billing }, route }))
    expect(entries.map(entry => entry.kind)).toEqual(kinds)
  })

  it('tries the sign-in first in a conversation on the connected account route, then the API key', async () => {
    const ctx = await mount()
    ctx.effect(() => ctx.komovaAuth.connect('account', 'komova-account', () => ({ baseURL: ACCOUNT })))
    expect(summary(ctx.komovaAuth.candidates(request({ route: 'komova-account' })))).toEqual([
      'account https://account.deepseek.test/v1/tools/search', `api-key ${OFFICIAL}`,
    ])
  })

  it.each(['komova-account', 'deepseek-official'])('orders a conversation on route %j as on any other route while no plugin connected that route', async (route) => {
    const ctx = await mount()
    expect(summary(ctx.komovaAuth.candidates(request({ route })))).toEqual([`api-key ${OFFICIAL}`, `account ${OFFICIAL}`])
  })

  it('never offers a kind the destination does not accept', async () => {
    const ctx = await mount()
    expect(summary(ctx.komovaAuth.candidates(request({ accepts: ['api-key'], destination: { path: '/v1/tools/asr' } }))))
      .toEqual(['api-key https://api.deepseek.com/v1/tools/asr'])
    expect(ctx.komovaAuth.candidates(request({ accepts: ['api-key'], billing: 'account' }))).toEqual([])
  })

  it('names the kind a route bills by the id its plugin connected, for as long as that plugin stays mounted', async () => {
    const ctx = await mount()
    const kinds = () => ['gateway', 'komova-account', 'deepseek-official', undefined].map(route => ctx.komovaAuth.routeKind(route))
    expect(kinds()).toEqual([undefined, undefined, undefined, undefined])
    ctx.effect(() => ctx.komovaAuth.connect('api-key', 'gateway', () => ({ baseURL: ROUTE })))
    const account = await ctx.plugin({ name: 'account-route', inject: ['komovaAuth'], apply: (scope: typeof ctx) => {
      scope.effect(() => scope.komovaAuth.connect('account', 'komova-account', () => ({ baseURL: ACCOUNT })))
    } })
    expect(kinds()).toEqual(['api-key', 'account', undefined, undefined])
    await account.dispose()
    expect(kinds()).toEqual(['api-key', undefined, undefined, undefined])
  })
})

describe('connections', () => {
  it('sends each kind to the origin of the deployment its model route plugin connected', async () => {
    const ctx = await mount()
    ctx.effect(() => ctx.komovaAuth.connect('api-key', 'deepseek-official', () => ({ baseURL: ROUTE })))
    ctx.effect(() => ctx.komovaAuth.connect('account', 'komova-account', () => ({ baseURL: ACCOUNT })))
    expect(summary(ctx.komovaAuth.candidates(request()))).toEqual([
      'api-key https://route.deepseek.test/v1/tools/search', 'account https://account.deepseek.test/v1/tools/search',
    ])
  })

  it('reads the connected settings for each request', async () => {
    const ctx = await mount()
    let baseURL = ROUTE
    ctx.effect(() => ctx.komovaAuth.connect('api-key', 'deepseek-official', () => ({ baseURL })))
    baseURL = 'https://next.deepseek.test/anthropic'
    expect(summary(ctx.komovaAuth.candidates(request({ billing: 'api-key' })))).toEqual(['api-key https://next.deepseek.test/v1/tools/search'])
  })

  it('removes a connection with the plugin that made it', async () => {
    const ctx = await mount()
    const plugin = await ctx.plugin({ name: 'route', inject: ['komovaAuth'], apply: (scope: typeof ctx) => {
      scope.effect(() => scope.komovaAuth.connect('api-key', 'deepseek-official', () => ({ baseURL: ROUTE })))
    } })
    expect(summary(ctx.komovaAuth.candidates(request({ billing: 'api-key' })))).toEqual(['api-key https://route.deepseek.test/v1/tools/search'])
    await plugin.dispose()
    expect(summary(ctx.komovaAuth.candidates(request({ billing: 'api-key' })))).toEqual([`api-key ${OFFICIAL}`])
  })

  it('refuses a second connection of one kind', async () => {
    const ctx = await mount()
    ctx.effect(() => ctx.komovaAuth.connect('account', 'komova-account', () => ({ baseURL: ACCOUNT })))
    expect(() => ctx.komovaAuth.connect('account', 'another-account-route', () => ({ baseURL: ROUTE })))
      .toThrow(expect.objectContaining({ constructor: KomovaAuthError, code: 'DUPLICATE_CONNECTION' }))
  })

  it('prefers the connection a request carries over the connected one', async () => {
    const ctx = await mount()
    ctx.effect(() => ctx.komovaAuth.connect('api-key', 'deepseek-official', () => ({ baseURL: ROUTE })))
    const own = { 'api-key': { baseURL: 'https://own.deepseek.test/api/v1/tools' } }
    expect(summary(ctx.komovaAuth.candidates(request({ billing: 'api-key', connections: own })))).toEqual(['api-key https://own.deepseek.test/v1/tools/search'])
  })

  it('marks a kind unresolved when its connected settings do not resolve or name no URL', async () => {
    const ctx = await mount()
    const failure = new Error('settings do not resolve')
    ctx.effect(() => ctx.komovaAuth.connect('api-key', 'deepseek-official', () => { throw failure }))
    ctx.effect(() => ctx.komovaAuth.connect('account', 'komova-account', () => ({ baseURL: 'not a url' })))
    const [key, account] = ctx.komovaAuth.candidates(request())
    expect(key).toEqual({ kind: 'api-key', unresolved: 'connection', error: failure })
    expect(account).toMatchObject({ kind: 'account', unresolved: 'connection' })
  })
})
