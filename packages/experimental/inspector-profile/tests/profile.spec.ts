/** The optional Developer Tools bundle enables both inspectors, including fetch capture. */

import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { parseEntryYaml } from '@komova/cordis-plugin-include'

describe('Inspector profile bundle', () => {
  it('publishes one layer containing both inspectors and the Statistics view', () => {
    const manifest = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as {
      publishConfig: { access: string }
      kmv: { bundle: { patch: string } }
      dependencies: Record<string, string>
    }
    expect(manifest.publishConfig.access).toBe('public')
    expect(manifest.kmv.bundle.patch).toBe('./cordis.patch.yml')
    expect(manifest.dependencies).toEqual({
      '@komova/kmv-experimental-client-ui-stats': 'workspace:*',
      '@komova/kmv-experimental-inspector': 'workspace:*',
      '@komova/kmv-client-ui-slot-inspector': 'workspace:*',
      '@komova/kmv-experimental-session-inspector': 'workspace:*',
    })
    expect(parseEntryYaml(readFileSync(new URL(`../${manifest.kmv.bundle.patch}`, import.meta.url), 'utf8'))).toEqual([{ insert: [
      {
        id: 'experimental-inspector', name: '@komova/kmv-experimental-inspector',
        disabled: false, config: { captureFetch: true },
      },
      { id: 'session-inspector', name: '@komova/kmv-experimental-session-inspector' },
      { id: 'client-ui-stats', name: '@komova/kmv-experimental-client-ui-stats' },
      { id: 'slot-inspector', name: '@komova/kmv-client-ui-slot-inspector' },
    ] }])
  })
})
