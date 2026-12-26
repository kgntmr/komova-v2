/**
 * Komova product terminology registry: the words user-facing English text uses, the retired words
 * it must not use, and a scanner that the spec runs over every interface dictionary.
 *
 * Technical identifiers (package names, keys, commands, file formats, wire fields) keep their names.
 */
import { globSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import ts from 'typescript'

/** One product term and the retired wording it replaces. */
export interface Term {
  /** The word or name to write. */
  readonly use: string
  /** Matches the retired wording inside one user-facing sentence. */
  readonly retired: RegExp
}

/** Retired wording and its replacement. Add a row when a product word changes. */
export const TERMS: readonly Term[] = [
  { use: 'Komova', retired: /\bharness\b/i },
  { use: 'Conversation (button: New chat)', retired: /(?<![{\w/-])sessions?(?![}\w-])/i },
  { use: 'Agent', retired: /\bsub-?agents?\b/i },
  { use: 'Swarm', retired: /\b(agent teamwork|multi-agent execution)\b/i },
  { use: 'Tool activity (countable: tool action)', retired: /\btool[- ]calls?\b/i },
  { use: 'Activity', retired: /\btrajector(y|ies)\b/i },
  { use: 'Execution environment', retired: /\bsandbox(es|ed|ing)?\b/i },
  { use: 'Context optimisation', retired: /\b(compaction|compacted|compacting)\b|(?<!\/)\bcompact (older|conversation|context|history|the|this|your)\b/i },
  { use: 'Integrations (tools: Connected tools)', retired: /\b(connectors?|MCP servers?)\b/i },
  { use: 'Labs', retired: /\bexperimental\b/i },
  { use: 'Scheduled tasks', retired: /\bautomation tasks?\b/i },
  { use: 'Plan & Execute', retired: /\bplan mode\b/i },
  { use: 'Local Agent', retired: /(?<!Komova )\bcomputer use\b/i },
]

/** Sentences where a retired word means something else, and why. */
export const EXCEPTIONS: readonly { readonly text: string; readonly reason: string }[] = [
  { text: 'Desktop session unavailable', reason: 'the operating-system login session' },
  { text: 'signed-in desktop session', reason: 'the operating-system login session' },
  { text: 'Telegram session storage', reason: 'the Telegram network login' },
  { text: 'sessions on {name} were signed out', reason: 'sign-in sessions on a paired device' },
  { text: 'Signed out associated sessions', reason: 'sign-in sessions on a paired device' },
  { text: 'Could not sign out all sessions', reason: 'sign-in sessions on a paired device' },
  { text: 'Local Agent MCP server', reason: 'the protocol server that other MCP clients connect to' },
]

/** Files holding user-facing English text, relative to the repository root. */
const COPY_FILES = [
  'packages/*/*/src/**/{locale,locales,copy}.ts',
  'packages/*/*/src/**/*-{locales,copy}.ts',
  'packages/*/*/locale/en.json',
  'apps/*/src/**/{locale,locales}.ts',
]

/** Sign-in dictionaries keep their wording while that page is hidden. */
const SKIPPED = /\/login-locales\.ts$/

/** One retired word found in user-facing text. */
export interface Violation {
  readonly file: string
  readonly text: string
  readonly use: string
}

/**
 * Check user-facing strings against the registry.
 *
 * @param file - path reported with each violation.
 * @param texts - string values; single lower-case words are treated as identifiers and skipped.
 * @returns one violation for each retired term found in each string.
 */
export function findViolations(file: string, texts: readonly string[]): Violation[] {
  return texts
    .filter(text => (text.includes(' ') || /^\p{Lu}/u.test(text)) && !EXCEPTIONS.some(item => text.includes(item.text)))
    .flatMap(text => TERMS.filter(term => term.retired.test(text)).map(term => ({ file, text, use: term.use })))
}

/** Collect the string values of a TypeScript dictionary, leaving out property names and imports. */
function dictionaryValues(file: string, source: string): string[] {
  const values: string[] = []
  const visit = (node: ts.Node): void => {
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node) || ts.isTypeNode(node)) return
    if (ts.isPropertyAssignment(node)) {
      visit(node.initializer)
      return
    }
    if (ts.isStringLiteralLike(node)) values.push(node.text)
    else if (ts.isTemplateExpression(node)) values.push([node.head, ...node.templateSpans.map(span => span.literal)].map(part => part.text).join('{…}'))
    ts.forEachChild(node, visit)
  }
  visit(ts.createSourceFile(file, source, ts.ScriptTarget.Latest, false))
  return values
}

/** Collect every string value of a parsed locale JSON document. */
function jsonValues(value: unknown): string[] {
  if (typeof value === 'string') return [value]
  if (value === null || typeof value !== 'object') return []
  return Object.values(value).flatMap(jsonValues)
}

/**
 * Scan every user-facing English dictionary in the repository.
 *
 * @param root - repository root directory.
 * @returns the retired terms still present, and the number of files read.
 */
export function scanRepository(root: string): { files: number; violations: Violation[] } {
  const files = COPY_FILES.flatMap(pattern => globSync(pattern, { cwd: root }))
    .map(file => file.replaceAll('\\', '/'))
    .filter(file => !SKIPPED.test(file))
  const violations = files.flatMap((file) => {
    const source = readFileSync(join(root, file), 'utf8')
    return findViolations(file, file.endsWith('.json') ? jsonValues(JSON.parse(source)) : dictionaryValues(file, source))
  })
  return { files: files.length, violations }
}
