/** Official Komova occupants of the profile-gated sidebar brand slots. */
import type { Context as ClientContext } from '@komova/cordis'
import type {} from '@komova/kmv-client-ui-renderer/client'
import type {} from '@komova/kmv-client-ui-sidebar/client'
import { OfficialBrandMark, OfficialBrandName } from './Brand.tsx'

/** Required service: the UI slot registry. */
export const inject = ['slots']

/**
 * Fill the official sidebar artwork.
 * @param ctx - Client root context.
 */
export function apply(ctx: ClientContext): void {
  if (process.env.KMV_CLIENT_BUILD_PROFILE !== 'official') return
  ctx.slots.inject('sidebar.brand.mark', () =>
    ctx.slots.inject('sidebar.brand.name', function* () {
      yield ctx.slots.register({ name: 'sidebar.brand.mark' }, OfficialBrandMark)
      yield ctx.slots.register({ name: 'sidebar.brand.name' }, OfficialBrandName)
    }))
}
