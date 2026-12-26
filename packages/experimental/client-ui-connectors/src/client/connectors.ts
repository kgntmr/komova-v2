/** The official connectors the Connectors tab offers, in display order. */

/** Dictionary prefix of one connector's title and description: its package name without the scope prefix. */
export type ConnectorId = 'notion' | 'linear'

/** One official connector bundle. */
export interface Connector {
  /** Dictionary prefix of its title and description. */
  readonly id: ConnectorId
  /** npm package name of its bundle, released with Komova at the same version. */
  readonly packageName: string
}

/** Every official connector, in display order. */
export const CONNECTORS: readonly Connector[] = [
  { id: 'notion', packageName: '@komova/kmv-notion' },
  { id: 'linear', packageName: '@komova/kmv-linear' },
]
