/**
 * Removes every display language except English: dictionaries, package metadata, and the entries in
 * every list or map of languages.
 *
 *   node scripts/rebrand/english-only.mjs [--dry-run]
 *
 * Run it after strip-chinese.mjs. It is idempotent. It leaves alone tests, documentation, and the
 * languages of the user's own content, such as speech recognition and translation.
 */
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import ts from 'typescript'

const dryRun = process.argv.includes('--dry-run')
const DROPPED = new Set(['ja', 'es', 'fr', 'de', 'ru', 'pt', 'ja-JP', 'es-ES', 'fr-FR', 'de-DE', 'ru-RU', 'pt-BR'])
const isLanguage = name => name === 'en' || name === 'en-US' || DROPPED.has(name)
/** Languages of what the user says or translates, not of the app. */
const CONTENT_LANGUAGES = /^packages\/experimental\/(speech-to-text[\w-]*|translator|client-ui-voice-input)\/|^packages\/client\/ui-code-viewer\//
const SUFFIXED = /^([a-zA-Z]\w*?)(Ja|Es|Fr|De|Ru|Pt|_JA|_ES|_FR|_DE|_RU|_PT)$/

const tracked = execFileSync('git', ['ls-files', '-z', 'packages', 'apps', 'vendor'], { encoding: 'utf8', maxBuffer: 1 << 30 })
  .split('\0').filter(path => path && existsSync(path))
const isTest = path => /\/(?:stress-)?tests?\/|\.(?:spec|e2e|perf|stress)\.|\/tests-|test-support\//.test(path)
let changed = 0

const dropped = tracked.filter(path => !isTest(path)
  && /\/locale\/(?:[\w-]+\/)?(?:ja|es|fr|de|ru|pt)\.json$|\/installer\/locales\/(?!en)[a-z]{2}_[A-Z]{2}\.json$|\/locales?\/(?:ja|es|fr|de|ru|pt)\.ts$/.test(path))
for (const path of dropped) if (!dryRun) rmSync(path)

