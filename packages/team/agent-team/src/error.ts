/** Typed Agent Teams failures. */

import { KomovaError } from '@komova/kmv-llm'

/** Stable failure raised by the Team domain. */
export class TeamError extends KomovaError {
  constructor(message: string, code: string, options?: ErrorOptions) {
    super(message, code, options)
    this.name = 'TeamError'
  }
}
