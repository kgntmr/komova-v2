import { afterEach, describe, expect, it, vi } from 'vitest'
import { bundledOfficialPreviews, officialPreviewFile, type OfficialPreviewMap } from '../src/client/official-previews.ts'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('official preview convention lookup', () => {
  it('returns an empty map when the build-time define is absent and reads it when present', () => {
    expect(bundledOfficialPreviews()).toEqual({})
    const map: OfficialPreviewMap = { '@komova/kmv-experimental-forge-bundle': { default: true } }
    vi.stubGlobal('__KMV_OFFICIAL_PREVIEWS__', map)
    expect(bundledOfficialPreviews()).toEqual(map)
  })

  it('selects preview.svg for the packages that ship one', () => {
    const previews: OfficialPreviewMap = { '@komova/shipped': { default: true }, '@komova/empty': {} }
    expect(officialPreviewFile('@komova/shipped', previews)).toBe('preview.svg')
    expect(officialPreviewFile('@komova/empty', previews)).toBeUndefined()
    expect(officialPreviewFile('@komova/unknown', previews)).toBeUndefined()
  })
})
