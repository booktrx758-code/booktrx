import { beforeEach, expect, it, vi } from 'vitest'
import { createHash } from 'node:crypto'
import { requestReset, finishReset } from '@/modules/identity/password-reset'

const db = vi.hoisted(()=>({
  user:{findUnique:vi.fn(),updateMany:vi.fn()},
  passwordReset:{findUnique:vi.fn(),upsert:vi.fn(),deleteMany:vi.fn()},
  auditLog:{create:vi.fn()},
  send:vi.fn(), hash:vi.fn(),
}))
vi.mock('@/lib/prisma',()=>({prisma:{...db,$transaction:(work:(tx:unknown)=>unknown)=>work(db)}}))
vi.mock('@/lib/notifications/email',()=>({sendTransactionalEmail:db.send}))
vi.mock('bcryptjs',()=>({hash:db.hash}))
const user = {id:'person',email:'user@example.com',role:'USER',hashedPassword:'old',sessionVersion:2,suspendedAt:null,updatedAt:new Date()}
const token = 'a'.repeat(43)
const row = {userId:user.id,digest:createHash('sha256').update(token).digest('hex'),sessionVersion:2,expiresAt:new Date(Date.now()+500000)}
const admin = {id:'admin',platformRole:'ADMIN' as const,email:null,name:null}
beforeEach(()=>{
  vi.resetAllMocks()
  vi.stubEnv('NEXTAUTH_URL','https://booktrx.com')
  db.user.findUnique.mockResolvedValue(user)
  db.user.updateMany.mockResolvedValue({count:1})
  db.passwordReset.deleteMany.mockResolvedValue({count:1})
  db.hash.mockResolvedValue('new')
  db.send.mockResolvedValue({status:'sent'})
})

it('emails the account address and persists only a digest, session version and 30 minute window', async ()=>{
  await requestReset({ email:user.email })
  const email=db.send.mock.calls[0][0]
  expect(email.to).toBe(user.email)
  const link = new URL(email.text.match(/https:\/\/\S+/)[0])
  expect(link.origin).toBe('https://booktrx.com')
  expect(link.search).toBe('')
  const value = link.hash.slice(1)
  expect(value).toHaveLength(43)
  const stored=db.passwordReset.upsert.mock.calls[0][0].create
  expect(stored.digest).toBe(createHash('sha256').update(value).digest('hex'))
  expect(stored.expiresAt.getTime()-stored.requestedAt.getTime()).toBe(1800000)
  expect(stored.sessionVersion).toBe(2)
  expect(JSON.stringify(stored)).not.toContain(value)
})

it('blocks suspended, missing and Google-only accounts and repeated requests', async ()=>{
  for (const account of [null,{...user,suspendedAt:new Date()},{...user,hashedPassword:null},user]) {
    db.user.findUnique.mockResolvedValueOnce(account)
    db.passwordReset.findUnique.mockResolvedValue({requestedAt:new Date()})
    await requestReset({email:user.email})
  }
  expect(db.send).not.toHaveBeenCalled()
})

it('requires the same account version, rejects privileged targets and audits administrative requests',async()=>{
  const input = {userId:user.id,admin,version:user.updatedAt.toISOString()}
  db.user.findUnique.mockResolvedValueOnce({...user,role:'ADMIN'})
  expect(await requestReset(input)).toBe(false)
  expect(await requestReset({...input,version:'stale'})).toBe(false)
  expect(await requestReset(input)).toBe(true)
  expect(db.send).toHaveBeenCalledOnce()
  expect(db.auditLog.create).toHaveBeenCalledWith({data:expect.objectContaining({actorId:'admin',userId:'person'})})
})

it('clears failed sends so another request can retry',async()=>{
  db.send.mockResolvedValue({status:'failed'})
  expect(await requestReset({email:user.email})).toBe(false)
  expect(db.passwordReset.deleteMany).toHaveBeenCalledOnce()
})

it('rejects expired, replayed, or malformed tokens and passwords over the bcrypt limit',async()=>{
  db.passwordReset.findUnique.mockResolvedValueOnce({...row,expiresAt:new Date(1)}).mockResolvedValueOnce(row)
  db.passwordReset.deleteMany.mockResolvedValueOnce({count:0})
  expect(await finishReset('bad','password-1234')).toBe(false)
  expect(await finishReset(token,'é'.repeat(38))).toBe(false)
  expect(await finishReset(token,'password-1234')).toBe(false)
  expect(await finishReset(token,'password-1234')).toBe(false)
  expect(db.user.updateMany).not.toHaveBeenCalled()
})

it('atomically consumes one token and rotates sessions only if the account is still eligible',async()=>{
  db.passwordReset.findUnique.mockResolvedValue(row)
  expect(await finishReset(token,'password-1234')).toBe(true)
  expect(db.user.updateMany).toHaveBeenCalledWith({where:{id:user.id,sessionVersion:2,suspendedAt:null},data:{hashedPassword:'new',sessionVersion:{increment:1}}})
  expect(db.passwordReset.deleteMany).toHaveBeenCalledWith({where:{userId:user.id,digest:row.digest,expiresAt:{gt:expect.any(Date)}}})
  expect(db.auditLog.create).toHaveBeenCalledOnce()
})
