'use server'

import { platformSettings } from '@/modules/admin/settings'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import type { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { requireSuperAdmin } from '@/modules/admin/access'
import { BusinessIssue, businessTransition, locationInput, ownerEmail, profileInput, requireConfirmation, serviceInput, trialChange } from '@/modules/admin/businesses'
import { createOrganizationAudit } from '@/modules/organizations/audit'
import { trialWindow } from '@/modules/organizations/trial'
import { normalizeBusinessSlug } from '@/modules/settings/business-policy'

type Tx = Prisma.TransactionClient
const idInput = z.string().trim().min(1).max(191)

async function activeOwner(tx: Tx, email: unknown) {
  const owner = await tx.user.findFirst({
    where: { email: ownerEmail.parse(email), suspendedAt: null, deletionRequestedAt: null },
    select: { id: true, name: true, email: true },
  })
  if (!owner) throw new BusinessIssue('owner')
  return owner
}

async function checkOutstanding(tx: Tx, businessId: string, membershipId?: string) {
  const now = new Date()
  const appointment = await tx.bookingSegment.findFirst({
    where: { order: { businessId }, membershipId, endsAt: { gt: now }, status: { in: ['REQUESTED','CONFIRMED','IN_PROGRESS'] } },
    select: { id: true },
  })
  const hold = await tx.bookingHoldSegment.findFirst({
    where: { hold: {businessId, consumedAt:null, expiresAt:{gt:now}}, membershipId }, select:{id:true},
  })
  if (appointment || hold) throw new BusinessIssue('booked')
}

export async function manageBusiness(data: FormData) {
  const actor = await requireSuperAdmin()
  const fields = Object.fromEntries(data)
  const action = String(fields.action)
  let path = '/admin/businesses'
  let message = 'saved'
  try {
    const result = await prisma.$transaction(async tx => {
      const now = new Date()
      const audit = (businessId: string, action: string, details: Prisma.InputJsonObject) =>
        createOrganizationAudit(tx,{businessId,actorId:actor.id,actorRole:actor.platformRole,action,details})

      if (action === 'create') {
        const owner = await activeOwner(tx, fields.ownerEmail)
        const location = locationInput.parse(fields)
        const industry = z.string().trim().min(2).max(100).parse(fields.industry)
        const slug = z.string().min(1).max(120).parse(normalizeBusinessSlug(String(fields.slug ?? '')))
        if (await tx.storefrontSlugRedirect.findUnique({where:{oldSlug:slug}})) throw new BusinessIssue('duplicate')
        const description = z.string().trim().min(2).max(2000).parse(fields.description)
        const phone = z.string().trim().min(7).max(30).parse(location.phone)
        const email = ownerEmail.parse(location.email)
        const business = await tx.business.create({
          data: {
            name:location.name,slug,email,phone,description,status:'SETUP',...trialWindow(now,(await platformSettings(tx)).days),
            Policy:{create:{}},Locations:{create:{...location,slug:'main'}},
            Setup:{create:{profileComplete:true,firstLocationComplete:true}},
            Memberships:{create:{userId:owner.id,role:'OWNER'}},
            Applications:{create:{
              applicantId:owner.id,reviewerId:actor.id,ownerName:owner.name || owner.email,
              email,phone,address:location.address,industry,serviceSummary:description,
              status:'APPROVED',submittedAt:now,reviewedAt:now,decisionNote:'Provisioned by platform administration.',
            }},
          }, select:{id:true,slug:true},
        })
        await audit(business.id,'ADMIN_BUSINESS_CREATED',{ownerId:owner.id})
        return business
      }

      const id = idInput.parse(fields.businessId)
      const business = await tx.business.findUniqueOrThrow({where:{id}})
      if (business.updatedAt.toISOString() !== fields.version) throw new BusinessIssue('conflict')
      if (['suspend','archive','restore'].includes(action)) {
        requireConfirmation(business.slug,String(fields.confirm ?? ''))
        const status = businessTransition(business.status,action)
        if (status === 'ARCHIVED') await checkOutstanding(tx,id)
        await tx.business.update({where:{id},data:{status}})
        await audit(id,'ADMIN_BUSINESS_STATUS',{from:business.status,to:status})
        return business
      }

      if (!['SETUP','PUBLISHED','SUSPENDED'].includes(business.status)) throw new BusinessIssue('status')
      if (action === 'feature') {
        const featured = fields.featured === 'yes'
        await tx.business.update({where:{id},data:{featured}})
        await audit(id,'ADMIN_FEATURED_CHANGED',{featured})
      } else if (action === 'profile') {
        const values = profileInput.parse(fields)
        await tx.business.update({where:{id},data:values})
        await audit(id,'ADMIN_BUSINESS_EDITED',{fields:Object.keys(values)})
      } else if (action === 'extend' || action === 'end') {
        if (action === 'end') requireConfirmation(business.slug,String(fields.confirm ?? ''))
        const trialEndsAt = trialChange(business,action,Number(fields.days),now)
        await tx.business.update({where:{id},data:{trialEndsAt}})
        await audit(id,'ADMIN_TRIAL_CHANGED',{previous:business.trialEndsAt?.toISOString() ?? null, endsAt:trialEndsAt.toISOString()})
      } else if (action === 'transfer') {
        requireConfirmation(business.slug,String(fields.confirm ?? ''))
        const next = await activeOwner(tx,fields.ownerEmail)
        const current = await tx.businessMembership.findFirstOrThrow({
          where:{id:idInput.parse(fields.memberId),businessId:id,role:'OWNER',active:true},
        })
        const target = await tx.businessMembership.findUnique({where:{businessId_userId:{businessId:id,userId:next.id}}})
        if (target?.active && target.role === 'OWNER') throw new BusinessIssue('owner')
        await checkOutstanding(tx,id,current.id)
        if (target) await checkOutstanding(tx,id,target.id)
        await tx.businessMembership.upsert({
          where:{businessId_userId:{businessId:id,userId:next.id}},
          create:{businessId:id,userId:next.id,role:'OWNER'},update:{active:true,role:'OWNER'},
        })
        await tx.businessMembership.update({where:{id:current.id},data:{active:false}})
        await tx.businessInvitation.updateMany({
          where:{businessId:id,acceptedAt:null,revokedAt:null},
          data:{revokedAt:now,activeKey:null},
        })
        await tx.business.update({where:{id},data:{updatedAt:now}})
        await audit(id,'ADMIN_OWNERSHIP_TRANSFERRED',{from:current.userId,to:next.id})
      } else if (action === 'location') {
        const locationId = idInput.parse(fields.recordId)
        const location = await tx.location.findFirstOrThrow({where:{id:locationId,businessId:id}})
        if (location.updatedAt.toISOString() !== fields.recordVersion) throw new BusinessIssue('conflict')
        const values = locationInput.parse(fields)
        const clearCoordinates = values.address !== location.address
        await tx.location.update({where:{id:locationId,businessId:id},data:{
          ...values,...(clearCoordinates ? {latitude:null,longitude:null,coordinateSource:null}:{}),
        }})
        await audit(id,'ADMIN_LOCATION_EDITED',{locationId,clearCoordinates})
      } else if (action === 'service') {
        const offeringId = idInput.parse(fields.recordId)
        const service = await tx.serviceOffering.findFirstOrThrow({where:{id:offeringId,businessId:id}})
        if (service.updatedAt.toISOString() !== fields.recordVersion) throw new BusinessIssue('conflict')
        const values = serviceInput.parse(fields)
        if (values.priceCents < service.suggestedCashDepositCents ||
          (service.allowDeposit && service.depositKind === 'FIXED' && values.priceCents < (service.depositValue ?? 0))) throw new BusinessIssue('price')
        await tx.serviceOffering.update({where:{id:offeringId,businessId:id},data:values})
        await audit(id,'ADMIN_SERVICE_EDITED',{offeringId,previousPrice:service.priceCents,price:values.priceCents})
      } else throw new BusinessIssue('invalid')
      return business
    },{isolationLevel:'Serializable'})
    path += '/' + encodeURIComponent(result.id)
    if (action === 'create') message = 'created'
    for (const url of ['/admin','/admin/businesses','/admin/applications',path,'/business','/search','/','/s/'+result.slug]) revalidatePath(url)
  } catch (error) {
    const code = error && typeof error === 'object' && 'code' in error ? error.code : null
    message = error instanceof BusinessIssue ? error.code : error instanceof z.ZodError ? 'invalid'
      : code === 'P2002' ? 'duplicate' : code === 'P2025' || code === 'P2034' ? 'conflict' : 'failed'
    if (action !== 'create' && typeof fields.businessId === 'string' && /^[\w-]+$/.test(fields.businessId)) path += '/' + fields.businessId
  }
  redirect(path+'?notice='+message)
}
