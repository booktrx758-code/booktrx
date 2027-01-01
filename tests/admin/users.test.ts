import { beforeEach, describe, expect, it, vi } from 'vitest'
import { manageAccount } from '@/modules/admin/users'

const mocks = vi.hoisted(() => ({
  user: { findUnique: vi.fn(), create: vi.fn(), update: vi.fn(), delete: vi.fn() },
  businessMembership: { findFirst: vi.fn(), update: vi.fn(), count: vi.fn() },
  auditLog: { create: vi.fn() }, bookingOverride: { count: vi.fn() }, visitNote: { count: vi.fn() },
}))
vi.mock('@/lib/prisma', () => ({ prisma: { $transaction: (callback: (tx: unknown) => unknown) => callback(mocks) } }))
vi.mock('bcryptjs', () => ({ hash: vi.fn().mockResolvedValue('hashed') }))
const actor = { id:'root', platformRole:'ADMIN' as const, email:null, name:null }
const person = { id:'customer', name:'Lou', role:'USER', platformSuperAdmin:false, suspendedAt:null, email:'lou@example.com', updatedAt:new Date(), _count:{ BookingOrders:0 }, Employee:null }
const payload = { id:person.id, version:person.updatedAt.toISOString() }

describe('platform account administration', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.user.findUnique.mockResolvedValue(person)
    mocks.businessMembership.findFirst.mockResolvedValue(null)
    mocks.visitNote.count.mockResolvedValue(0)
    mocks.bookingOverride.count.mockResolvedValue(0)
  })

  it('normalizes account details, hashes credentials and never accepts a platform role from the browser', async () => {
    mocks.user.create.mockResolvedValue({id:'new'})
    await manageAccount(actor, { action:'create', name:' Lucy ', email:'LUCY@example.com', password:'test-only-password', role:'ADMIN' })
    expect(mocks.user.create).toHaveBeenCalledWith({data:{name:'Lucy',email:'lucy@example.com',hashedPassword:'hashed',role:'USER'},select:{id:true}})
    expect(mocks.auditLog.create).toHaveBeenCalledWith({data:expect.objectContaining({userId:'new',actorId:'root',action:'ACCOUNT_CREATED'})})
    expect(JSON.stringify(mocks.auditLog.create.mock.calls)).not.toContain('password')
  })

  it.each([{id:'root'}, {role:'ADMIN'}, {platformSuperAdmin:true}])('protects own and privileged accounts', async change => {
    mocks.user.findUnique.mockResolvedValue({...person,...change})
    await expect(manageAccount(actor, {...payload, action:'suspend'})).rejects.toThrow(/protected/i)
    expect(mocks.user.update).not.toHaveBeenCalled()
  })

  it('revokes current sessions when suspending', async () => {
    await manageAccount(actor, {...payload, action:'suspend'})
    expect(mocks.user.update).toHaveBeenCalledWith(expect.objectContaining({data:{sessionVersion:{increment:1},suspendedAt:expect.any(Date)}}))
    expect(mocks.auditLog.create).toHaveBeenCalledOnce()
  })

  it('refuses suspension while the user is an active business owner', async () => {
    mocks.businessMembership.findFirst.mockResolvedValue({role:'OWNER'})
    await expect(manageAccount(actor,{...payload, action:'suspend'})).rejects.toThrow(/ownership/i)
    expect(mocks.user.update).not.toHaveBeenCalled()
  })

  it.each(['BookingOrders','BookingHolds','Bookings','BusinessMemberships','SensitiveIntakeAudits','OwnedSpas','SupportTickets'])('retains accounts with linked %s',async relation => {
    mocks.user.findUnique.mockResolvedValue({...person, suspendedAt:new Date(),_count:{[relation]:1}})
    await expect(manageAccount(actor,{...payload, action:'delete',confirmation:person.email})).rejects.toThrow(/records/i)
    expect(mocks.user.delete).not.toHaveBeenCalled()
  })

  it('requires suspension and matching email before permanently deleting an unused account',async () => {
    const input = {...payload, action:'delete', confirmation:person.email}
    await expect(manageAccount(actor,input)).rejects.toThrow(/suspend/i)
    mocks.user.findUnique.mockResolvedValue({...person, suspendedAt:new Date()})
    await expect(manageAccount(actor,{...input,confirmation:'wrong@example.com'})).rejects.toThrow(/email/i)
    await manageAccount(actor,input)
    expect(mocks.user.delete).toHaveBeenCalledOnce()
    expect(mocks.auditLog.create).toHaveBeenCalledOnce()
  })

  it('blocks ownership changes and role changes on a different user', async () => {
    const input = {...payload, action:'role', membershipId:'membership', role:'MANAGER', membershipVersion:payload.version}
    mocks.businessMembership.findFirst.mockResolvedValue(null)
    await expect(manageAccount(actor,input)).rejects.toThrow()
    expect(mocks.businessMembership.findFirst).toHaveBeenCalledWith(expect.objectContaining({where:expect.objectContaining({userId:person.id,id:'membership'})}))
    await expect(manageAccount(actor,{...input,role:'OWNER'})).rejects.toThrow()
    expect(mocks.businessMembership.update).not.toHaveBeenCalled()
  })

  it('rejects edits from stale pages before writing', async () => {
    await expect(manageAccount(actor,{...payload,action:'revoke',version:'2021-01-01T00:00:00.000Z'})).rejects.toThrow(/refresh/i)
    expect(mocks.user.update).not.toHaveBeenCalled()
  })
})
