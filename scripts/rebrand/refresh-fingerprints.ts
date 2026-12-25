/**
 * Re-record the source fingerprints that a rename changes.
 *
 * Some gates list existing exceptions by a hash of their source text, so renaming a word inside one
 * makes it look new. This accepts the new hashes only where a file holds no more exceptions than its
 * baseline already allows; a file with more has a real new finding and stops the run.
 *
 *   pnpm exec tsx scripts/rebrand/refresh-fingerprints.ts
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { countInventory, type InventoryBaseline, type InventoryFinding } from '../baseline-inventory.ts'
import { scanNestedConditionals } from '../verify-no-nested-ternary.ts'
import { scanUnknownCasts } from '../verify-no-unknown-casts.ts'
import { scanUntypedErrors } from '../verify-typed-errors.ts'

const root = resolve(import.meta.dirname, '../..')
const inventories: [baseline: string, scan: (root: string) => readonly InventoryFinding[]][] = [
  ['scripts/no-nested-ternary.baseline.json', scanNestedConditionals],
  ['scripts/no-unknown-casts.baseline.json', scanUnknownCasts],
  ['scripts/typed-errors.baseline.json', scanUntypedErrors],
]
const total = (counts: Record<string, number> = {}) => Object.values(counts).reduce((sum, count) => sum + count, 0)

for (const [path, scan] of inventories) {
  const file = resolve(root, path)
  const recorded = JSON.parse(readFileSync(file, 'utf8')) as InventoryBaseline
  const found = countInventory(scan(root))
  const grown = Object.keys(found).filter(source => total(found[source]) > total(recorded[source]))
  if (grown.length > 0) {
    console.error(`${path}: these files hold new findings; fix them first:\n${grown.map(source => `  ${source}`).join('\n')}`)
    process.exitCode = 1
    continue
  }
  writeFileSync(file, `${JSON.stringify(found, null, 2)}\n`)
  console.log(`${path}: ${String(Object.keys(found).length)} files recorded`)
}
