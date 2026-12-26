import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { findViolations, scanRepository } from './product-terminology.ts'

describe('Komova product terminology', () => {
  it('rejects a retired word and accepts its replacement', () => {
    expect(findViolations('copy', ['New Session', 'Waiting for subagents']).map(v => v.use))
      .toEqual(['Conversation (button: New chat)', 'Agent'])
    expect(findViolations('copy', ['New chat', 'From conversation {session}', 'session', 'Desktop session unavailable'])).toEqual([])
  })

  it('finds no retired word in any interface dictionary', () => {
    const result = scanRepository(fileURLToPath(new URL('..', import.meta.url)))
    expect(result.files).toBeGreaterThan(100)
    expect(result.violations).toEqual([])
  })
})
