/**
 * Tool-name aliases between Claude Code's built-in tool names, which a mod's
 * matchers and `e.tool` use, and the Komova tool names the registry knows.
 * @module
 */

/** Claude Code tool name → komova tool name, for the built-in tools both products ship. */
export const DEFAULT_TOOL_ALIASES: Readonly<Record<string, string>> = Object.freeze({
  Bash: 'bash',
  Read: 'read',
  Edit: 'edit',
  Write: 'write',
  Glob: 'glob',
  Grep: 'grep',
  WebFetch: 'web_fetch',
  WebSearch: 'web_search',
  Task: 'subagent',
  TodoWrite: 'todo_write',
  AskUserQuestion: 'ask_user_question',
  ExitPlanMode: 'exit_plan_mode',
  Skill: 'skill',
})

/** Two-way tool-name translation. */
export interface ToolNameAliases {
  /** The name a mod sees for a komova tool: its Claude Code alias, or Komova name itself. */
  toMod(komovaName: string): string
  /** The Komova tool a mod named: the alias target, or the name itself. */
  toKomova(modName: string): string
}

/**
 * Build the translation from the built-in table plus deployment overrides.
 * @param overrides - Claude Code name → komova name entries that extend or replace the defaults.
 * @returns the two-way translation.
 */
export function createToolNameAliases(overrides: Readonly<Record<string, string>> = {}): ToolNameAliases {
  const forward = new Map(Object.entries({ ...DEFAULT_TOOL_ALIASES, ...overrides }))
  const reverse = new Map<string, string>()
  for (const [modName, komovaName] of forward) reverse.set(komovaName, modName)
  return {
    toMod: komovaName => reverse.get(komovaName) ?? komovaName,
    toKomova: modName => forward.get(modName) ?? modName,
  }
}