const nameOf = node => ts.isIdentifier(node) || ts.isStringLiteralLike(node) ? node.text : undefined
for (const path of tracked) {
  if (!/\.tsx?$/.test(path) || isTest(path) || dropped.includes(path)) continue
  if (CONTENT_LANGUAGES.test(path) && !/locales?\.ts$/.test(path)) continue
  const source = readFileSync(path, 'utf8')
  if (!/\bja\b|Ja\b|_JA\b/.test(source)) continue
  const file = ts.createSourceFile(path, source, ts.ScriptTarget.Latest, true, path.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS)

  // A name such as `guideJa` is a dictionary only when the same stem exists for other languages.
  const declared = new Map()
  const declare = (name) => {
    const match = SUFFIXED.exec(name)
    if (match) declared.set(match[1], [...declared.get(match[1]) ?? [], name])
  }
  for (const statement of file.statements) {
    if (ts.isVariableStatement(statement)) for (const entry of statement.declarationList.declarations) declare(entry.name.getText(file))
    if (ts.isImportDeclaration(statement)) for (const item of statement.importClause?.namedBindings?.elements ?? []) declare(item.name.text)
  }
  const doomedNames = new Set([...declared.values()].filter(names => names.length >= 4).flat())
  const isDoomedName = name => DROPPED.has(name) || doomedNames.has(name)

  const edits = []
  /** Remove list members, run by run, together with the separator on one side. */
  const removeItems = (items, doomed) => {
    for (let index = 0; index < items.length; index++) {
      if (!doomed.includes(items[index])) continue
      const first = index
      while (doomed.includes(items[index + 1])) index++
      if (index + 1 < items.length) edits.push([items[first].getStart(file, true), items[index + 1].getStart(file, true)])
      else edits.push([first > 0 ? items[first - 1].getEnd() : items[first].getStart(file, true), items[index].getEnd()])
    }
  }
  const removeStatement = (statement) => {
    let end = statement.getEnd()
    while (source[end] === '\n') end++
    edits.push([statement.jsDoc?.length ? statement.jsDoc.at(-1).getStart(file) : statement.getStart(file), end])
  }
  const visit = (node) => {
    if (ts.isVariableStatement(node) && node.parent === file
      && node.declarationList.declarations.every(entry => isDoomedName(entry.name.getText(file)))) return removeStatement(node)
    if (ts.isObjectLiteralExpression(node)) {
      const items = [...node.properties]
      const names = items.map(item => item.name ? nameOf(item.name) : undefined)
      const doomed = items.filter((_, index) => DROPPED.has(names[index]))
      if (doomed.length > 0 && names.every(name => name === undefined || isLanguage(name)) && (names.includes('en') || names.includes('en-US') || doomed.length >= 4)) {
        removeItems(items, doomed)
        for (const item of items) if (!doomed.includes(item)) ts.forEachChild(item, visit)
        return
      }
    }
    if (ts.isTypeLiteralNode(node) || ts.isInterfaceDeclaration(node)) {
      const names = node.members.map(member => member.name ? nameOf(member.name) : undefined)
      if (names.includes('en') && names.every(isLanguage)) {
        for (const member of node.members.filter((_, index) => DROPPED.has(names[index]))) edits.push([member.getStart(file, true), member.getEnd()])
      }
    }
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) {
      const list = ts.isImportDeclaration(node) ? node.importClause?.namedBindings : node.exportClause
      const elements = [...list?.elements ?? []]
      const doomed = elements.filter(item => isDoomedName((item.propertyName ?? item.name).text) || doomedNames.has(item.name.text))
      if (doomed.length > 0 && doomed.length === elements.length) return removeStatement(node)
      if (doomed.length > 0) removeItems(elements, doomed)
      return
    }
    if (ts.isArrayLiteralExpression(node) && !CONTENT_LANGUAGES.test(path)) {
      const names = node.elements.map(item => ts.isStringLiteralLike(item) ? item.text : undefined)
      if (names.includes('en') && names.every(isLanguage)) removeItems([...node.elements], node.elements.filter((_, index) => DROPPED.has(names[index])))
    }
    if (ts.isUnionTypeNode(node) && !CONTENT_LANGUAGES.test(path)) {
      const names = node.types.map(type => ts.isLiteralTypeNode(type) && ts.isStringLiteral(type.literal) ? type.literal.text : undefined)
      if (names.includes('en') && names.every(isLanguage)) removeItems([...node.types], node.types.filter((_, index) => DROPPED.has(names[index])))
    }
    ts.forEachChild(node, visit)
  }
  visit(file)
  if (edits.length === 0) continue
  let text = source
  for (const [start, end] of edits.sort((a, b) => b[0] - a[0] || b[1] - a[1])) text = text.slice(0, start) + text.slice(end)
  if (text === source) continue
  changed++
  if (!dryRun) writeFileSync(path, text.trimEnd() + '\n')
}

for (const path of tracked.filter(name => name.endsWith('package.json') && !isTest(name))) {
  const source = readFileSync(path, 'utf8')
  let text = source
  for (const id of ['ja', 'es', 'fr', 'de', 'ru', 'pt']) {
    text = text.replaceAll(`, "locale/${id}.json"`, '').replaceAll(`"locale/${id}.json", `, '')
      .replace(new RegExp(`,\\s*"locale/${id}\\.json"`, 'g'), '')
      .replace(new RegExp(`^\\s*"\\./locale/${id}\\.json": .*\\n`, 'gm'), '')
  }
  text = text.replace(/,(\s*[}\]])/g, '$1')
  if (text === source) continue
  changed++
  if (!dryRun) writeFileSync(path, text)
}
console.log(`${dryRun ? 'would change' : 'changed'}: ${changed} files, removed ${dropped.length} files`)

for (const path of tracked) {
  if (isTest(path) || dropped.includes(path) || CONTENT_LANGUAGES.test(path) || !/\.(?:[cm]?[jt]sx?|json|ya?ml|html|nsh|nsi)$/.test(path) || !existsSync(path)) continue
  readFileSync(path, 'utf8').split('\n').forEach((line, index) => {
    if (/[\u3040-\u30ff\u0400-\u04ff]|['"](?:ja|ja-JP|ja_JP)['"]|\bja:/.test(line)) console.log(`${path}:${index + 1}: ${line.trim().slice(0, 140)}`)
  })
}
