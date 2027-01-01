import { describe, expect, it } from 'vitest'

import { sentryOptions } from '@/lib/operations/sentry'

describe('Sentry monitoring configuration', () => {
  it('removes password reset fragments from navigation events and spans', () => {
    const url = '/auth/reset-password#recovery-secret'
    const options = sentryOptions({})
    const event = options.beforeSend({
      breadcrumbs: [{ message: 'Navigation to ' + url, data: { from: url } }],
      spans: [{ description:url, data: { 'url.fragment':'recovery-secret' } }],
    })
    expect(JSON.stringify(event)).not.toContain('recovery-secret')
  })
  it('fails closed unless monitoring and a DSN are both configured', () => {
    expect(sentryOptions({ MONITORING_ENABLED: 'false', SENTRY_DSN: 'https://public@example.invalid/1' }).enabled).toBe(false)
    expect(sentryOptions({ MONITORING_ENABLED: 'true' }).enabled).toBe(false)
  })

  it('captures errors without default PII, replay, or production debug noise', () => {
    const options = sentryOptions({ MONITORING_ENABLED: 'true', SENTRY_DSN: 'https://public@example.invalid/1', NODE_ENV: 'production' })
    expect(options).toMatchObject({
      enabled: true,
      dsn: 'https://public@example.invalid/1',
      sendDefaultPii: false,
      debug: false,
      tracesSampleRate: 0.05,
    })
  })

  it('redacts bearer-like path tokens and all URL query strings before transport', () => {
    const options = sentryOptions({ MONITORING_ENABLED: 'true', SENTRY_DSN: 'https://public@example.invalid/1' })
    const event = options.beforeSend({
      request: {
        url: 'https://booktrx.com/guest/bookings/guest-secret?hold=hold-secret&email=person@example.com',
        query_string: 'hold=hold-secret&email=person@example.com',
      },
      transaction: '/invitations/invitation-secret?next=/business',
      breadcrumbs: [{
        message: 'Navigated from https://booktrx.com/invitations/invitation-secret?next=/business',
        data: {
          url: 'https://booktrx.com/book/island-glow?hold=hold-secret',
          from: '/guest/bookings/guest-secret?hold=hold-secret',
          to: '/invitations/invitation-secret?next=/business',
        },
      }],
      spans: [{
        description: 'GET https://booktrx.com/guest/bookings/guest-secret?hold=hold-secret',
        data: { 'url.full': 'https://booktrx.com/invitations/invitation-secret?next=/business', 'url.query': 'hold=hold-secret' },
      }],
    })
    expect(JSON.stringify(event)).not.toContain('guest-secret')
    expect(JSON.stringify(event)).not.toContain('invitation-secret')
    expect(JSON.stringify(event)).not.toContain('hold-secret')
    expect(event.request.url).toBe('https://booktrx.com/guest/bookings/[REDACTED]')
    expect(event.request.query_string).toBe('[REDACTED]')
    expect(event.transaction).toBe('/invitations/[REDACTED]')
  })
})
