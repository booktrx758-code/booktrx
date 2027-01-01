import { describe, expect, it, vi } from 'vitest'
import { previewInvoice, recordReceipt } from '@/modules/admin/billing-store'

function database() {
  const db = {
    business: { findUniqueOrThrow: vi.fn().mockResolvedValue({name:'Sample',createdAt:new Date('2024-01-01Z'),trialEndsAt:new Date('2025-03-09Z'),status:'PUBLISHED'}) },
    platformRate: { findMany: vi.fn().mockResolvedValue([{scope:'platform',monthlyCents:5000,commissionBps:250}]) },
    bookingSegment: { aggregate: vi.fn().mockResolvedValue({_sum:{priceCents:18000}}) },
    platformInvoice: { findUniqueOrThrow: vi.fn().mockResolvedValue({id:'inv',totalCents:6500,paidCents:2500}),updateMany: vi.fn().mockResolvedValue({count:1}) },
    platformReceipt: { create: vi.fn() },
  }
  return {db,client:db as unknown as Parameters<typeof previewInvoice>[0]}
}

describe('invoice snapshots',()=>{
  it('excludes free trials, cancellations and legacy imports and waives partial month subscriptions', async()=>{
    const {db,client}=database()
    expect(await previewInvoice(client,'b','2025-02')).toBeNull()
    expect(await previewInvoice(client,'b','2025-03')).toMatchObject({monthlyCents:0,commissionCents:450,totalCents:450})
    expect(db.bookingSegment.aggregate).toHaveBeenCalledWith(expect.objectContaining({where:expect.objectContaining({
      status:'COMPLETED', order:expect.objectContaining({businessId:'b',origin:{not:'LEGACY'},currency:'XCD'}),
      startsAt:{gte:new Date('2025-03-09Z'),lt:new Date('2025-04-01T04:00:00Z')},
    })}))
    expect(await previewInvoice(client,'b','2025-04')).toMatchObject({monthlyCents:5000,commissionCents:450,totalCents:5450})
  })

  it('records a signed correction with its reference',async()=>{
    const {db,client}=database()
    await recordReceipt(client,'inv',-1000,'Refund-1',2500)
    expect(db.platformInvoice.updateMany).toHaveBeenCalledWith({where:{id:'inv',paidCents:2500},data:{paidCents:1500}})
    expect(db.platformReceipt.create).toHaveBeenCalledWith({data:{invoiceId:'inv',amountCents:-1000,reference:'Refund-1'}})
  })

  it('rejects overcollection, excessive corrections, stale balances and concurrent updates',async()=>{
    const {db,client}=database()
    await expect(recordReceipt(client,'inv',4001,'Receipt',2500)).rejects.toThrow()
    await expect(recordReceipt(client,'inv',-2501,'Correction',2500)).rejects.toThrow()
    await expect(recordReceipt(client,'inv',1,'Receipt',0)).rejects.toThrow()
    db.platformInvoice.updateMany.mockResolvedValue({count:0})
    await expect(recordReceipt(client,'inv',1,'Receipt',2500)).rejects.toThrow()
    expect(db.platformReceipt.create).not.toHaveBeenCalled()
  })
})
