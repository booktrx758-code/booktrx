import { describe, expect, it } from 'vitest'
import { billingPeriod, decimalUnits, feeQuote, invoiceCsv, previousMonth, ratesFor } from '@/modules/admin/billing'

describe('platform billing', () => {
  it('uses closed Saint Lucia months including across the year boundary', () => {
    const now = new Date('2027-01-01T03:59:00Z')
    expect(previousMonth(now)).toBe('2026-11')
    expect(() => billingPeriod('2026-12', now)).toThrow()
    expect(() => billingPeriod('2025-00', now)).toThrow()
    const period = billingPeriod('2026-12', new Date('2027-01-01T04:00:00Z'))
    expect(period.start.toISOString()).toBe('2026-12-01T04:00:00.000Z')
    expect(period.end.toISOString()).toBe('2027-01-01T04:00:00.000Z')
  })

  it('distinguishes an explicit zero rate from an inherited rate', () => {
    const defaults = { monthlyCents: 9900, commissionBps: 325 }
    expect(ratesFor(defaults, { monthlyCents: 0, commissionBps: null })).toEqual({monthlyCents:0, commissionBps:325})
    expect(ratesFor(null,null)).toEqual({monthlyCents:0,commissionBps:0})
    expect(decimalUnits('0.29')).toBe(29)
    expect(decimalUnits('')).toBeNull()
    for (const bad of ['-1', '10.005', 'Infinity', '1e3', '100.01']) {
      expect(() => decimalUnits(bad, 10000)).toThrow()
    }
  })

  it('rounds fees once and checks storage bounds', () => {
    expect(feeQuote({monthlyCents:1200,commissionBps:250}, 1020)).toEqual({monthlyCents:1200,commissionBps:250,eligibleCents:1020,commissionCents:26,totalCents:1226})
    expect(() => feeQuote({monthlyCents:100,commissionBps:10000},2147483647)).toThrow()
  })

  it('escapes spreadsheet formulas and double quotes', () => {
    const csv = invoiceCsv([{ id:'abc',businessName:' =A1,"B"',month:'2026-08',monthlyCents:500,commissionBps:100,eligibleCents:2000,commissionCents:20,totalCents:520,paidCents:200 }])
    expect(csv).toContain(`"' =A1,""B"""`)
    expect(csv).toContain('3.20')
  })
})
