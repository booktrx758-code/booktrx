export type RateLimitPolicy = { limit: number; windowMs: number; bucket: string }
export type RateLimitResult = { allowed: boolean; remaining: number; retryAfterSeconds: number; resetAt: number }

export function rateLimitPolicy(pathname: string, method: string): RateLimitPolicy | null {
  const verb = method.toUpperCase()
  if (verb === 'OPTIONS' || verb === 'HEAD' || verb === 'GET') return null
  if (pathname === '/api/auth/signup') return { limit: 5, windowMs: 3_600_000, bucket: 'signup' }
  if (pathname.startsWith('/api/auth/')) return { limit: 10, windowMs: 60_000, bucket: 'auth' }
  if (pathname === '/api/bookings' || pathname === '/api/booking-holds') return { limit: 20, windowMs: 60_000, bucket: 'booking-write' }
  if (pathname === '/api/support' || pathname === '/api/reviews') return { limit: 10, windowMs: 60_000, bucket: 'public-write' }
  return null
}

export function clientIdentifier(headers: Headers) {
  const cdnAddress = headers.get('cf-connecting-ip')?.trim()
  if (cdnAddress) return cdnAddress
  const forwarded = headers.get('x-forwarded-for')?.split(',').map((part) => part.trim()).filter(Boolean)
  return forwarded?.at(-1) ?? 'unknown'
}

export function createMemoryRateLimiter(input: { now?: () => number; maxEntries?: number } = {}) {
  const now = input.now ?? Date.now
  const maxEntries = input.maxEntries ?? 10_000
  const entries = new Map<string, { count: number; resetAt: number }>()

  function consume(client: string, policy: RateLimitPolicy): RateLimitResult {
    const timestamp = now()
    const key = `${policy.bucket}:${client}`
    let entry = entries.get(key)
    if (!entry || timestamp >= entry.resetAt) {
      entry = { count: 0, resetAt: timestamp + policy.windowMs }
      entries.set(key, entry)
    }
    entry.count += 1
    if (entries.size > maxEntries) {
      for (const [entryKey, value] of Array.from(entries.entries())) {
        if (timestamp >= value.resetAt || entries.size > maxEntries) entries.delete(entryKey)
        if (entries.size <= maxEntries) break
      }
    }
    const remaining = Math.max(0, policy.limit - entry.count)
    return {
      allowed: entry.count <= policy.limit,
      remaining,
      retryAfterSeconds: Math.max(1, Math.ceil((entry.resetAt - timestamp) / 1_000)),
      resetAt: entry.resetAt,
    }
  }

  return { consume }
}

export const requestRateLimiter = createMemoryRateLimiter()
