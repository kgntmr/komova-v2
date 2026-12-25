#!/usr/bin/env node
/**
 * Rename a product across every tracked file and path, driven by a rules module.
 *
 *   node rename-repo.mjs --rules <rules.mjs> [--root <dir>] [--check | --dry-run]
 *   node rename-repo.mjs --find <regex> [--rules <rules.mjs>] [--root <dir>]
 *
 * The run is idempotent: a second run over its own output changes nothing. `--check` exits 1 when
 * anything would still change, so it can gate a merge. Every mode but `--find` stops before writing when
 * the rules would give two different names in one package, or two environment variables, the same new
 * name; list a merge that is meant in the rules' `mergedNames`. `--find` writes nothing: it lists every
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

const DECLARATION = /^(?:export )?(?:default )?(?:declare )?(?:abstract )?(?:async )?(?:class|interface|type|enum|function|const|let|var|def|namespace) ([\w$]+)|^([A-Za-z_]\w*)(?=(?:: [\w[\]., |]+)? = )/
const ENVIRONMENT = /\b[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)+\b/g
const CODE = /\.(?:[cm]?[jt]sx?|py|sh|ps1|ya?ml)$/
/** New name -> the old names that become it, per package for declarations and once for environment variables. */
const names = new Map()
const packages = new Map()
const packageOf = (dir) => {
  if (!packages.has(dir)) {
    const owner = dir === '.' || ['package.json', 'pyproject.toml'].some(name => existsSync(join(root, dir, name)))
    packages.set(dir, owner ? dir : packageOf(dirname(dir)))
  }
  return packages.get(dir)
}
const record = (scope, from, to, path) => {
  const key = `${scope}\0${to}`
  if (!names.has(key)) names.set(key, new Map())
  if (!names.get(key).has(from)) names.get(key).set(from, path)
}
/** Record what each declared name and environment variable of one file becomes. */
function recordNames(before, after, path) {
  if (!CODE.test(path)) return
  const [old, next] = [before.split('\n'), after.split('\n')]
  if (old.length !== next.length) return
  // Tests of one package are separate programs, so each file is its own scope.
  const scope = /(?:^|\/)(?:tests?|__tests__)\/|\.(?:spec|e2e|test)\./.test(path) ? path : packageOf(dirname(path))
  for (let at = 0; at < old.length; at++) {
    const [from, to] = [DECLARATION.exec(old[at]), DECLARATION.exec(next[at])]
    if (from && to) record(scope, from[1] ?? from[2], to[1] ?? to[2], path)
    const [variables, renamed] = [old[at].match(ENVIRONMENT) ?? [], next[at].match(ENVIRONMENT) ?? []]
    if (variables.length === renamed.length) variables.forEach((name, index) => { record('environment', name, renamed[index], path) })
  }
}

const decoder = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true })
const tracked = git('ls-files', '-z', '--cached', '--others', '--exclude-standard').split('\0').filter(Boolean)
const changedText = []
const writes = []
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
        if (!dryRun) writes.push([file, next])
      }
      if (find === undefined) recordNames(text, next, path)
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

const clashes = [...names].filter(([key, olds]) => olds.size > 1 && !(rules.mergedNames ?? []).includes(key.split('\0')[1]))
if (clashes.length > 0) {
  for (const [key, olds] of clashes) {
    const [scope, to] = key.split('\0')
    console.error(`${to} (${scope}) would replace ${[...olds].map(([from, path]) => `${from} in ${path}`).join(' and ')}`)
  }
  console.error(`name clash: ${clashes.length} new names stand for more than one old name; nothing was written`)
  process.exit(1)
}

if (!dryRun) {
  for (const [file, text] of writes) writeFileSync(file, text)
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
