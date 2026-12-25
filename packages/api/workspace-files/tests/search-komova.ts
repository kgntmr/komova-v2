/** Local subprocess fixture with private Git configuration, without mutating process.env. */
import { mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import LocalSubprocessRuntime from '@komova/kmv-subprocess-local'
import type { Komova } from './komova.ts'

/** Mount rg's real process provider with a per-test home for native global ignore rules. */
export async function mountSearchSubprocess(komova: Komova): Promise<string> {
  const home = join(komova.outside, 'home')
  await mkdir(home)
  await komova.ctx.plugin(LocalSubprocessRuntime)
  const spawn = komova.ctx.subprocess.spawn.bind(komova.ctx.subprocess)
  komova.ctx.subprocess.spawn = spec => spawn({
    ...spec,
    env: { HOME: home, USERPROFILE: home, XDG_CONFIG_HOME: home, ...spec.env },
  })
  return home
}
