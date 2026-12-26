/**
 * The Connectors section inside the Installed workspace lists official connectors before Labs plugins,
 * deduplicates them from the Installed group, and switches each shipped connector without a download.
 */
import { mkdir, mkdtemp, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium, type Browser } from 'playwright'
import { expect, it, onTestFinished, vi } from 'vitest'
import { captureStableAria, compareOrRefreshGolden, launchWebScaffold, webSnapshotMode, type WebScaffold } from './scaffold.ts'
import { connectFreshWorkspaceEn, APP_BROWSER_LOCALE } from './support.ts'

const BUNDLE = '@komova/kmv-client-ui-connectors'
const LINEAR = '@komova/kmv-linear'
const NOTION = '@komova/kmv-notion'
const EXPECTED = fileURLToPath(new URL('./expected/connectors-tab/connectors-tab.expected.md', import.meta.url))

it('keeps connector labels usable during a cold icon request and omits skeletons on cached panel return', async () => {
  const scaffold = await launchWebScaffold({
    profile: { packages: [], bundles: [BUNDLE] },
    extraOverlayPath: fileURLToPath(new URL('./pin-browse-picker.overlay.yml', import.meta.url)),
  })
  // A shipped connector reports installed and shows its package's inline icon. Leaving both out of the listing makes the
  // section draw the tab's packed icon, which the browser has to request.
  const listBundles = scaffold.ctx.pluginManager.listBundles.bind(scaffold.ctx.pluginManager)
  const listing = vi.spyOn(scaffold.ctx.pluginManager, 'listBundles')
    .mockImplementation(async (options?: Parameters<typeof listBundles>[0]) =>
      (await listBundles(options)).filter(bundle => bundle.name !== LINEAR && bundle.name !== NOTION))
  onTestFinished(() => { listing.mockRestore() })
  try {
    const browser = await chromium.launch()
    try {
      const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: APP_BROWSER_LOCALE, reducedMotion: 'reduce' })
      const release = Promise.withResolvers<undefined>()
      try {
        const page = await context.newPage()
        const assets = await readdir(new URL('../../../packages/experimental/client-ui-connectors/lib/assets/', import.meta.url))
        const linearAssets = assets.filter(name => /^linear-[a-f\d]{12}\.svg$/.test(name))
        expect(linearAssets).toHaveLength(1)
        const iconUrl = new URL(`plugins/${BUNDLE}/assets/${linearAssets[0]}`, `${scaffold.baseUrl}/`).href
        const fetched = Promise.withResolvers<{ status: number; contentType: string | undefined }>()
        let requests = 0
        page.on('request', (request) => { if (request.url() === iconUrl) requests++ })
        await context.route(iconUrl, async (route) => {
          try {
            const response = await route.fetch()
            fetched.resolve({ status: response.status(), contentType: response.headers()['content-type'] })
            await release.promise
            await route.fulfill({ response })
          } catch (error) {
            fetched.reject(error)
            throw error
          }
        }, { times: 1 })
        await page.goto(scaffold.authenticatedUrl)
        await connectFreshWorkspaceEn(page, scaffold.workspaceCwd)
        const navigation = page.getByRole('navigation', { name: 'Global panels' })
        const plugins = navigation.getByRole('button', { name: 'Plugins', exact: true })
        await plugins.click()
        const response = await fetched.promise
        expect(response.status).toBe(200)
        expect(response.contentType).toContain('image/svg+xml')
        const panel = page.locator('[data-plugin-panel]')
        const section = panel.locator('[data-mine-group="connectors"]')
        const linear = section.locator(`[data-plugin-package="${LINEAR}"]`)
        const button = linear.getByRole('button', { name: 'Linear', exact: true })
        const skeleton = linear.locator('span[data-plugin-icon-skeleton]')
        await skeleton.waitFor({ state: 'visible' })
        expect(await button.isVisible()).toBe(true)
        expect(await button.isEnabled()).toBe(true)
        expect(await skeleton.evaluate((element) => {
          const rect = element.getBoundingClientRect()
          return { width: rect.width, height: rect.height }
        })).toEqual({ width: 22, height: 22 })
        expect(await linear.locator('img').evaluate((image: HTMLImageElement) => ({ complete: image.complete, width: image.naturalWidth })))
          .toEqual({ complete: false, width: 0 })
        const otherIcons = section.locator(`[data-plugin-package]:not([data-plugin-package="${LINEAR}"]) img`)
        await expect.poll(() => otherIcons.evaluateAll(images => images.length > 0 && images.every(image =>
          image instanceof HTMLImageElement && image.complete && image.naturalWidth > 0,
        ))).toBe(true)
        expect(await section.locator(`[data-plugin-package]:not([data-plugin-package="${LINEAR}"]) [data-plugin-icon-skeleton]`).count()).toBe(0)
        await button.click()
        await panel.locator('[data-connector-detail="linear"]').waitFor()
        expect(await skeleton.isVisible()).toBe(true)
        release.resolve(undefined)
        await expect.poll(() => linear.locator('img').evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth > 0)).toBe(true)
        await skeleton.waitFor({ state: 'detached' })
        await context.unrouteAll({ behavior: 'wait' })
        const coldRequests = requests
        expect(coldRequests).toBe(1)
        const originalImage = await linear.locator('img').elementHandle()
        await navigation.getByRole('button', { name: 'Scheduled tasks', exact: true }).click()
        await panel.waitFor({ state: 'detached' })
        expect(await originalImage?.evaluate((image: HTMLImageElement) => image.isConnected)).toBe(false)
        // A cached ref may remove a committed skeleton before paint; count only visible animation-frame samples.
        const observation = await page.evaluateHandle((packageName) => {
          const state = { skeletons: 0, cachedImages: 0 }
          const frames = new Set<number>()
          const rowSelector = `[data-mine-group="connectors"] [data-plugin-package="${packageName}"]`
          const observer = new MutationObserver((records) => {
            for (const record of records) for (const node of record.addedNodes) {
              if (!(node instanceof Element)) continue
              for (const image of [node, ...node.querySelectorAll('img')]) {
                if (image instanceof HTMLImageElement && image.closest(rowSelector) !== null
                  && image.complete && image.naturalWidth > 0) state.cachedImages++
              }
            }
            const frame = requestAnimationFrame(() => {
              frames.delete(frame)
              for (const skeleton of document.querySelectorAll(`${rowSelector} [data-plugin-icon-skeleton]`)) {
                const style = getComputedStyle(skeleton)
                const rect = skeleton.getBoundingClientRect()
                if (skeleton.isConnected && style.display !== 'none' && style.visibility !== 'hidden'
                  && Number(style.opacity) > 0 && rect.width > 0 && rect.height > 0) state.skeletons++
              }
            })
            frames.add(frame)
          })
          observer.observe(document.documentElement, { childList: true, subtree: true })
          return { state, observer, frames }
        }, LINEAR)
        try {
          await plugins.click()
          await button.waitFor({ state: 'visible' })
          const warmImage = await linear.locator('img').evaluate((image: HTMLImageElement) => ({ complete: image.complete, width: image.naturalWidth }))
          const observed = await observation.evaluate(async ({ state }) => {
            await new Promise<void>((resolve) => { requestAnimationFrame(() => { resolve() }) })
            return state
          })
          const transfers = await page.evaluate(url => performance.getEntriesByName(url)
            .filter(entry => entry instanceof PerformanceResourceTiming)
            .map(entry => ({ transferSize: entry.transferSize, encodedBodySize: entry.encodedBodySize })), iconUrl)
          const evidence = { coldRequests, warmRequests: requests - coldRequests, warmImage, observed, transfers }
          expect(evidence, 'same-document image cache must avoid another request').toMatchObject({ warmRequests: 0, warmImage: { complete: true } })
          expect(warmImage.width).toBeGreaterThan(0)
          expect(observed.cachedImages, JSON.stringify(evidence)).toBeGreaterThan(0)
          expect(observed.skeletons, JSON.stringify(evidence)).toBe(0)
          expect(await skeleton.count()).toBe(0)
          await compareOrRefreshGolden(
            fileURLToPath(new URL('./expected/connectors-tab/icon-loading.expected.md', import.meta.url)),
            [
              '# Connector icon loading', '',
              `Cold image requests: ${coldRequests}`,
              `Warm image requests: ${evidence.warmRequests}`,
              `Warm image complete: ${warmImage.complete}`,
              `Warm image has pixels: ${warmImage.width > 0}`,
              `Cached image observed on insertion: ${observed.cachedImages > 0}`,
              `Warm visible skeleton frames: ${observed.skeletons}`,
            ].join('\n'),
            webSnapshotMode(),
          )
        } finally {
          await observation.evaluate(({ observer, frames }) => {
            observer.disconnect()
            for (const frame of frames) cancelAnimationFrame(frame)
            frames.clear()
          })
          await observation.dispose()
        }
      } finally {
        release.resolve(undefined)
        try { await context.unrouteAll({ behavior: 'wait' }) } finally { await context.close() }
      }
    } finally { await browser.close() }
  } finally { await scaffold.close() }
})

