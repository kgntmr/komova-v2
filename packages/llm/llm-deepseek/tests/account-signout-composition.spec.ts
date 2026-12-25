/**
 * Real Loader composition of the account service, the account route, and the Agent loop against a loopback DeepSeek
 * stand-in: a sign-out ends the requests that carry its token, whether or not their route is still mounted.
 */
import { once } from 'node:events'
import { createServer, type IncomingHttpHeaders } from 'node:http'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { afterEach, expect, it, vi } from 'vitest'
import * as NativeToolRegistry from '@komova/kmv-tool-registry-native'
import { Context } from '@komova/cordis'
import Include from '@komova/cordis-plugin-include'
import Loader from '@komova/cordis-plugin-loader'
import AgentRegistry from '@komova/kmv-agent'
import AgentLoop from '@komova/kmv-agent-loop'
import AuthorizationService from '@komova/kmv-authorization'
import { brandString } from '@komova/kmv-brand'
import { credentialKey } from '@komova/kmv-credentials'
import LocalCredentials from '@komova/kmv-credentials-local'
import KomovaAccount, { type AccountClientMetadata } from '@komova/kmv-komova-account'
import LlmRuntime, { APP_IDENTITY, type StreamChunk } from '@komova/kmv-llm'
import * as AccountRoute from '@komova/kmv-llm-komova-account'
import KomovaAuth from '@komova/kmv-komova-auth'
import { type SessionId } from '@komova/kmv-session'
import SessionStore from '@komova/kmv-session-store'
import PersistedSessionDataService from '@komova/kmv-session-data-persisted'
import SessionProjectionRegistry from '@komova/kmv-session-projection'
import SystemPrompt from '@komova/kmv-system-prompt'
import ToolRuntime from '@komova/kmv-tools'
import { profileComposition } from '../../../settings/settings/tests/profile-composition.ts'
import { sourceModuleLoader, sse, start, user } from './helpers.ts'

const PROVIDER = 'komova-account'
const MODEL = 'deepseek-flash'
const CLIENT: AccountClientMetadata = { version: '1.2.3', locale: 'en', timezoneOffsetSeconds: 28_800 }
const SIGNED_OUT = { kind: 'aborted', reason: { kind: 'hook', reason: 'komova-account/signed-out' } }

const cleanup: Array<() => Promise<unknown>> = []
afterEach(async () => {
  while (cleanup.length) await cleanup.pop()!()
  vi.unstubAllEnvs()
})

/** One open Messages response of the stand-in. */
interface OpenResponse {
  readonly headers: IncomingHttpHeaders
  /** Text deltas written so far. */
  deltas: number
  /** Settles when the client closes the response. */
  closed: Promise<undefined>
}

/** Loopback DeepSeek stand-in: the account listing, the logout call, and Messages responses that stream until closed. */
async function upstream() {
  const responses: OpenResponse[] = []
  const listings: IncomingHttpHeaders[] = []
  const http = createServer((request, response) => {
    request.resume()
    request.once('end', () => {
      if (request.method === 'GET' && request.url === '/models') {
        listings.push(request.headers)
        response.setHeader('content-type', 'application/json')
        response.end(JSON.stringify({ data: [{
          id: MODEL, name: 'DeepSeek-V4.1-Flash', context_window: 1_048_576, max_output_tokens: 100_000,
          input_modalities: ['text'], output_modalities: ['text'], api_capabilities: { anthropic_messages: {} },
        }] }))
        return
      }
      if (request.url === '/auth-api/v0/users/logout') {
        response.setHeader('content-type', 'application/json')
        response.end(JSON.stringify({ code: 0, data: { biz_code: 0, biz_data: null } }))
        return
      }
      if (request.url !== '/anthropic/v1/messages') { response.writeHead(404).end('{}'); return }
      const closed = Promise.withResolvers<undefined>()
      const open: OpenResponse = { headers: request.headers, deltas: 0, closed: closed.promise }
      responses.push(open)
      response.writeHead(200, { 'content-type': 'text/event-stream' })
      response.write(sse([start, { type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } }]))
      const timer = setInterval(() => {
        response.write(sse([{ type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: 'x' } }]))
        open.deltas += 1
      }, 10)
      response.once('close', () => { clearInterval(timer); closed.resolve(undefined) })
    })
  })
  http.listen(0, '127.0.0.1')
  await once(http, 'listening')
  const address = http.address()
  if (address === null || typeof address === 'string') throw new Error('missing loopback port')
  cleanup.push(async () => {
    http.closeAllConnections()
    await new Promise<void>((resolve) => { http.close(() => { resolve() }) })
  })
  /** The first Messages response once it has streamed `count` more deltas. */
  const streaming = async (count: number): Promise<OpenResponse> => {
    const from = responses[0]?.deltas ?? 0
    await vi.waitFor(() => { expect(responses[0]?.deltas).toBeGreaterThanOrEqual(from + count) }, { timeout: 10_000, interval: 5 })
    return responses[0]!
  }
  return { origin: `http://127.0.0.1:${String(address.port)}`, listings, streaming }
}

