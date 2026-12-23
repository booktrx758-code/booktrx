import { describe, expect, it, vi } from 'vitest'

import { redactOperationalContext, reportOperationalError } from '@/lib/operations/monitoring'

describe('operational monitoring', () => {
  it('redacts secrets and direct customer identifiers recursively', () => {
    expect(redactOperationalContext({ token: 'abc', email: 'person@example.com', nested: { password: 'secret', route: '/api/bookings' } })).toEqual({
      token: '[REDACTED]', email: '[REDACTED]', nested: { password: '[REDACTED]', route: '/api/bookings' },
    })
  })

  it('is disabled without a webhook and never throws on delivery failure', async () => {
    const fetchImpl = vi.fn().mockRejectedValue(new Error('network failed'))
    await expect(reportOperationalError(new Error('boom'), {}, { environment: {}, fetchImpl })).resolves.toEqual({ status: 'disabled' })
    await expect(reportOperationalError(new Error('boom'), { password: 'bad' }, {
      environment: { OPERATIONS_WEBHOOK_URL: 'https://monitor.example.com/events' }, fetchImpl,
    })).resolves.toEqual({ status: 'failed' })
  })
})
