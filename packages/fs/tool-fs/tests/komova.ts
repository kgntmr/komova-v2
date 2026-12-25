import { Context } from '@komova/cordis'
import WorkingDirectory from '@komova/kmv-working-directory'
import type { Agent } from '@komova/kmv-agent'
import AgentLoop from '@komova/kmv-agent-loop'
import { mountAgentLoopTestDependencies } from '@komova/kmv-agent-loop-testkit'
import LocalFileSystem from '@komova/kmv-fs-local'
import * as FsPolicy from '@komova/kmv-fs-observation-policy'
import * as ToolFs from '@komova/kmv-tool-fs'
import * as LlmDeepSeek from '@komova/kmv-llm-deepseek-api-key'
import KomovaAuth from '@komova/kmv-komova-auth'

/**
 * Build the real fs-tool stack for with-key e2e tests. Agents have no session
 * cwd, so `fsCwd` is their workspace; `persona` configures the deployment prompt.
 * This helper lives outside the e2e glob so imports do not register tests.
 */
export async function fsKomova(fsCwd: string, persona = ''): Promise<Context> {
  const ctx = new Context()
  await mountAgentLoopTestDependencies(ctx, { systemPrompt: { personaPrefix: persona } })
  await ctx.plugin(AgentLoop, {})
  await ctx.plugin(KomovaAuth)
  await ctx.plugin(LlmDeepSeek)
  await ctx.plugin(LocalFileSystem, { cwd: fsCwd })
  await ctx.plugin(WorkingDirectory, { defaultDirectory: fsCwd })
  await ctx.plugin(FsPolicy)
  await ctx.plugin(ToolFs)
  return ctx
}

export function waitForIdle(ctx: Context, agent: Agent): Promise<void> {
  return new Promise((resolve) => {
    const dispose = ctx.on('agent/status', ({ agent: subject, status }) => {
      if (subject === agent && status === 'idle') {
        dispose()
        resolve()
      }
    })
  })
}