/** Boot the profile through the Loader with a signed-in account whose inference origin is the stand-in. */
async function boot(origin: string) {
  const home = await mkdtemp(join(tmpdir(), 'kmv-account-signout-'))
  cleanup.push(() => rm(home, { recursive: true, force: true }))
  vi.stubEnv('KMV_HOME', home)
  vi.stubEnv('DEEPSEEK_BASE_URL', '')
  const ctx = new Context()
  cleanup.push(() => ctx.fiber.dispose())
  const modules = new Map<string, { module: unknown; config?: object }>([
    ['@komova/kmv-llm', { module: LlmRuntime }], ['@komova/kmv-session-store', { module: SessionStore }], ['@komova/kmv-session-data-persisted', { module: PersistedSessionDataService }],
    ['@komova/kmv-session-projection', { module: SessionProjectionRegistry }], ['@komova/kmv-system-prompt', { module: SystemPrompt }],
    ['@komova/kmv-tools', { module: ToolRuntime }], ['@komova/kmv-tool-registry-native', { module: NativeToolRegistry }],
    ['@komova/kmv-agent', { module: AgentRegistry }], ['@komova/kmv-agent-loop', { module: AgentLoop, config: {} }],
    ['@komova/kmv-credentials-local', { module: LocalCredentials, config: { path: join(home, '.credentials.yaml'), watch: false } }],
    ['@komova/kmv-authorization', { module: AuthorizationService }],
    ['@komova/kmv-komova-account', { module: KomovaAccount, config: {
      platformOrigin: origin, inferenceOrigin: origin, allowLoopbackHttp: true, logoutRetryDelayMs: 1,
    } }],
    ['@komova/kmv-komova-auth', { module: KomovaAuth }],
    ['@komova/kmv-llm-komova-account', { module: AccountRoute, config: { baseURL: `${origin}/anthropic` } }],
  ])
  await writeFile(join(home, 'cordis.yml'), JSON.stringify(
    [...modules].map(([name, { config }]) => ({ name, ...config === undefined ? {} : { config } })),
  ))
  // The importer supplies source modules while Loader still owns configuration and effects.
  for (const name of modules.keys()) {
    const directory = join(home, 'node_modules', name)
    await mkdir(directory, { recursive: true })
    await writeFile(join(directory, 'package.json'), JSON.stringify({ name, version: '0.1.3-alpha.1', type: 'module' }))
  }
  ctx.baseUrl = pathToFileURL(home).href + '/'
  await ctx.plugin(Loader)
  ctx.loader.builtins.include = Include
  ctx.loader.internal = sourceModuleLoader(async (name) => {
    const found = modules.get(name)
    if (found === undefined) throw new Error(`unexpected module ${name}`)
    return found.module
  })
  const patchPath = await profileComposition(ctx, home, join(home, 'cordis.yml'))
  await ctx.credentials.modifyRecord(credentialKey('komova-account-platform', 'default'), () => Promise.resolve({
    kind: 'grant', payload: { version: 1, issuer: origin, token: 'test-platform-grant' },
  }))
  /** Switch the account route off through the profile patch, as the plugin switch does. */
  const disableRoute = async (): Promise<void> => {
    await writeFile(patchPath, '- id: llm-komova-account\n  disabled: true\n')
    await ctx.hmr.runExclusive(() => ctx.hmr.reconcileProfile())
  }
  return { ctx, disableRoute }
}

const routeListed = (ctx: Context): boolean => ctx.llm.listProviders().some(provider => provider.id === PROVIDER)

it.each([
  { route: 'mounted', disable: false },
  { route: 'disabled', disable: true },
])('ends a streaming account turn at sign-out with the signed-out cause while its route is $route', async ({ disable }) => {
  const http = await upstream()
  const { ctx, disableRoute } = await boot(http.origin)
  const agent = await ctx.agentLoop.create(brandString<SessionId>(`signout-${String(disable)}`), { provider: PROVIDER, model: MODEL })
  agent.followup(user())
  const { headers } = await http.streaming(2)
  const expectedHeaders = {
    'x-dsh-auth-token': 'test-platform-grant', 'x-client-platform': 'web', 'x-client-version': APP_IDENTITY.version,
  }
  expect(headers).toMatchObject(expectedHeaders)
  expect(headers).not.toHaveProperty('x-api-key')
  expect(http.listings).toContainEqual(expect.objectContaining(expectedHeaders))
  if (disable) {
    // Disabling returns while the turn runs, and neither stops the turn nor closes its response.
    await disableRoute()
    expect(routeListed(ctx)).toBe(false)
    await http.streaming(2)
    expect(agent.status).toBe('running')
  }
  const response = await http.streaming(0)
  await ctx.komovaAccount.signOut(CLIENT)
  await agent.whenIdle()
  await response.closed
  const end = agent.session.snapshotEvents().at(-1)
  expect({ type: end?.type, reason: (end?.data as { reason?: unknown }).reason }).toEqual({ type: 'turn/end', reason: SIGNED_OUT })
})

it('ends an account model request outside an Agent turn at sign-out, as a sign-in failure', async () => {
  const http = await upstream()
  const { ctx } = await boot(http.origin)
  const chunks: StreamChunk[] = []
  const consumed = (async () => {
    for await (const chunk of ctx.llm.stream({ provider: PROVIDER, model: MODEL, messages: [user()] })) chunks.push(chunk)
  })()
  const response = await http.streaming(2)
  await ctx.komovaAccount.signOut(CLIENT)
  await consumed
  await response.closed
  expect(chunks.at(-1)).toMatchObject({ type: 'finish', reason: { kind: 'error', failure: {
    code: 'ACCOUNT_SIGN_IN_REQUIRED',
    message: 'The Komova account signed out before this request finished. Sign in to Komova to use the account provider.',
  } } })
})
