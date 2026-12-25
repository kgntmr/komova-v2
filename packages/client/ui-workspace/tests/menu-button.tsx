/** Inert factory content for row placement and label tests; menu gestures belong to ui-context-menu. */
import type { ContextMenuButtonProps } from '@komova/kmv-client-ui-context-menu/client'
import type { PropsRenderFactories } from '@komova/kmv-client-ui-slots/client'

/** Factory placeholder retaining only the caller's accessible label. */
export const renderMenuButton: PropsRenderFactories['renderFactorySlot'] = (_name, owner) => {
  const { label } = owner as ContextMenuButtonProps
  return <button type="button" aria-label={label} />
}
