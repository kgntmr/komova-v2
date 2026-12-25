/**
 * Brave Search API provider: one GET request per search.
 * @module @komova/kmv-web-search-brave/provider
 */
import { WebError, type WebSearchProvider, type WebSearchRequest, type WebSearchResult } from '@komova/kmv-web'

/** Stable id this provider registers under in the search registry. */
export const BRAVE_SEARCH_PROVIDER_ID = 'brave-search'

/** Default Web Search API base; `/web/search` is appended. */
export const BRAVE_DEFAULT_BASE_URL = 'https://api.search.brave.com/res/v1'

/** Default result count. */
export const BRAVE_DEFAULT_COUNT = 10

/** Most results the Web Search API returns for one request. */
export const BRAVE_MAX_COUNT = 20

/** Longest query the Web Search API accepts, in characters. */
const QUERY_MAX_CHARS = 400

/** Longest query the Web Search API accepts, in words. */
const QUERY_MAX_WORDS = 50

const USER_AGENT = 'komova/0.0.1'

/** Endpoint, credential, and result settings snapshotted for one search. */
export interface BraveSearchOptions {
  /** API base without a trailing slash. */
  baseURL: string
  /** Results requested per search, from 1 through 20; a smaller request bound wins. */
  count: number
  /** Name of the credential reference, shown in recovery messages. */
  apiKeyEnv: string
  /** Read the current key, or `undefined` while none is configured. */
  resolveKey: () => Promise<string | undefined>
  /** Whether a key is configured, without reading its value. */
  keyConfigured: () => Promise<boolean>
}

/** Narrow a remote JSON object. */
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/**
 * Bound a query to what the API accepts: whitespace collapses, and the first 50 words within 400 characters remain.
 * @param query - the query the model wrote.
 * @returns the bounded query.
 */
export function boundedQuery(query: string): string {
  const words = query.trim().split(/\s+/u).slice(0, QUERY_MAX_WORDS).join(' ')
  return Array.from(words).slice(0, QUERY_MAX_CHARS).join('').trimEnd()
}

const NAMED_CHARACTERS: Readonly<Record<string, string>> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }

/** Turn the HTML character references Brave escapes titles and descriptions with back into text. */
function decodeCharacters(value: string): string {
  return value.replace(/&(?:#[xX]([0-9a-fA-F]{1,6})|#([0-9]{1,7})|(amp|lt|gt|quot|apos));/gu,
    (reference: string, hex?: string, decimal?: string, name?: string) => {
      if (name !== undefined) return NAMED_CHARACTERS[name] as string
      const code = hex === undefined ? Number(decimal) : Number.parseInt(hex, 16)
      return code <= 0x10ffff ? String.fromCodePoint(code) : reference
    })
}

/**
 * Validate a Web Search API response and project its web results.
 * @param response - untrusted JSON from the endpoint; it has no `web` section when nothing matched.
 * @returns sources in provider order.
 * @throws {@link WebError} when the response does not contain valid search results.
 */
export function mapBraveResponse(response: unknown): WebSearchResult {
  const invalid = (): WebError => new WebError('Brave Search returned an invalid response body', 'WEB_PROVIDER_ERROR')
  if (!isRecord(response)) throw invalid()
  if (response.web === undefined || response.web === null) return { sources: [], truncated: false }
  if (!isRecord(response.web) || !Array.isArray(response.web.results)) throw invalid()
  const text = (value: unknown): string | undefined => typeof value === 'string' && value.length > 0 ? value : undefined
  const sources = response.web.results.map((item: unknown) => {
    const url = isRecord(item) ? text(item.url) : undefined
    if (!isRecord(item) || url === undefined) throw invalid()
    const title = text(item.title)
    const snippet = text(item.description)
    const publishedAt = text(item.page_age)
    return {
      url,
      ...title === undefined ? {} : { title: decodeCharacters(title) },
      ...snippet === undefined ? {} : { snippet: decodeCharacters(snippet) },
      ...publishedAt === undefined ? {} : { publishedAt },
    }
  })
  return { sources, truncated: false }
}

/** Whether the search is cancelled, read again at each call. */
function aborted(signal: AbortSignal | undefined): boolean {
  return signal?.aborted === true
}

/** The failure a cancelled search reports. */
function searchAborted(cause: unknown): WebError {
  return new WebError('web search was aborted', 'WEB_ABORTED', { cause })
}

/**
 * Search through the Brave Web Search API. HTTP redirects fail as `WEB_PROVIDER_ERROR`, so the key never
 * follows one.
 */
export class BraveSearchProvider implements WebSearchProvider {
  readonly id = BRAVE_SEARCH_PROVIDER_ID
  /** Display name in provider menus. */
  readonly title = 'Brave Search'
  /** Picker description: what this provider needs and what it costs. */
  readonly description: NonNullable<WebSearchProvider['description']> = {
    en: 'Needs a Brave Search API key. Brave bills searches to that key.',
  }

  /** @param resolveOptions - the options for the NEXT search, read once at each search's entry. */
  constructor(private readonly resolveOptions: () => BraveSearchOptions) {}

  available(): boolean {
    return true
  }

  /**
   * Whether a key is configured. A failed read answers false, because the search fails there too.
   * @returns whether the next search would have a key to send.
   */
  async ready(): Promise<boolean> {
    try { return await this.resolveOptions().keyConfigured() }
    catch (_unreadableCredential) { return false /* The search reports the same failure when it runs. */ }
  }

  async search(request: WebSearchRequest, signal?: AbortSignal): Promise<WebSearchResult> {
    const options = this.resolveOptions()
    const key = (await options.resolveKey())?.trim()
    if (key === undefined || key.length === 0) {
      throw new WebError(
        `Brave Search has no API key. Ask the user to add one under Settings > Plugins > Web search and fetch, or to set ${options.apiKeyEnv}.`,
        'WEB_PROVIDER_CREDENTIAL_MISSING',
      )
    }
    // `fetch` quotes a rejected header value in its error, so an unusable key is refused before it gets there.
    if (!/^[\x21-\x7e]+$/u.test(key)) {
      throw new WebError(
        `The Brave Search API key in ${options.apiKeyEnv} contains characters a key cannot have.`,
        'WEB_PROVIDER_MISCONFIGURED',
      )
    }
    if (aborted(signal)) throw searchAborted(signal?.reason)
    const url = new URL(`${options.baseURL}/web/search`)
    url.searchParams.set('q', boundedQuery(request.query))
    url.searchParams.set('count', String(Math.min(options.count, request.maxResults ?? options.count)))
    url.searchParams.set('text_decorations', 'false')
    let response: Response
    let body: unknown
    try {
      response = await fetch(url, {
        redirect: 'error',
        headers: { 'accept': 'application/json', 'user-agent': USER_AGENT, 'x-subscription-token': key },
        ...signal === undefined ? {} : { signal },
      })
      body = await response.json().catch((error: unknown) => {
        if (aborted(signal)) throw error
        return undefined
      })
    } catch (error: unknown) {
      if (aborted(signal)) throw searchAborted(error)
      throw new WebError(`Brave Search request failed: ${String(error)}`, 'WEB_PROVIDER_ERROR', { cause: error })
    }
    if (!response.ok) throw httpFailure(response.status, body, options.apiKeyEnv)
    return mapBraveResponse(body)
  }
}

/** Describe an HTTP failure, naming what the user can change when the key or its quota is at fault. */
function httpFailure(status: number, body: unknown, apiKeyEnv: string): WebError {
  const error = isRecord(body) && isRecord(body.error) ? body.error : {}
  const detail = typeof error.detail === 'string' && error.detail.length > 0 ? `: ${error.detail}` : ''
  const rejected = status === 401 || status === 403 || error.code === 'SUBSCRIPTION_TOKEN_INVALID'
  let advice = ''
  if (rejected) advice = ` Ask the user to check the Brave Search API key (${apiKeyEnv}).`
  else if (status === 429) advice = ' The key has reached its Brave Search rate or usage limit.'
  return new WebError(`Brave Search API error (HTTP ${status})${detail}.${advice}`, 'WEB_PROVIDER_ERROR')
}
