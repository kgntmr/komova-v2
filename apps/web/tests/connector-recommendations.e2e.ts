/**
 * A task that needs Linear ends with the card of its official connector, which the installation ships switched off.
 * The card switches the connector on without a download and then leads to the connector's page, where its account is
 * connected.
 */
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium, type Browser, type Page } from 'playwright'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import type {} from '@komova/kmv-plugin-manager'
import {
  assertFixtureInventory, captureStableAria, compareOrRefreshGolden, fixtureUserPrompts, launchWebScaffold, watchConsole,
  type WebScaffold,
} from './scaffold.ts'
import { connectFreshWorkspace, newEnglishPage } from './support.ts'

const directory = fileURLToPath(new URL('../../../snapshots/web/connector-recommendations', import.meta.url))
const fixture = join(directory, 'session.v4.jsonl')
const LINEAR = '@komova/kmv-linear'
const NOTION = '@komova/kmv-notion'
const CONNECTORS_TAB = '@komova/kmv-client-ui-connectors'

describe('official connector recommendation for a task that needs the app', () => {
  let root: string | undefined
  let scaffold: WebScaffold
  let browser: Browser
  let page: Page
  let restoreCatalog: (() => void) | undefined

  beforeAll(async () => {
    root = await mkdtemp(join(tmpdir(), 'connector-recommendations-web-'))
    // A stand-in for the Linear entry, so switching it on connects to no remote server. The shipped bundle layer
    // resolves first and inserts the `linear` row, which imports this empty plugin.
    const standIn = join(root, 'linear')
    await mkdir(standIn)
    const manifest = { name: LINEAR, version: '1.0.0', type: 'module', main: 'index.js', kmv: { bundle: { patch: './cordis.patch.yml' } } }
    await writeFile(join(standIn, 'package.json'), JSON.stringify(manifest))
    await writeFile(join(standIn, 'cordis.patch.yml'), `- insert:\n    - id: linear\n      name: '${LINEAR}'\n`)
    await writeFile(join(standIn, 'index.js'), 'export function apply() {}\n')
    scaffold = await launchWebScaffold({
      replayFixture: fixture, compareReplaySession: true, actionCards: true,
      profile: { packages: [{ dir: standIn, enabled: false }] },
    })
    // The model-visible catalog lists the Connectors tab bundle and the connectors; other shipped plugins vary by Host.
    // Keep the real inventory read so the profile changes the card makes appear in what it lists.
    const listBundles = scaffold.ctx.pluginManager.listBundles.bind(scaffold.ctx.pluginManager)
    const listedNames = [CONNECTORS_TAB, NOTION, LINEAR]
    const catalog = vi.spyOn(scaffold.ctx.pluginManager, 'listBundles')
      .mockImplementation(async (options?: Parameters<typeof listBundles>[0]) =>
        (await listBundles(options)).filter(bundle => listedNames.includes(bundle.name)))
    restoreCatalog = () => { catalog.mockRestore() }
    browser = await chromium.launch()
    page = await newEnglishPage(browser)
  })

  afterAll(async () => {
    try { await browser?.close() } finally {
      try { await scaffold?.close() } finally {
        try { restoreCatalog?.() } finally { if (root !== undefined) await rm(root, { recursive: true, force: true }) }
      }
    }
  })

  it('switches the shipped connector on from the card and opens its account page', async () => {
    const tripwire = watchConsole(page)
    await page.goto(scaffold.authenticatedUrl, { waitUntil: 'load' })
    await connectFreshWorkspace(page, scaffold.workspaceCwd)
    const input = page.locator('[data-composer-input]').first()
    const settled = scaffold.whenTurnSettled()
    const prompts = fixtureUserPrompts(await readFile(fixture, 'utf8'))
    await input.fill(prompts[0]!)
    await input.press('Enter')
    await settled
    const card = page.locator('[data-turn-tail] [data-action-card][data-action="enable_official_plugin"]')
    await card.waitFor({ state: 'visible' })
    expect(await page.locator('[data-action-card]').count()).toBe(1)
    const enable = card.getByRole('button', { name: 'Enable', exact: true })
    expect(await enable.isEnabled()).toBe(true)
    const listed = async (name: string) => (await scaffold.ctx.pluginManager.listBundles()).find(bundle => bundle.name === name)
    expect(await listed(LINEAR)).toMatchObject({ installed: true, enabled: false })
    expect((await listed(CONNECTORS_TAB))?.enabled).toBe(false)
    await compareOrRefreshGolden(join(directory, 'offered.expected.md'), await captureStableAria(page, '[data-action-card]', scaffold.workspaceCwd), scaffold.mode)

    await enable.click()
    const connect = card.getByRole('button', { name: 'Connect account', exact: true })
    await connect.waitFor({ timeout: 20_000 })
    await card.getByRole('status').getByText('Enabled', { exact: true }).waitFor()
    await compareOrRefreshGolden(join(directory, 'enabled.expected.md'), await captureStableAria(page, '[data-action-card]', scaffold.workspaceCwd), scaffold.mode)
    expect(await listed(LINEAR)).toMatchObject({ installed: true, enabled: true })
    // The Connectors tab bundle is switched on with the connector.
    expect((await listed(CONNECTORS_TAB))?.enabled).toBe(true)

    await connect.click()
    await page.locator(`[data-plugin-detail="${LINEAR}"]`).waitFor({ state: 'visible' })
    expect(tripwire.pageErrors).toEqual([])
    expect(tripwire.warnings).toEqual([])
    if (scaffold.mode === 'replay') await assertFixtureInventory(directory, [
      'session.v4.jsonl', 'offered.expected.md', 'enabled.expected.md',
    ])
  })
})
