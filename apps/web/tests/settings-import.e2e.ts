// Web e2e scenario: a `settings.yaml` left in the Komova home by earlier releases is imported into the
// scaffold profile at start, through the shipped entries, and the imported values reach the page.
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright'
import { expect, it } from 'vitest'
import { parseEntryYaml } from '@komova/cordis-plugin-include'
import { WELCOME_NOTICE_VERSION, launchWebScaffold, watchConsole } from './scaffold.ts'
import { APP_BROWSER_LOCALE } from './support.ts'

it('imports settings.yaml into the profile once and applies the imported values', async () => {
  const komovaHome = mkdtempSync(join(tmpdir(), 'kmv-settings-import-'))
  writeFileSync(join(komovaHome, 'settings.yaml'), [
    'ui-theme:', '  fontSize: 16',
    'ui-developer-tools:', '  enabled: false',
    'ui-onboarding:', `  welcomeNoticeVersion: '${WELCOME_NOTICE_VERSION}'`,
    '',
  ].join('\n'))
  const scaffold = await launchWebScaffold({ komovaHome, welcomeNoticePending: true })
  const browser = await chromium.launch()
  try {
    const patchPath = join(komovaHome, 'profiles', 'scaffold', 'cordis.patch.yml')
    type Row = { id?: string; config?: Record<string, unknown> }
    // Each legacy section is written separately, so an earlier value can appear before the import finishes.
    await expect.poll(() => {
      const rows = parseEntryYaml(readFileSync(patchPath, 'utf8')) as Row[]
      const config = (id: string): Record<string, unknown> | undefined => rows.find(row => row.id === id)?.config
      return {
        fontSize: config('ui-theme')?.['fontSize'],
        developerToolsEnabled: config('ui-settings')?.['enabled'],
        welcomeNoticeVersion: config('ui-settings-general')?.['welcomeNoticeVersion'],
      }
    }, { timeout: 10_000 }).toEqual({ fontSize: 16, developerToolsEnabled: false, welcomeNoticeVersion: WELCOME_NOTICE_VERSION })
    expect(existsSync(join(komovaHome, 'settings.yaml'))).toBe(false)
    expect(readFileSync(join(komovaHome, 'settings.yaml.imported'), 'utf8')).toContain('fontSize: 16')

    const page = await browser.newPage({ viewport: { width: 1680, height: 1000 }, locale: APP_BROWSER_LOCALE })
    const tripwire = watchConsole(page)
    await page.goto(scaffold.authenticatedUrl, { waitUntil: 'load' })
    await page.waitForSelector('[class*="frame"]', { timeout: 30_000 })
    await expect.poll(() => page.evaluate(() => document.body.style.getPropertyValue('--kmv-content-font-size')), { timeout: 10_000 }).toBe('16px')
    expect(tripwire.pageErrors).toEqual([])
  } finally {
    await browser.close()
    await scaffold.close()
  }
}, 120_000)
