import { SHIPPED_LOCALE_IDS } from '../../../scripts/shipped-locales.ts'
import { describe, expect, it } from 'vitest'
import { en, formatDesktopMessage, resolveDesktopLocale, resolveDesktopStartupLocale } from '../src/locale.ts'

describe('desktop locale dictionaries', () => {
  it('uses the same concise configuration error in the toast and details', () => {
    for (const message of [en.updateConfigurationRead, en.updateConfigurationFormat, en.updateConfigurationChannel]) {
      expect(message).toBe('Settings file error; updates are paused')
    }
  })

  it('falls back to English for every other language', () => {
    for (const tag of ['en-US', 'ja-JP', 'zh-Hans-CN', 'it-IT']) expect(resolveDesktopLocale(tag)).toEqual({ id: 'en', messages: en })
  })

  it.each(SHIPPED_LOCALE_IDS)('resolves every shipped language %s without fallback', (id) => {
    expect(resolveDesktopLocale(id).id).toBe(id === 'en' ? 'en' : id)
    expect(resolveDesktopStartupLocale(null, [id]).id).toBe(id === 'en' ? 'en' : id)
  })

  it('formats named values without consuming unknown placeholders', () => {
    expect(formatDesktopMessage('{name}@{version} {missing}', { name: 'plugin', version: '1.2.3' }))
      .toBe('plugin@1.2.3 {missing}')
  })

  it('prefers an explicit supported choice, then the first supported system language', () => {
    expect(resolveDesktopStartupLocale('en', ['en-US']).id).toBe('en')
    expect(resolveDesktopStartupLocale('EN', ['en']).id).toBe('en')
    expect(resolveDesktopStartupLocale(null, ['ja-JP', 'zh-Hant', 'en-US']).id).toBe('en')
    expect(resolveDesktopStartupLocale(null, ['en-US', 'en']).id).toBe('en')
    expect(resolveDesktopStartupLocale(null, []).id).toBe('en')
    expect(resolveDesktopStartupLocale('ja', ['en']).id).toBe('en')
  })

})
