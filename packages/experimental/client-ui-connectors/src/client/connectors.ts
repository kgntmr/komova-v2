/** The official connectors the Connectors tab offers, in display order. */

/** Dictionary prefix of one connector's title and description: its package name without the scope prefix. */
export type ConnectorId = 'feishu' | 'wecom' | 'dingtalk' | 'tencent-meeting' | 'notion' | 'tencent-docs' | 'linear'

/** One official connector bundle. */
export interface Connector {
  /** Dictionary prefix of its title and description. */
  readonly id: ConnectorId
  /** npm package name of its bundle, released with Komova at the same version. */
  readonly packageName: string
}

/** Every official connector, in display order. */
export const CONNECTORS: readonly Connector[] = [
  { id: 'feishu', packageName: '@komova/kmv-feishu' },
  { id: 'wecom', packageName: '@komova/kmv-wecom' },
  { id: 'dingtalk', packageName: '@komova/kmv-dingtalk' },
  { id: 'tencent-meeting', packageName: '@komova/kmv-tencent-meeting' },
  { id: 'notion', packageName: '@komova/kmv-notion' },
  { id: 'tencent-docs', packageName: '@komova/kmv-tencent-docs' },
  { id: 'linear', packageName: '@komova/kmv-linear' },
]
