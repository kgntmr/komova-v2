/**
 * Removes Chinese as a display language of the app: its dictionaries, metadata, pictures, and its
 * entry in every list or map of languages. English becomes the dictionary that defines the keys.
 *
 *   node scripts/rebrand/strip-chinese.mjs [--dry-run]
 *
 * Run it after rename-repo.mjs. It is idempotent. It leaves alone the choices that are about the
 * user's own content, such as speech recognition or translation of Chinese, plus the documentation
 * and Unicode test data. Afterwards it lists app code that still holds Chinese text.
 */
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import ts from 'typescript'
import { COMMENTS, KEEP, TEXT } from './chinese-text.mjs'

const dryRun = process.argv.includes('--dry-run')
const LANGUAGES = new Set(['en', 'zh', 'zh-CN', 'zh_CN', 'ja', 'es', 'fr', 'de', 'ru', 'pt'])
const CHINESE = new Set(['zh', 'zh-CN', 'zh_CN'])
/** Languages of what the user says or translates, not of the app. */
const CONTENT_LANGUAGES = /^packages\/experimental\/(speech-to-text[\w-]*|translator|client-ui-voice-input)\/|^packages\/client\/ui-code-viewer\//
const HAN = /[\u3400-\u9fff]/

const tracked = execFileSync('git', ['ls-files', '-z', 'packages', 'apps'], { encoding: 'utf8', maxBuffer: 1 << 30 })
  .split('\0').filter(path => path && existsSync(path))
const isTest = path => /\/(?:stress-)?tests?\/|\.(?:spec|e2e|perf|stress)\.|\/tests-|test-support\//.test(path)
let changed = 0

const dropped = tracked.filter(path => !isTest(path) && !path.includes('/docs/') && (
  /\/locale\/(?:[\w-]+\/)?zh\.json$|\/installer\/locales\/zh_CN\.json$|\/locales\/zh\.ts$/.test(path) || /(?:\.zh\.svg|-zh(?:-dark)?\.webp)$/.test(path)
) || /^packages\/.*\/docs\/preview\.zh\.svg$/.test(path))
for (const path of dropped) {
  if (path.endsWith('/zh.ts')) {
    // The Chinese file also declared the key type; the English one takes it over.
    const english = path.replace(/zh\.ts$/, 'en.ts')
    const type = /(?:\/\*\*[^\n]*\*\/\n)?export type (\w+) = keyof typeof zh\n?/.exec(readFileSync(path, 'utf8'))
    const text = readFileSync(english, 'utf8')
    if (type && !dryRun && !text.includes(`export type ${type[1]} `)) {
      writeFileSync(english, text.replace(new RegExp(`import type \\{ ${type[1]} \\} from '\\./zh\\.ts'\\n+`), '')
        .replace(`Record<${type[1]}, string>`, 'Record<string, string>') + `\n/** Key union, defined by the English dictionary. */\nexport type ${type[1]} = keyof typeof en\n`)
    }
  }
  if (!dryRun) rmSync(path)
}

