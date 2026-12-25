import { KomovaError } from '@komova/kmv-error'
import { JOB_ERROR_CODES, JobError } from '@komova/kmv-jobs'
import { describe, expect, it } from 'vitest'

describe('JobError', () => {
  it.each(JOB_ERROR_CODES)('is a KomovaError named JobError with code %s', (code) => {
    const cause = new Error('registry detail')
    const error = new JobError('job operation failed', code, { cause })

    expect(error).toBeInstanceOf(KomovaError)
    expect(error).toMatchObject({ name: 'JobError', code, message: 'job operation failed', cause })
  })
})
