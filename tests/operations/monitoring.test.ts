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
      environment: { MONITORING_ENABLED: 'true', OPERATIONS_WEBHOOK_URL: 'https://monitor.example.com/events' }, fetchImpl,
    })).resolves.toEqual({ status: 'failed' })
  })

  it('does not transmit events when monitoring is explicitly disabled', async () => {
    const fetchImpl = vi.fn()
    await expect(reportOperationalError(new Error('boom'), {}, {
      environment: { MONITORING_ENABLED: 'false', OPERATIONS_WEBHOOK_URL: 'https://monitor.example.com/events' }, fetchImpl,
    })).resolves.toEqual({ status: 'disabled' })
    expect(fetchImpl).not.toHaveBeenCalled()
  })

  it('does not transmit sensitive exception messages', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(new Response(null, { status: 202 }))
    await expect(reportOperationalError(new Error('token=secret person@example.com mysql://user:pass@db'), { route: '/api/bookings' }, {
      environment: { MONITORING_ENABLED: 'true', OPERATIONS_WEBHOOK_URL: 'https://monitor.example.com/events' }, fetchImpl,
    })).resolves.toEqual({ status: 'sent' })
    const body = JSON.parse(fetchImpl.mock.calls[0][1].body)
    expect(body.message).toBe('Error')
    expect(JSON.stringify(body)).not.toContain('person@example.com')
    expect(JSON.stringify(body)).not.toContain('mysql://')
  })
})
