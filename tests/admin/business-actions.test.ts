import {beforeEach,expect,it,vi} from 'vitest'
import {manageBusiness} from '@/app/admin/businesses/actions'

const mocks = vi.hoisted(() => ({auth:vi.fn(),transaction:vi.fn(),redirect:vi.fn()}))
vi.mock('@/modules/admin/access',()=>({requireSuperAdmin:mocks.auth}))
vi.mock('@/lib/prisma',()=>({prisma:{$transaction:mocks.transaction}}))
vi.mock('next/cache',()=>({revalidatePath:vi.fn()}))
vi.mock('next/navigation',()=>({redirect:mocks.redirect}))

const business = {id:'store',slug:'my-store',status:'PUBLISHED',updatedAt:new Date()}
const tx = {
  business:{findUniqueOrThrow:vi.fn(),update:vi.fn()},
  auditLog:{create:vi.fn()},
  bookingSegment:{findFirst:vi.fn()},
  bookingHoldSegment:{findFirst:vi.fn()},
  location:{findFirstOrThrow:vi.fn(),update:vi.fn()},
}
const input = (action:string,fields:Record<string,string>={})=>{
  const data = new FormData()
  Object.entries({action,actorId:'spoofed',businessId:business.id,version:business.updatedAt.toISOString(),confirm:business.slug,...fields}).forEach(([k,v])=>data.set(k,v))
  return data
}

beforeEach(()=>{
  vi.resetAllMocks()
  mocks.auth.mockResolvedValue({id:'verified',platformRole:'ADMIN'})
  mocks.transaction.mockImplementation(work=>work(tx))
  tx.business.findUniqueOrThrow.mockResolvedValue(business)
})

it('authorizes before reading any business data',async ()=>{
  mocks.auth.mockRejectedValueOnce(new Error('denied'))
  await expect(manageBusiness(input('suspend'))).rejects.toThrow('denied')
  expect(mocks.transaction).not.toHaveBeenCalled()
})

it('logs the real actor together with a status update in a serializable transaction',async ()=>{
  await manageBusiness(input('suspend'))
  expect(tx.business.update).toHaveBeenCalledWith({where:{id:'store'},data:{status:'SUSPENDED'}})
  expect(mocks.transaction).toHaveBeenCalledWith(expect.any(Function),{isolationLevel:'Serializable'})
  expect(tx.auditLog.create).toHaveBeenCalledWith({data:{actorId:'verified',actorRole:'ADMIN',action:'ADMIN_BUSINESS_STATUS',details:{businessId:'store',from:'PUBLISHED',to:'SUSPENDED'}}})
})

it('blocks archival for open bookings or live holds',async ()=>{
  tx.bookingSegment.findFirst.mockResolvedValueOnce({id:'booked'})
  await manageBusiness(input('archive'))
  tx.bookingHoldSegment.findFirst.mockResolvedValueOnce({id:'held'})
  await manageBusiness(input('archive'))
  expect(mocks.redirect).toHaveBeenCalledWith('/admin/businesses/store?notice=booked')
  expect(tx.business.update).not.toHaveBeenCalled()
})

it('rejects stale submissions and does not silently overwrite concurrent changes',async ()=>{
  await manageBusiness(input('suspend',{version:'stale'}))
  expect(mocks.redirect).toHaveBeenCalledWith('/admin/businesses/store?notice=conflict')
  expect(tx.business.update).not.toHaveBeenCalled()
})

it('only looks up child locations in the selected workspace',async ()=>{
  tx.location.findFirstOrThrow.mockRejectedValueOnce({code:'P2025'})
  await manageBusiness(input('location',{recordId:'unrelated'}))
  expect(tx.location.findFirstOrThrow).toHaveBeenCalledWith({where:{id:'unrelated',businessId:'store'}})
  expect(tx.location.update).not.toHaveBeenCalled()
  expect(mocks.redirect).toHaveBeenCalledWith('/admin/businesses/store?notice=conflict')
})
