import { describe, expect, it } from 'vitest'
import { bookingAccess, bookableBusiness, trialWindow, paidThroughEnd } from '@/modules/organizations/trial'

const now = new Date('2026-12-29T17:30:00Z')
const trial = trialWindow(now)

describe('business trial access', () => {
  it('starts on approval and closes exactly fourteen days later', () => {
    expect(trial.trialEndsAt.toISOString()).toBe('2027-01-12T17:30:00.000Z')
    expect(bookingAccess(trial, now)).toBe('trial')
    expect(bookingAccess(trial, trial.trialEndsAt)).toBe('expired')
  })

  it('preserves existing businesses and requires confirmed payment for extensions', () => {
    expect(bookingAccess({}, now)).toBe('legacy')
    expect(bookingAccess({ ...trial, subscriptionEndsAt: null }, trial.trialEndsAt)).toBe('expired')
    const paid = { ...trial, subscriptionEndsAt: paidThroughEnd('2027-01-31') }
    expect(bookingAccess(paid, trial.trialEndsAt)).toBe('subscribed')
    expect(bookingAccess(paid, new Date('2027-02-01T04:00:00Z'))).toBe('expired')
    expect(() => paidThroughEnd('2027-02-31')).toThrow()
    expect(bookableBusiness(now)).toEqual({ status: 'PUBLISHED', OR: [
      { trialEndsAt: null }, { trialEndsAt: { gt: now } }, { subscriptionEndsAt: { gt: now } },
    ] })
  })
})
