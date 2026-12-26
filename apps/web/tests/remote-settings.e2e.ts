// A trusted remote browser uses the same Host settings service as loopback:
// welcome acknowledgement, model configuration and appearance persist in the
// Host profile patch across reloads and independent browser contexts.
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { Browser, Locator, Page } from 'playwright'
import { chromium } from 'playwright'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import {
  acknowledgeReloadConnectionLoss,
  launchWebScaffold, watchConsole, webSnapshotMode,
  type WebScaffold,
} from './scaffold.ts'
import { openSettings, APP_BROWSER_LOCALE } from './support.ts'

const MODE = webSnapshotMode()

/**
 * A loading welcome store hides the notice, so absence is conclusive only
 * after the shared settings read has enabled the Models view.
 * @param page - the loaded page.
 * @returns the open settings dialog on its Models view.
 */
async function expectOnboardingSettled(page: Page): Promise<Locator> {
  await page.waitForSelector('#root', { timeout: 30_000 })
  await page.getByRole('textbox', { name: 'Choose workspace' }).waitFor({ timeout: 30_000 })
  await openSettings(page, 'en')
  const dialog = page.getByRole('dialog', { name: 'Settings' })
  await dialog.getByRole('button', { name: 'Models', exact: true }).click()
  await dialog.getByRole('button', { name: 'Add AI provider', exact: true }).waitFor({ timeout: 15_000 })
  return dialog
}

describe.skipIf(MODE === 'record')('web e2e: trusted remote host preferences', () => {
  let scaffold: WebScaffold
  let browser: Browser
  let page: Page
  let tripwire: ReturnType<typeof watchConsole>

  beforeAll(async () => {
    scaffold = await launchWebScaffold({
      remoteAuthority: 'remote.localhost',
    })
    browser = await chromium.launch()
    page = await browser.newPage({
      viewport: { width: 1440, height: 960 },
      locale: APP_BROWSER_LOCALE,
    })
    tripwire = watchConsole(page)
    await page.goto(scaffold.authenticatedUrl, { waitUntil: 'load' })
    await page.waitForSelector('#root', { timeout: 30_000 })
  }, 120_000)

  afterAll(async () => {
    await browser?.close()
    await scaffold?.close()
  })

  /** Reload the page and absorb the one expected reload-time connection loss. */
  async function reloadPage(): Promise<void> {
    const warnings = tripwire.warnings.length
    await page.reload({ waitUntil: 'load' })
    acknowledgeReloadConnectionLoss(tripwire, warnings)
  }

  it('persists model configuration and appearance across reloads and browser contexts', async () => {
    const settingsPath = join(scaffold.komovaHome, 'profiles', 'scaffold', 'cordis.patch.yml')
    await reloadPage()
    const dialog = await expectOnboardingSettled(page)

    await page.emulateMedia({ colorScheme: 'light' })
    await dialog.getByRole('button', { name: 'Add AI provider', exact: true }).click()
    await dialog.getByLabel('Provider', { exact: true }).selectOption('minimax-cn')
    await dialog.getByRole('button', { name: 'Apply', exact: true }).click()
    await dialog.getByText('Saved minimax-cn.', { exact: true }).waitFor({ timeout: 15_000 })
    await expect.poll(() => readFile(settingsPath, 'utf8'), { timeout: 10_000 })
      .toContain('minimax-cn: {}')

    await dialog.getByRole('button', { name: 'General', exact: true }).click()
    await dialog.getByRole('button', { name: 'Dark', exact: true }).click()
    await expect.poll(() => page.locator('body').getAttribute('data-ds-dark-theme')).toBe('')
    await expect.poll(() => readFile(settingsPath, 'utf8'), { timeout: 10_000 })
      .toContain('preference: dark')

    await reloadPage()
    await expectOnboardingSettled(page)
    await dialog.getByRole('button', { name: 'Edit minimax-cn', exact: true }).waitFor({ timeout: 15_000 })
    await expect.poll(() => page.locator('body').getAttribute('data-ds-dark-theme'), { timeout: 15_000 }).toBe('')
    expect(tripwire.warnings).toEqual([])
    expect(tripwire.pageErrors).toEqual([])

    const context = await browser.newContext({
      viewport: { width: 1440, height: 960 },
      locale: APP_BROWSER_LOCALE,
      colorScheme: 'light',
    })
    try {
      const freshPage = await context.newPage()
      const freshTripwire = watchConsole(freshPage)
      await freshPage.goto(scaffold.authenticatedUrl, { waitUntil: 'load' })
      const freshDialog = await expectOnboardingSettled(freshPage)
      await freshDialog.getByRole('button', { name: 'Edit minimax-cn', exact: true }).waitFor({ timeout: 15_000 })
      await expect.poll(
        () => freshPage.locator('body').getAttribute('data-ds-dark-theme'),
        { timeout: 15_000 },
      ).toBe('')
      expect(freshTripwire.warnings).toEqual([])
      expect(freshTripwire.pageErrors).toEqual([])
    } finally {
      await context.close()
    }
  }, 180_000)
})