const nameOf = node => ts.isIdentifier(node) || ts.isStringLiteralLike(node) ? node.text : undefined
for (const path of tracked) {
  if (!/\.tsx?$/.test(path) || dropped.includes(path) || CONTENT_LANGUAGES.test(path) && !/locales?\.ts$/.test(path)) continue
  const source = readFileSync(path, 'utf8')
  if (!/zh/i.test(source)) continue
  const file = ts.createSourceFile(path, source, ts.ScriptTarget.Latest, true, path.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS)
  const edits = []
  /** Remove list members together with their separators. */
  const removeItems = (items, doomed) => {
    for (const item of doomed) {
      const index = items.indexOf(item)
      const next = items[index + 1]
      if (next && !doomed.includes(next)) edits.push([item.getStart(file, true), next.getStart(file, true)])
      else if (next) edits.push([item.getStart(file, true), next.getStart(file, true)])
      else if (index > 0 && !doomed.includes(items[index - 1])) edits.push([items[index - 1].getEnd(), item.getEnd()])
      else edits.push([item.getStart(file, true), item.getEnd()])
    }
  }
  const removeStatement = (statement) => {
    let end = statement.getEnd()
    while (source[end] === '\n') end++
    // Keep the comment that describes the whole file.
    const comments = statement.jsDoc ?? []
    const own = statement === file.statements[0] && (comments.length > 1 || !ts.isVariableStatement(statement)) ? comments.slice(1) : comments
    edits.push([own.length > 0 ? own.at(-1).getStart(file) : statement.getStart(file), end])
  }
  const constants = new Set()
  if (!isTest(path)) {
    for (const statement of file.statements) {
      if (!ts.isVariableStatement(statement)) continue
      for (const declaration of statement.declarationList.declarations) {
        const name = declaration.name.getText(file)
        if (/^zh(?:CN)?$|_ZH$|^[a-z]\w*Zh$/.test(name) && /locales?(?:\/|\.ts|-|$)|copy|text|messages|dictionar/i.test(path) || name === 'zh') constants.add(name)
      }
      if (statement.declarationList.declarations.every(entry => constants.has(entry.name.getText(file)))) removeStatement(statement)
    }
  }
  const visit = (node) => {
    if (ts.isVariableStatement(node) && !isTest(path) && node.parent === file
      && node.declarationList.declarations.every(entry => constants.has(entry.name.getText(file)))) return
    if (ts.isObjectLiteralExpression(node) || ts.isObjectBindingPattern(node)) {
      const items = [...(node.properties ?? node.elements)]
      const names = items.map(item => item.name ? nameOf(item.name) : undefined)
      const doomed = items.filter((item, index) => CHINESE.has(names[index]))
      if (doomed.length > 0 && names.includes('en') && names.every(name => name === undefined || LANGUAGES.has(name))) {
        removeItems(items, doomed)
      }
    }
    if ((ts.isTypeLiteralNode(node) || ts.isInterfaceDeclaration(node)) && !isTest(path)) {
      const names = node.members.map(member => member.name ? nameOf(member.name) : undefined)
      if (names.includes('en') && names.every(name => LANGUAGES.has(name))) {
        for (const member of node.members.filter((_, index) => CHINESE.has(names[index]))) edits.push([member.getStart(file, true), member.getEnd()])
      }
    }
    if (ts.isNamedImports(node) || ts.isNamedExports(node)) {
      const doomed = node.elements.filter(item => (item.propertyName ?? item.name).text === 'zh')
      if (doomed.length === node.elements.length && doomed.length > 0) removeStatement(node.parent.parent.kind === ts.SyntaxKind.SourceFile ? node.parent : node.parent.parent)
      else if (doomed.length > 0) removeItems([...node.elements], doomed)
    }
    if (ts.isArrayLiteralExpression(node) && !CONTENT_LANGUAGES.test(path) && !isTest(path)) {
      const names = node.elements.map(item => ts.isStringLiteralLike(item) ? item.text : undefined)
      if (names.includes('en') && names.every(name => LANGUAGES.has(name))) removeItems([...node.elements], node.elements.filter((_, index) => CHINESE.has(names[index])))
    }
    if (ts.isUnionTypeNode(node) && !CONTENT_LANGUAGES.test(path) && !isTest(path)) {
      const names = node.types.map(type => ts.isLiteralTypeNode(type) && ts.isStringLiteral(type.literal) ? type.literal.text : undefined)
      if (names.includes('en') && names.every(name => LANGUAGES.has(name))) removeItems([...node.types], node.types.filter((_, index) => CHINESE.has(names[index])))
    }
    if (ts.isTypeQueryNode(node) && node.exprName.getText(file) === 'zh') edits.push([node.exprName.getStart(file), node.exprName.getEnd(), 'en'])
    if (ts.isExportDeclaration(node) && node.moduleSpecifier?.text === './zh.ts' && node.exportClause && !node.exportClause.elements?.some(item => item.name.text === 'zh')) {
      edits.push([node.moduleSpecifier.getStart(file), node.moduleSpecifier.getEnd(), "'./en.ts'"])
    }
    if (ts.isImportDeclaration(node) && node.moduleSpecifier.text === './zh.ts' && node.importClause?.isTypeOnly) {
      edits.push([node.moduleSpecifier.getStart(file), node.moduleSpecifier.getEnd(), "'./en.ts'"])
    }
    ts.forEachChild(node, visit)
  }
  visit(file)
  if (edits.length === 0) continue
  let text = source
  for (const [start, end, replacement = ''] of edits.sort((a, b) => b[0] - a[0])) text = text.slice(0, start) + replacement + text.slice(end)
  // English cannot be checked against keys that are derived from English.
  for (const [, key] of text.matchAll(/export type (\w+) = keyof typeof en\b/g)) {
    text = text.replace(new RegExp(`(export const en = \\{(?:(?!\\n\\})[\\s\\S])*\\n\\}(?: as const)? satisfies )Record<${key}, string>`), '$1Record<string, string>')
  }
  for (const [, key] of text.matchAll(/type (\w+) = keyof typeof en\b/g)) {
    text = text.replace(new RegExp(`(const en): Record<${key}, string>( = \\{(?:(?!\\n\\})[\\s\\S])*\\n\\})`), '$1$2 satisfies Record<string, string>')
  }
  text = text.replace(/(const en): Record<keyof typeof en, string>( = \{(?:(?!\n\})[\s\S])*\n\})/, '$1$2 satisfies Record<string, string>')
  text = text.replace(/(export const en = \{(?:(?!\n\})[\s\S])*\n\}(?: as const)? satisfies )Record<keyof typeof en, string>/, '$1Record<string, string>')
    .replace(/\((the key-set source of truth|key-set source of truth)\)/g, '(the key-set source of truth)')
    .replace(/,? checked (?:complete )?against the (?:zh|Chinese) keys?(?: set)?\./g, ' (the key-set source of truth).')
  if (text === source) continue
  changed++
  if (!dryRun) writeFileSync(path, text)
}
const texts = Object.entries(TEXT).sort((a, b) => b[0].length - a[0].length)
for (const path of execFileSync('git', ['ls-files', '-z', 'packages', 'apps', 'vendor', 'docs', 'snapshots'], { encoding: 'utf8', maxBuffer: 1 << 30 }).split('\0')) {
  if (!path || !existsSync(path) || KEEP.test(path) || !/\.(?:[cm]?[jt]sx?|json|jsonl|ya?ml|css|md|snap|txt)$/.test(path)) continue
  const source = readFileSync(path, 'utf8')
  if (!HAN.test(source)) continue
  let text = source
  for (const [from, to] of texts) text = text.replaceAll(from, to)
  for (const [from, to] of COMMENTS) text = text.replace(from, to)
  if (text === source) continue
  changed++
  if (!dryRun) writeFileSync(path, text)
}
for (const path of tracked.filter(name => name.endsWith('package.json'))) {
  const source = readFileSync(path, 'utf8')
  const text = source.replace(/, "locale\/zh\.json"|"locale\/zh\.json", /g, '').replace(/^\s*"\.\/locale\/zh\.json": .*\n/gm, '')
  if (text === source) continue
  changed++
  if (!dryRun) writeFileSync(path, text)
}
console.log(`${dryRun ? 'would change' : 'changed'}: ${changed} files, removed ${dropped.length} files`)

const left = []
for (const path of tracked) {
  if (isTest(path) || path.includes('/evaluation/') || dropped.includes(path) || !/\.(?:[cm]?[jt]sx?|json|ya?ml|html|css|nsh|nsi|h|cpp|swift)$/.test(path) || /\/locale\/ja\.json$|ja_JP\.json$/.test(path)) continue
  if (!existsSync(path)) continue
  let japanese = false
  readFileSync(path, 'utf8').split('\n').forEach((line, index) => {
    if (/^(?:export )?const \w+|^\S.*\{$|^ {2,4}['"]?[a-z]{2}['"]?: [{[]/.test(line)) japanese = /const (?:ja|\w*Ja|\w*_JA)\b|^ +['"]?ja['"]?:/.test(line)
    if (HAN.test(line) && !japanese && !/\bja\b['"]?[:,]|[\u3040-\u30ff]/.test(line)) left.push(`${path}:${index + 1}: ${line.trim().slice(0, 130)}`)
  })
}
console.log(`lines with Chinese characters left (Japanese also uses them): ${left.length}`)
if (process.argv.includes('--list')) console.log(left.join('\n'))
