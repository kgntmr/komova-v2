// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { shownSpec, showsVersion } from '../src/client/presentation.ts'

describe('versions on screen', () => {
  it('hides the version of a Komova package and keeps a third-party one', () => {
    expect(showsVersion('@komova/kmv-linear')).toBe(false)
    expect(showsVersion('@acme/plugin')).toBe(true)
    expect(shownSpec('@komova/kmv-linear@2.0.0')).toBe('@komova/kmv-linear')
    expect(shownSpec('@komova/kmv-linear')).toBe('@komova/kmv-linear')
    expect(shownSpec('@acme/plugin@1.2.3')).toBe('@acme/plugin@1.2.3')
    expect(shownSpec('link:/plugins/kmv-linear')).toBe('link:/plugins/kmv-linear')
  })
})
