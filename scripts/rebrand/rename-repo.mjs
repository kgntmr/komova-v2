#!/usr/bin/env node
/**
 * Rename a product across every tracked file and path, driven by a rules module.
 *
 *   node rename-repo.mjs --rules <rules.mjs> [--root <dir>] [--check | --dry-run]
 *   node rename-repo.mjs --find <regex> [--rules <rules.mjs>] [--root <dir>]
 *
 * The run is idempotent: a second run over its own output changes nothing. `--check` exits 1 when
 * anything would still change, so it can gate a merge. `--find` writes nothing: it lists every
 * spelling the regex matches, with a count and one example file, as the rules would leave it. Run it
 * without rules to survey a name, and with rules to see what a rename leaves behind. No dependencies
 * beyond Node and Git.
 */
import { execFileSync } from 'node:child_process'
import { existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, renameSync, rmdirSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const args = process.argv.slice(2)
const option = (name) => { const at = args.indexOf(name); return at < 0 ? undefined : args[at + 1] }
const find = option('--find')
const dryRun = find !== undefined || args.includes('--dry-run') || args.includes('--check')
const root = resolve(option('--root') ?? '.')
const rulesFile = option('--rules')
if (!rulesFile && find === undefined) throw new Error('usage: rename-repo.mjs --rules <rules.mjs> [--root <dir>] [--check | --dry-run | --find <regex>]')
const rules = rulesFile ? (await import(pathToFileURL(resolve(rulesFile)).href)).default : { replace: [] }

const git = (...argv) => execFileSync('git', ['-C', root, ...argv], { encoding: 'utf8', maxBuffer: 1 << 30 })
const matches = (list, path) => (list ?? []).some(pattern => pattern.test(path))

/** Swap protected spans for private-use placeholders, apply every replacement, then restore the spans. */
export function rename(text, path) {
  const kept = []
  let out = text
  for (const pattern of rules.protect ?? []) {
    out = out.replace(pattern, (span) => { kept.push(span); return `\uE000${kept.length - 1}\uE001` })
  }
  if (rules.protectOpaqueTokens !== false) {
    // Hashes and base64 can contain the old name by chance; changing them corrupts data.
    out = out.replace(/[A-Za-z0-9+/]{48,}={0,2}/g, (span) => {
      if ((span.match(/[0-9]/g)?.length ?? 0) < 3 || (span.match(/[A-Z]/g)?.length ?? 0) < 8) return span
      kept.push(span)
      return `\uE000${kept.length - 1}\uE001`
    })
  }
  for (const rule of rules.replace) {
    if (rule.only && !matches(rule.only, path)) continue
    out = out.replace(rule.from, rule.to)
  }
  // Spans protected later can contain earlier placeholders, so restore in reverse order.
  for (let at = kept.length - 1; at >= 0; at--) out = out.replace(`\uE000${at}\uE001`, () => kept[at])
  return out
}

const decoder = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true })
const tracked = git('ls-files', '-z', '--cached', '--others', '--exclude-standard').split('\0').filter(Boolean)
const changedText = []
const moves = []
const spellings = new Map()
const note = (text, path) => {
  for (const [found] of text.matchAll(new RegExp(`[\\w@./:-]{0,24}(?:${find})[\\w./:-]{0,24}`, 'gi'))) {
    const entry = spellings.get(found) ?? { count: 0, path }
    entry.count++
    spellings.set(found, entry)
  }
}
const seen = new Map()
for (const path of new Set(tracked)) {
  const file = join(root, path)
  if (!existsSync(file) || matches(rules.exclude, path)) continue
  if (!matches(rules.binary, path) && lstatSync(file).isFile()) {
    let text
    try { text = decoder.decode(readFileSync(file)) } catch { text = undefined }
    if (text !== undefined) {
      if (/[\uE000\uE001]/.test(text)) throw new Error(`${path} already contains the private-use placeholder characters`)
      const next = rename(text, path)
      if (find !== undefined) note(next, path)
      if (next !== text) {
        changedText.push(path)
        if (!dryRun) writeFileSync(file, next)
      }
    }
  }
  const target = rename(path, path)
  if (find !== undefined) note(target, path)
  const key = target.toLowerCase()
  if (seen.has(key)) throw new Error(`rename collision: ${seen.get(key)} and ${path} both become ${target}`)
  seen.set(key, path)
  if (target !== path) moves.push([path, target])
}

if (find !== undefined) {
  for (const [spelling, { count, path }] of [...spellings].sort((a, b) => b[1].count - a[1].count)) console.log(`${count}\t${spelling}\t${path}`)
  process.exit(0)
}

if (!dryRun) {
  for (const [from, to] of moves) {
    mkdirSync(dirname(join(root, to)), { recursive: true })
    renameSync(join(root, from), join(root, to))
  }
  // Deepest first, so a directory is looked at only after its children are gone.
  const old = new Set()
  for (const [from] of moves) for (let dir = dirname(from); dir !== '.'; dir = dirname(dir)) old.add(dir)
  for (const dir of [...old].sort((a, b) => b.split('/').length - a.split('/').length)) {
    const full = join(root, dir)
    if (!existsSync(full)) continue
    if (readdirSync(full).length === 0) rmdirSync(full)
    else if (rename(dir, dir) !== dir) console.log(`left in place, still has ignored files: ${dir}`)
  }
}

console.log(`${dryRun ? 'would change' : 'changed'}: ${changedText.length} files, ${moves.length} paths`)
if (args.includes('--check') && changedText.length + moves.length > 0) {
  for (const path of [...changedText, ...moves.map(([from]) => from)].slice(0, 40)) console.log(`  ${path}`)
  process.exitCode = 1
}