/**
 * A stand-in connector bundle, so switching a connector on connects to no remote server: its patch inserts the row of
 * an empty plugin. The shipped bundle layer resolves first and inserts the same row, which imports this entry.
 */
const connectorFiles = (name: string, id: string) => ({
  'package.json': JSON.stringify({ name, version: '1.0.0', type: 'module', main: 'index.js', kmv: { bundle: { patch: './cordis.patch.yml' } } }),
  'cordis.patch.yml': `- insert:\n    - id: ${id}\n      name: '${name}'\n`,
  'index.js': 'export function apply() {}\n',
})

it('lists official connectors in the Installed workspace section and switches each shipped one without a download', async () => {
  const root = await mkdtemp(join(tmpdir(), 'connectors-tab-web-'))
  const owned: { scaffold?: WebScaffold; browser?: Browser } = {}
  onTestFinished(async () => {
    try { await owned.browser?.close() } finally {
      try { await owned.scaffold?.close() } finally { await rm(root, { recursive: true, force: true }) }
    }
  })
  const packages: { dir: string; enabled: boolean }[] = []
  for (const [name, id, enabled] of [[LINEAR, 'linear', true], [NOTION, 'notion', false]] as const) {
    const dir = join(root, id)
    await mkdir(dir)
    for (const [file, text] of Object.entries(connectorFiles(name, id))) await writeFile(join(dir, file), text)
    packages.push({ dir, enabled })
  }
  const scaffold = owned.scaffold = await launchWebScaffold({ profile: { packages, bundles: [BUNDLE] } })
  const browser = owned.browser = await chromium.launch()
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, locale: APP_BROWSER_LOCALE, reducedMotion: 'reduce' })
  await page.goto(scaffold.authenticatedUrl)
  await connectFreshWorkspaceEn(page, scaffold.workspaceCwd)
  await page.getByRole('navigation', { name: 'Global panels' }).getByRole('button', { name: 'Plugins', exact: true }).click()
  const panel = page.locator('[data-plugin-panel]')
  const connectorsSection = panel.locator('[data-mine-group="connectors"]')
  await connectorsSection.waitFor()
  // Connectors no longer registers a separate tab; it sits inside Installed before Labs plugins.
  expect(await panel.getByRole('tab', { name: 'Integrations', exact: true }).count()).toBe(0)
  const groupIds = await panel.locator('[data-mine-group]').evaluateAll(elements =>
    elements.map(element => element.getAttribute('data-mine-group')),
  )
  expect(groupIds.indexOf('connectors')).toBeGreaterThan(-1)
  expect(groupIds.indexOf('connectors')).toBeLessThan(groupIds.indexOf('experimental'))
  // Official connectors live in the Connectors section rather than duplicating in the Installed group.
  for (const name of [LINEAR, NOTION]) {
    expect(await panel.locator(`[data-mine-group="installed"] [data-plugin-package="${name}"]`).count()).toBe(0)
  }

  await connectorsSection.locator(`[data-plugin-package="${LINEAR}"]`).getByRole('button', { name: 'Linear', exact: true }).click()
  const detail = panel.locator(`[data-plugin-detail="${LINEAR}"]`)
  const linearSwitch = (checked: boolean) => detail.getByRole('switch', { name: 'Enable Linear', exact: true, checked })
  await linearSwitch(true).waitFor()
  await linearSwitch(true).click()
  await linearSwitch(false).waitFor()
  await linearSwitch(false).click()
  await linearSwitch(true).waitFor()
  await panel.locator('[data-package-info]').waitFor()
  await compareOrRefreshGolden(EXPECTED, await captureStableAria(page, '[data-mine-group="connectors"]', scaffold.workspaceCwd), webSnapshotMode())

  // A connector that was never switched on offers its switch, not an installation.
  await connectorsSection.getByRole('button', { name: 'Notion', exact: true }).click()
  const notionDetail = panel.locator(`[data-plugin-detail="${NOTION}"]`)
  await notionDetail.waitFor()
  expect(await notionDetail.getByRole('button', { name: /^Install/ }).count()).toBe(0)
  const notionSwitch = (checked: boolean) => notionDetail.getByRole('switch', { name: 'Enable Notion', exact: true, checked })
  await notionSwitch(false).click()
  await notionSwitch(true).waitFor()

  // Switching the Connectors bundle off removes only the section: the connectors stay in the Installed group.
  const connectorBundle = panel.locator(`[data-plugin-package="${BUNDLE}"]`)
  await connectorBundle.getByRole('button').click()
  await panel.locator(`[data-plugin-detail="${BUNDLE}"]`).getByRole('switch').first().click()
  await connectorsSection.waitFor({ state: 'detached' })
  for (const name of [LINEAR, NOTION]) {
    expect(await panel.locator(`[data-mine-group="installed"] [data-plugin-package="${name}"]`).count()).toBe(1)
  }
})
