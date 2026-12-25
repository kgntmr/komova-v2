/** MCP resource and server-manager ownership across the resolved shipped profile templates. */

import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { composeEntries, loadProfile } from '@komova/kmv-app-boot'
import { PROFILE_TEMPLATES } from '@komova/kmv-official-bundles'

const installAnchor = fileURLToPath(new URL('../package.json', import.meta.url))
const resourcePackage = '@komova/kmv-mcp-resources'
/** The profile that serves MCP to an external komova: it runs no model turn, so it mounts no MCP consumer. */
const SERVER_PROFILE = 'cua-mcp'

describe('shipped MCP resource composition', () => {
  it.each(Object.keys(PROFILE_TEMPLATES).filter(name => name !== SERVER_PROFILE))('%s carries one shared resource consumer without a server', (name) => {
    const home = mkdtempSync(join(tmpdir(), 'kmv-profile-mcp-'))
    try {
      const profile = loadProfile('kmv', name, installAnchor, home)
      const warnings: string[] = []
      const rows = composeEntries([
        ...profile.layers.map(layer => layer.patches),
        profile.patches,
      ], message => warnings.push(message))

      expect(rows.filter(row => row.name === resourcePackage)).toEqual([
        { id: 'mcp-resources', name: resourcePackage },
      ])
      expect(rows.filter(row => row.name === '@komova/kmv-mcp-client')).toEqual([])
      expect(warnings).toEqual([])

      const owners = profile.layers.filter((layer) => {
        const manifest = JSON.parse(readFileSync(join(layer.packageDir, 'package.json'), 'utf8')) as {
          dependencies?: Record<string, string>
        }
        return manifest.dependencies?.[resourcePackage] !== undefined
      })
      expect(owners.map(owner => owner.packageName)).toEqual([
        name === 'sdk-minimal' ? '@komova/kmv-sdk-minimal' : '@komova/kmv-base',
      ])
    } finally {
      rmSync(home, { recursive: true, force: true })
    }
  })

  it('cua-mcp composes its server alone, without a resource consumer or a client', () => {
    const home = mkdtempSync(join(tmpdir(), 'kmv-profile-mcp-'))
    try {
      const profile = loadProfile('kmv', SERVER_PROFILE, installAnchor, home)
      const warnings: string[] = []
      const rows = composeEntries([
        ...profile.layers.map(layer => layer.patches),
        profile.patches,
      ], message => warnings.push(message))

      expect(profile.layers.map(layer => layer.packageName)).toEqual(['@komova/kmv-cua-mcp'])
      expect(profile.skippedBundles).toEqual([])
      expect(rows.filter(row => row.name === '@komova/kmv-cua-mcp').map(row => row.id)).toEqual(['cua-mcp'])
      expect(rows.filter(row => row.name === resourcePackage || row.name === '@komova/kmv-mcp-client')).toEqual([])
      const ids = rows.flatMap(row => typeof row.id === 'string' ? [row.id] : [])
      expect(ids).toHaveLength(new Set(ids).size)
      expect(warnings).toEqual([])
    } finally {
      rmSync(home, { recursive: true, force: true })
    }
  })

  it.each(Object.keys(PROFILE_TEMPLATES))('%s mounts the server manager only with the Web and SDK applications', (name) => {
    const home = mkdtempSync(join(tmpdir(), 'kmv-profile-mcp-'))
    try {
      const profile = loadProfile('kmv', name, installAnchor, home)
      const rows = composeEntries([...profile.layers.map(layer => layer.patches), profile.patches])
      // `sdk-preset` layers its bundle over the SDK application, which mounts the manager.
      const application = profile.layers.some(layer => layer.packageName === '@komova/kmv-web-app'
        || layer.packageName === '@komova/kmv-sdk-app')
      expect(application).toBe(name === 'web' || name === 'sdk' || name === 'sdk-preset')
      expect(rows.filter(row => row.name === '@komova/kmv-mcp-manager')).toEqual(application
        ? [{ id: 'mcp-manager', name: '@komova/kmv-mcp-manager', inject: ['credentials'] }]
        : [])
    } finally {
      rmSync(home, { recursive: true, force: true })
    }
  })
})
