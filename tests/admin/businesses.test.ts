import { describe, expect, it } from 'vitest'
import { businessTransition, serviceInput, trialChange, requireConfirmation } from '@/modules/admin/businesses'

describe('business controls', () => {
  it('restores privately, so publication checks still apply', () => {
    expect(businessTransition('PUBLISHED','suspend')).toBe('SUSPENDED')
    expect(businessTransition('SUSPENDED','archive')).toBe('ARCHIVED')
    expect(businessTransition('ARCHIVED','restore')).toBe('SETUP')
    expect(businessTransition('SUSPENDED','restore')).toBe('SETUP')
    expect(() => businessTransition('UNDER_REVIEW','suspend')).toThrow()
    expect(() => businessTransition('REJECTED','restore')).toThrow()
    expect(() => businessTransition('PUBLISHED','restore')).toThrow()
  })

  it('preserves paid plans and does not convert legacy businesses into trials', () => {
    const now = new Date('2027-02-01T00:00:00Z')
    const trialEndsAt = new Date('2027-02-10T00:00:00Z')
    const trial = {trialEndsAt, subscriptionEndsAt: null}
    expect(trialChange(trial,'extend',7,now).toISOString()).toBe('2027-02-17T00:00:00.000Z')
    expect(trialChange(trial,'end',0,now)).toEqual(now)
    expect(() => trialChange({...trial, subscriptionEndsAt:trialEndsAt},'end',0,now)).toThrow()
    expect(() => trialChange({...trial, trialEndsAt:null},'extend',5,now)).toThrow()
    expect(() => trialChange(trial,'extend',-2,now)).toThrow()
    expect(() => trialChange(trial,'extend',366,now)).toThrow()
    expect(() => trialChange(trial,'extend',1.5,now)).toThrow()
  })

  it('parses EC dollars and rejects invalid durations, prices and precision', () => {
    const input = {name:'Massage', category:'Bodywork', price:'19.99', durationMinutes:'60', description:''}
    expect(serviceInput.parse(input).priceCents).toBe(1999)
    for (const price of ['-1','', '4.567','1e2','99999999999']) expect(serviceInput.safeParse({...input,price}).success).toBe(false)
    expect(serviceInput.safeParse({...input,durationMinutes:'0'}).success).toBe(false)
  })

  it('requires the current storefront address before disruptive changes', () => {
    expect(() => requireConfirmation('island-glow','other')).toThrow()
    expect(() => requireConfirmation('island-glow','island-glow')).not.toThrow()
  })
})
