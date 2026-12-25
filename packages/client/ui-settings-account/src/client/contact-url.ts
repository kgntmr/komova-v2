/** Contact page address, with the build and environment facts a questionnaire asks for. */
import type { AccountUserId } from '@komova/kmv-komova-account/types'
import type { ContactConfig } from '../contact-config.ts'

/**
 * Build an external questionnaire URL without authentication credentials.
 * @param config - questionnaire destination and supported source option.
 * @param context - account, build and environment facts sampled by the caller.
 * @returns questionnaire URL with hidden, optionally prefilled context fields.
 */
export function contactUrl(config: ContactConfig, context: {
  uid: AccountUserId | null | undefined
  version: string | undefined
  deviceInfo: string
  width: number
  height: number
  pixelRatio: number
}): string {
  const url = new URL(config.contactFormUrl)
  // Account and device facts go only to a questionnaire that was set up for them.
  if (config.contactSource === '') return url.href
  const ratio = Number.isFinite(context.pixelRatio) ? context.pixelRatio : 1
  const width = Math.round(context.width * ratio)
  const height = Math.round(context.height * ratio)
  const deviceInfo = [context.deviceInfo]
  if (width > 0 && height > 0) deviceInfo.push(`screen_resolution=${width}x${height}`)
  const fields = {
    uid: context.uid, source: config.contactSource, komova_version: context.version,
    device_info: deviceInfo.filter(Boolean).join('; '),
  }
  for (const [name, value] of Object.entries(fields)) {
    url.searchParams.set(`hide_${name}`, '1')
    url.searchParams.delete(`prefill_${name}`)
    if (value) url.searchParams.set(`prefill_${name}`, value)
  }
  // Exclude unsupported questionnaire fields from configured URLs.
  for (const name of ['os_version', 'device_brand', 'app_locale', 'screen_resolution', 'app_version', 'device_model']) {
    url.searchParams.delete(`prefill_${name}`)
    url.searchParams.delete(`hide_${name}`)
  }
  return url.href
}
