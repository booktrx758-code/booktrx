import { hash } from 'bcryptjs'
import { z } from 'zod'
import { prisma } from '@/lib/prisma'
import type { Actor } from '@/modules/identity/session'

export class AccountError extends Error {}

const profile = {
  name: z.string().trim().min(1).max(120),
  email: z.string().trim().max(191).email().toLowerCase(),
}
const target = { id: z.string().min(1).max(191), version: z.string().datetime() }
const accountOperation = z.discriminatedUnion('action', [
  z.object({ action:z.literal('create'), ...profile, password:z.string().min(12).max(72).refine(value => Buffer.byteLength(value) <= 72) }),
  z.object({ action:z.literal('edit'), ...target, ...profile }),
  z.object({ action:z.literal('role'), ...target, membershipId:target.id, membershipVersion:target.version, role:z.enum(['MANAGER','STAFF','ACCOUNTS']) }),
  z.object({ action:z.literal('delete'), ...target, confirmation:z.string().trim().toLowerCase() }),
  z.object({ action:z.enum(['suspend','reactivate','revoke']), ...target }),
])

// Only invoked by the super-admin server action. Browser fields never supply the actor or platform role.
export async function manageAccount(actor: Actor, raw: unknown) {
  const parsed = accountOperation.safeParse(raw)
  if (!parsed.success) throw new AccountError('Check the account details and try again. Passwords must be 12–72 characters and at most 72 bytes.')
  const input = parsed.data
  const hashedPassword = input.action === 'create' ? await hash(input.password,12) : undefined
  return prisma.$transaction(async tx => {
    const audit = (userId:string, action:string, details:Record<string,string | boolean> = {}) =>
      tx.auditLog.create({data:{actorId:actor.id,actorRole:actor.platformRole,userId,action,details}})

    if (input.action === 'create') {
      const user = await tx.user.create({data:{name:input.name,email:input.email,hashedPassword,role:'USER'},select:{id:true}})
      await audit(user.id,'ACCOUNT_CREATED')
      return user.id
    }

    const user = await tx.user.findUnique({
      where:{id:input.id},
      select:{
        id:true, role:true, platformSuperAdmin:true, email:true, suspendedAt:true, updatedAt:true,
        ...(input.action === 'delete' ? { Employee:{select:{id:true}}, _count:true } : {}),
      },
    })
    if (!user || user.updatedAt.toISOString() !== input.version) throw new AccountError('Account changed. Refresh and retry.')
    if (user.id === actor.id || user.role === 'ADMIN' || user.platformSuperAdmin) throw new AccountError('This account is protected.')
    const where = {id:user.id, updatedAt:user.updatedAt}
    const sessionVersion = {increment:1}

    if (input.action === 'delete') {
      if (!user.suspendedAt) throw new AccountError('Suspend this account before deleting it.')
      if (input.confirmation !== user.email.toLowerCase()) throw new AccountError('Type the current email address to confirm deletion.')
      if (user.Employee || Object.values(user._count).some(count => count > 0) ||
          await tx.visitNote.count({where:{authorId:user.id}}) ||
          await tx.bookingOverride.count({where:{actorUserId:user.id}})) {
        throw new AccountError('Linked records must be retained. Leave the account suspended to block access.')
      }
      await tx.user.delete({where})
      await audit(user.id,'ACCOUNT_DELETED')
      return null
    }

    if (input.action === 'role') {
      const member = await tx.businessMembership.findFirst({
        where:{id:input.membershipId,userId:user.id,active:true},
        select:{id:true,businessId:true,role:true,updatedAt:true,Locations:{select:{location:{select:{businessId:true,isActive:true}}}}},
      })
      if (!member || member.role === 'OWNER' || member.updatedAt.toISOString() !== input.membershipVersion || user.suspendedAt) {
        throw new AccountError('Membership unavailable. Refresh the page. Ownership changes belong in Businesses.')
      }
      if (!member.Locations.length || member.Locations.some(item=>item.location.businessId !== member.businessId || !item.location.isActive)) {
        throw new AccountError('Ask the owner to update assigned locations in Team first.')
      }
      if (member.role === input.role) throw new AccountError('Choose a different role.')
      if (member.role === 'STAFF') {
        const appointments = await tx.bookingSegment.count({where:{membershipId:member.id,status:{in:['CONFIRMED','REQUESTED','IN_PROGRESS']},endsAt:{gt:new Date()}}})
        if (appointments) throw new AccountError('Reassign upcoming appointments before changing this staff role.')
      }
      // Qualifications are staff-only. The owner reassigns services if this person returns to staff.
      await tx.staffQualification.updateMany({where:{membershipId:member.id,active:true},data:{active:false}})
      await tx.businessMembership.update({where:{id:member.id,updatedAt:member.updatedAt},data:{role:input.role}})
      await tx.user.update({where,data:{sessionVersion}})
      await audit(user.id,'ACCOUNT_MEMBERSHIP_CHANGED',{businessId:member.businessId,membershipId:member.id,before:member.role,after:input.role})
    } else if (input.action === 'edit') {
      await tx.user.update({where,data:{name:input.name,email:input.email,sessionVersion}})
      await audit(user.id,'ACCOUNT_UPDATED',{emailChanged:user.email !== input.email})
    } else {
      if (input.action === 'suspend' && await tx.businessMembership.findFirst({where:{userId:user.id,role:'OWNER',active:true},select:{id:true}})) {
        throw new AccountError('Transfer active business ownership before suspending this account.')
      }
      const status = input.action === 'revoke' ? {} : {suspendedAt:input.action === 'suspend' ? new Date() : null}
      await tx.user.update({where,data:{sessionVersion,...status}})
      await audit(user.id,{suspend:'ACCOUNT_SUSPENDED',reactivate:'ACCOUNT_REACTIVATED',revoke:'ACCOUNT_SESSIONS_REVOKED'}[input.action])
    }
    return user.id
  }, {isolationLevel:'Serializable'})
}
