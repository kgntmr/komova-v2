import { describe, expect, it } from 'vitest'
import { brandString } from '@komova/kmv-brand'
import type { CommandDefinitionId, CommandDescriptor } from '@komova/kmv-commands/types'
import { queryCommand } from '../src/query-input.ts'

const commands: readonly CommandDescriptor[] = [
  { name: 'compact', definitionId: brandString<CommandDefinitionId>('@komova/kmv-command-compact'), description: 'Compact' },
  { name: 'plan', definitionId: brandString<CommandDefinitionId>('@komova/kmv-plan-mode'), description: 'Plan', input: { hint: 'Task' } },
  { name: 'goal', definitionId: brandString<CommandDefinitionId>('@komova/kmv-command-goal'), description: 'Goal', input: { hint: 'Goal' } },
  { name: 'permission', definitionId: brandString<CommandDefinitionId>('@komova/kmv-permission-presets'), description: 'Permission', input: { hint: 'Preset' } },
  { name: 'feedback', definitionId: brandString<CommandDefinitionId>('@komova/kmv-command-feedback'), description: 'Feedback', input: { hint: 'Feedback' } },
  { name: 'export', definitionId: brandString<CommandDefinitionId>('@komova/kmv-session-log-export'), description: 'Export' },
]

describe('SDK query text recognition', () => {
  it.each([
    ['/compact', '/compact'], [' \n/compact \t', '/compact'], ['/Compact', '/compact'],
    ['/permission workspace-write', '/permission workspace-write'],
    [' \n/Permission\u0009read-only \u0009', '/permission\tread-only'],
    ['/permission\ncustom-deployment-preset', '/permission\ncustom-deployment-preset'],
    ['/permission\rread-only', '/permission\rread-only'],
    ['/permission  missing extra', '/permission  missing extra'],
    ['/plan', '/plan'], ['/Plan', '/plan'], [' \n/plan off\t ', '/plan off'],
    ['/Plan\nDesign the change', '/plan\nDesign the change'],
    ['/plan  off extra', '/plan  off extra'],
    ['/goal', '/goal'], ['/Goal', '/goal'], ['/Goal\nfinish the task', '/goal\nfinish the task'],
    ['/goal edit new objective', '/goal edit new objective'], ['/goal pause', '/goal pause'],
    ['/goal resume', '/goal resume'], ['/goal clear', '/goal clear'],
  ])('recognizes the Desktop form %j', (text, expected) => {
    expect(queryCommand(text, commands)).toBe(expected)
  })

  it.each([
    ['/plan\u3000Inspect\u3000the\nchange', '/plan Inspect\u3000the\nchange'],
    ['/Plan \u0009设计 方案', '/plan \t设计\u00a0方案'],
    ['/goal\u2003Finish\u3000the task', '/goal Finish\u3000the task'],
    ['/Goal　 DoneTo-dos', '/goal  DoneTo-dos'],
    ['/permission\u00a0read-only', '/permission read-only'],
    ['/Permission \u0009read-only', '/permission \tread-only'],
  ])('normalizes only the first Unicode separator in %j', (text, expected) => {
    expect(queryCommand(text, commands)).toBe(expected)
  })

  it.each(['ordinary text', '/', '/unknown', '/usr/bin', '/COMPACT', '/Model', '/File',
    '/compact extra', '/Compact extra', '/export path', '/model extra', '/file path',
    '/plans inspect', '/goals finish', '/Feedback problem',
    '/permission', ' \n/permission \t', '/Permission', '/Permission\n\u0009', '/permissions read-only',
    '/导出', '/export', '/model', '/file'])('leaves %j as ordinary text', (text) => {
    expect(queryCommand(text, commands)).toBeUndefined()
  })

  it('does not identify unrelated scoped replacements as builtins', () => {
    const replaced = [{ name: 'compact', description: 'Scoped command' }, { name: 'permission', description: 'Scoped permission' }]
    expect(queryCommand('/compact', replaced)).toBeUndefined()
    expect(queryCommand('/Compact', replaced)).toBeUndefined()
    expect(queryCommand('/permission read-only', replaced)).toBeUndefined()
    expect(queryCommand('/Permission read-only', replaced)).toBeUndefined()
    expect(queryCommand('/Plan', [{ name: 'plan', description: 'Scoped plan' }])).toBeUndefined()
  })

  it('leaves other registered commands and unavailable supported commands unchanged', () => {
    expect(queryCommand('/feedback', commands)).toBeUndefined()
    expect(queryCommand('/goal', [])).toBeUndefined()
    expect(queryCommand('/plan', [])).toBeUndefined()
    expect(queryCommand('/compact', [])).toBeUndefined()
    expect(queryCommand('/export', [])).toBeUndefined()
    expect(queryCommand('/permission read-only', [])).toBeUndefined()
    expect(queryCommand('/Compact', [{ name: 'prune', definitionId: brandString<CommandDefinitionId>('@komova/kmv-command-compact'), description: 'Renamed command' }]))
      .toBe('/prune')
    expect(queryCommand('/Permission read-only', [{ name: 'access', definitionId: brandString<CommandDefinitionId>('@komova/kmv-permission-presets'), description: 'Renamed permission' }]))
      .toBe('/access read-only')
    expect(queryCommand('/Plan', [{ name: 'planning', definitionId: brandString<CommandDefinitionId>('@komova/kmv-plan-mode'), description: 'Renamed plan' }]))
      .toBe('/planning')
    expect(queryCommand('/Goal', [{ name: 'goal', description: 'Scoped goal' }])).toBeUndefined()
  })

  it('preserves exact-name priority over localized aliases', () => {
    const shadowed = [...commands, { name: 'Permission', description: 'Another definition' }]
    expect(queryCommand('/Permission read-only', shadowed)).toBeUndefined()
  })
})
