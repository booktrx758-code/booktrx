import { describe, expect, it, vi } from 'vitest'

import { buildBookingConfirmationEmail, sendTransactionalEmail } from '@/lib/notifications/email'

describe('transactional email adapter', () => {
  const message = { to: 'customer@example.com', subject: 'Booking confirmed', text: 'Confirmed', html: '<p>Confirmed</p>' }

  it('is a safe no-op until email is configured', async () => {
    const fetchImpl = vi.fn()
    await expect(sendTransactionalEmail(message, { environment: {}, fetchImpl })).resolves.toEqual({ status: 'disabled' })
    expect(fetchImpl).not.toHaveBeenCalled()
  })

  it('stays disabled when the feature flag is false even if credentials remain configured', async () => {
    const fetchImpl = vi.fn()
    await expect(sendTransactionalEmail(message, {
      environment: { EMAIL_ENABLED: 'false', RESEND_API_KEY: 're_secret', EMAIL_FROM: 'Booktrx <bookings@booktrx.com>' },
      fetchImpl,
    })).resolves.toEqual({ status: 'disabled' })
    expect(fetchImpl).not.toHaveBeenCalled()
  })

  it('sends through Resend without returning or logging credentials', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(new Response(JSON.stringify({ id: 'email_123' }), { status: 200 }))
    await expect(sendTransactionalEmail(message, {
      environment: { EMAIL_ENABLED: 'true', RESEND_API_KEY: 're_secret', EMAIL_FROM: 'Booktrx <bookings@booktrx.com>' }, fetchImpl,
    })).resolves.toEqual({ status: 'sent', id: 'email_123' })
    expect(fetchImpl).toHaveBeenCalledWith('https://api.resend.com/emails', expect.objectContaining({
      method: 'POST', headers: expect.objectContaining({ Authorization: 'Bearer re_secret' }),
    }))
  })

  it('returns a safe failure for provider errors', async () => {
    const fetchImpl = vi.fn().mockResolvedValue(new Response('provider internals', { status: 500 }))
    await expect(sendTransactionalEmail(message, {
      environment: { EMAIL_ENABLED: 'true', RESEND_API_KEY: 're_secret', EMAIL_FROM: 'Booktrx <bookings@booktrx.com>' }, fetchImpl,
    })).resolves.toEqual({ status: 'failed', code: 'EMAIL_PROVIDER_ERROR' })
  })

  it('builds a confirmation containing the appointment time and account-safe booking link', () => {
    const email = buildBookingConfirmationEmail({
      customerName: 'Customer',
      orderId: 'order-1',
      status: 'CONFIRMED',
      startsAt: new Date('2026-12-28T14:00:00.000Z'),
      baseUrl: 'https://booktrx.com',
      guestAccessToken: null,
    })
    expect(email.subject).toContain('confirmed')
    expect(email.text).toContain('December')
    expect(email.text).toContain('https://booktrx.com/profile/bookings/order-1')
  })
})
