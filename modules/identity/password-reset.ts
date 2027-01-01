import { randomBytes, createHash } from 'node:crypto'
import { hash } from 'bcryptjs'
import { prisma } from '@/lib/prisma'
import { requestRateLimiter } from '@/lib/security/rate-limit'
import { sendTransactionalEmail } from '@/lib/notifications/email'
import type { Actor } from './session'

const digestOf = (token:string) => createHash('sha256').update(token).digest('hex')
type ResetSource = { email:string } | { admin:Actor; userId:string; version:string }

export async function requestReset(input:ResetSource) {
  const admin = 'admin' in input ? input.admin : null
  const url = new URL('/auth/reset-password',process.env.NEXTAUTH_URL)
  const token = randomBytes(32).toString('base64url')
  const digest = digestOf(token)
  const account = await prisma.$transaction(async tx=>{
    const user = await tx.user.findUnique({
      where:'email' in input ? {email:input.email} : {id:input.userId},
      select:{id:true,email:true,role:true,platformSuperAdmin:true,updatedAt:true,suspendedAt:true,hashedPassword:true,sessionVersion:true},
    })
    if (!user || !user.hashedPassword || user.suspendedAt) return null
    if ('admin' in input && (user.role === 'ADMIN' || user.platformSuperAdmin || user.id === admin?.id || user.updatedAt.toISOString() !== input.version)) return null
    const prior = await tx.passwordReset.findUnique({where:{userId:user.id},select:{requestedAt:true}})
    const now = new Date()
    if (prior && now.getTime()-prior.requestedAt.getTime() < 120000) return null
    if (!requestRateLimiter.consume(user.id,{bucket:'reset-account',limit:5,windowMs:3600000}).allowed) return null
    const fields = {digest,sessionVersion:user.sessionVersion,requestedAt:now,expiresAt:new Date(now.getTime()+1800000)}
    await tx.passwordReset.upsert({where:{userId:user.id},create:{userId:user.id,...fields},update:fields})
    if (admin) await tx.auditLog.create({data:{actorId:admin.id,actorRole:admin.platformRole,userId:user.id,action:'ACCOUNT_RESET_REQUESTED'}})
    return {id:user.id,email:user.email}
  }, {isolationLevel:'Serializable'})
  if (!account) return false

  // A fragment keeps the bearer token out of server request paths and referrers.
  url.hash = token
  const delivery = await sendTransactionalEmail({
    to:account.email,subject:'Reset your Booktrx password',
    text:'Open this link within 30 minutes to choose a new password. It works once.\n\n' + url.href +
      '\n\nIf you did not request a reset, ignore this email. Your password will stay the same.',
  })
  if (delivery.status === 'sent') return true
  await prisma.passwordReset.deleteMany({where:{userId:account.id,digest}})
  return false
}

export async function finishReset(token:string,password:string) {
  if (!/^[A-Za-z0-9_-]{43}$/.test(token) || password.length < 12 || Buffer.byteLength(password) > 72) return false
  const digest = digestOf(token)
  const reset = await prisma.passwordReset.findUnique({where:{digest}})
  if (!reset || reset.expiresAt <= new Date()) return false
  const hashedPassword = await hash(password,12)
  return prisma.$transaction(async tx=>{
    const used = await tx.passwordReset.deleteMany({where:{userId:reset.userId,digest,expiresAt:{gt:new Date()}}})
    if (used.count !== 1) return false
    const changed = await tx.user.updateMany({
      where:{id:reset.userId,sessionVersion:reset.sessionVersion,suspendedAt:null},
      data:{hashedPassword,sessionVersion:{increment:1}},
    })
    if (changed.count !== 1) return false
    await tx.auditLog.create({data:{userId:reset.userId,action:'ACCOUNT_PASSWORD_RESET',actorRole:'USER'}})
    return true
  })
}
