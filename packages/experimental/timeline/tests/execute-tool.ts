import type { Context } from '@komova/cordis'
import type { ToolExecutionInput, ToolExecutionResult } from '@komova/kmv-tools'

/** Dispatch one fixture call through the selected root tool registry. */
export async function executeTool(
  ctx: Context,
  { agent, arguments: args, callId, name, signal }: ToolExecutionInput,
): Promise<ToolExecutionResult> {
  const batch = await ctx.tools.execute({
    ...(agent === undefined ? {} : { agent }),
    signal,
    calls: [{ type: 'tool-call', id: callId, name, arguments: JSON.stringify(args) }],
  })
  const outcome = batch.results[0]
  if (outcome === undefined) throw new Error('Missing fixture tool result')
  return outcome.result
}
