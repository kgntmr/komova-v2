/** Public contact options shared by Host and Client. */
import z from '@komova/schemastery'

/** Questionnaire destination shared by Host and Client. */
export interface ContactConfig {
  /** HTTPS questionnaire URL; override for a test form. */
  contactFormUrl: string
  /** Source name a questionnaire expects; empty for a plain page, which then receives no account or device facts. */
  contactSource: string
}
/** Validate public questionnaire options. */
export const ContactConfigFields = {
  contactFormUrl: z.string().pattern(/^https:\/\/[^/\s]+\//).default('https://github.com/kgntmr/komova-v2/issues'),
  contactSource: z.string().default(''),
}
/** Validate public questionnaire options. */
export const ContactConfig: z<Partial<ContactConfig>, ContactConfig> = z.object(ContactConfigFields)
/** Bootstrap key containing no account credentials. */
export const CONTACT_CONFIG_GLOBAL = '__KMV_CONTACT_CONFIG__'
