type AccessDates = { trialEndsAt?: Date | null; subscriptionEndsAt?: Date | null }

export const trialDays = 14

export function trialWindow(trialStartedAt: Date, days=trialDays) {
  return { trialStartedAt, trialEndsAt: new Date(trialStartedAt.getTime() + days * 86_400_000) }
}

export function bookingAccess(business: AccessDates, now = new Date()) {
  if (business.subscriptionEndsAt && business.subscriptionEndsAt > now) return 'subscribed'
  if (!business.trialEndsAt) return 'legacy'
  return business.trialEndsAt > now ? 'trial' : 'expired'
}

export function bookableBusiness(now = new Date()) {
  return {
    status: 'PUBLISHED' as const,
    OR: [{ trialEndsAt: null }, { trialEndsAt: { gt: now } }, { subscriptionEndsAt: { gt: now } }],
  }
}

// The paid-through day is inclusive in Saint Lucia (UTC−04:00 year-round).
export function paidThroughEnd(day: string) {
  const date = new Date(day + 'T00:00:00-04:00')
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== day) {
    throw new Error('Invalid subscription date')
  }
  return new Date(date.getTime() + 86_400_000)
}

export function localExpiry(date: Date) {
  return new Intl.DateTimeFormat('en-LC', {
    dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/St_Lucia',
  }).format(date)
}
