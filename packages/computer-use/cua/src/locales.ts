/** Locale-owned application-access approval messages. */

/** English application-access messages. */
export const en = {
  question: 'Allow agent to control this application via Local Agent?',
  detail: 'Once allowed, the agent can view and operate this app. You can manage app permissions anytime in plugin settings.',
  sessionDetail: 'Once allowed, the agent can view and operate this app for this conversation.',
  approve: 'Allow for this conversation',
}

/** Display translations resolved by the Client; wire choices stay unchanged. */
export const applicationAccessDisplay = {
  question: {
    en: en.question,
  },
  detail: { en: en.detail },
}
/** Session-only application-access display translations when persistent decisions are unavailable. */
export const sessionApplicationAccessDisplay = {
  ...applicationAccessDisplay,
  detail: {
    en: en.sessionDetail,
  },
  approve: {
    en: en.approve,
  },
}

/** Window consent never grants access to sibling windows or application launch. */
export const windowAccessQuestion = {
  en: 'Allow Local Agent to read, capture and control this window?',
}
/** Launch consent does not grant access to resulting windows. */
export const launchAccessQuestion = {
  en: 'Allow Local Agent to launch this entry? Window access is requested separately.',
}
