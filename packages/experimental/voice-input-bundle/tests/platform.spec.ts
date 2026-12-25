import { readFileSync } from 'node:fs'
import { parseEntryYaml, type PatchOptions } from '@komova/cordis-plugin-include'
import { interpolate } from '@komova/cordis-plugin-loader'
import { expect, it } from 'vitest'

const patch = parseEntryYaml(readFileSync(new URL('../cordis.patch.yml', import.meta.url), 'utf8')) as PatchOptions[]

it.each([
  ['win32', 'arm64', false], ['win32', 'x64', true], ['darwin', 'arm64', true], ['linux', 'arm64', true],
] as const)('selects available providers on %s/%s', (platform, arch, local) => {
  const rows = patch.flatMap(change => change.insert ?? [])
  const active = rows.filter(row => !interpolate({ process: { platform, arch } }, row.disabled)).map(row => row.id)
  expect(active).toContain('speech-to-text-deepseek')
  expect(active.includes('speech-to-text-sensevoice')).toBe(local)
})

it('tries recognition on this machine before the cloud', () => {
  const speech = patch.flatMap(change => change.insert ?? []).find(row => row.id === 'speech-to-text')
  expect(speech?.config).toEqual({ defaultProvider: 'auto', autoOrder: ['sensevoice-local', 'deepseek-asr'] })
})
