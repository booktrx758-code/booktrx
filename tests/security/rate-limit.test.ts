import { describe, expect, it } from 'vitest'

import { clientIdentifier, createMemoryRateLimiter, rateLimitPolicy } from '@/lib/security/rate-limit'

describe('request rate limiting', () => {
  it('applies strict policies to authentication and public mutations', () => {
    expect(rateLimitPolicy('/api/auth/callback/credentials', 'POST')).toEqual({ limit: 10, windowMs: 60_000, bucket: 'auth' })
    expect(rateLimitPolicy('/api/auth/signup', 'POST')).toEqual({ limit: 5, windowMs: 3_600_000, bucket: 'signup' })
    expect(rateLimitPolicy('/api/bookings', 'POST')).toEqual({ limit: 20, windowMs: 60_000, bucket: 'booking-write' })
    expect(rateLimitPolicy('/api/health', 'GET')).toBeNull()
    expect(rateLimitPolicy('/search', 'GET')).toBeNull()
  })

  it('prefers the CDN-provided address and otherwise uses the last forwarded hop', () => {
    expect(clientIdentifier(new Headers({ 'cf-connecting-ip': '203.0.113.4', 'x-forwarded-for': 'spoofed, 10.0.0.2' }))).toBe('203.0.113.4')
    expect(clientIdentifier(new Headers({ 'x-forwarded-for': '198.51.100.8, 10.0.0.2' }))).toBe('10.0.0.2')
    expect(clientIdentifier(new Headers())).toBe('unknown')
  })

  it('blocks after the limit and resets at the next window', () => {
    let now = 1_000
    const limiter = createMemoryRateLimiter({ now: () => now })
    const policy = { limit: 2, windowMs: 1_000, bucket: 'test' }
    expect(limiter.consume('client', policy)).toMatchObject({ allowed: true, remaining: 1 })
    expect(limiter.consume('client', policy)).toMatchObject({ allowed: true, remaining: 0 })
    expect(limiter.consume('client', policy)).toMatchObject({ allowed: false, remaining: 0, retryAfterSeconds: 1 })
    now = 2_001
    expect(limiter.consume('client', policy)).toMatchObject({ allowed: true, remaining: 1 })
  })
})
