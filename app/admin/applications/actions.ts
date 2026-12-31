'use server'

import { prisma } from '@/lib/prisma'
import { requirePlatformAdmin } from '@/modules/organizations/access'
import { createOrganizationAudit } from '@/modules/organizations/audit'
import { paidThroughEnd } from '@/modules/organizations/trial'
import { revalidatePath } from 'next/cache'
import { reviewBusinessApplication } from '@/modules/organizations/applications'

export async function reviewApplicationAction(formData: FormData) {
	const decision = String(formData.get('decision'))
	if (decision !== 'APPROVED' && decision !== 'REJECTED') throw new Error('Invalid decision')
	await reviewBusinessApplication({ applicationId: String(formData.get('applicationId')), decision, note: String(formData.get('note') ?? '') })
	revalidatePath('/admin/applications')
}

export async function confirmSubscriptionAction(formData: FormData) {
  const admin = await requirePlatformAdmin()
  const end = paidThroughEnd(String(formData.get('paidThrough')))
  const reference = String(formData.get('reference') ?? '').trim()
  if (!reference || reference.length > 100 || formData.get('paymentConfirmed') !== 'on' || end <= new Date()) {
    throw new Error('Verify payment and the paid-through date.')
  }
  await prisma.$transaction(async (tx) => {
    const application = await tx.businessApplication.findUniqueOrThrow({
      where: { id: String(formData.get('applicationId')), status: 'APPROVED' },
    })
    const confirmed = await tx.business.updateMany({
      where: {
        id: application.businessId, status: { in: ['SETUP', 'PUBLISHED'] },
        upgradeRequestedAt: { not: null }, trialEndsAt: { lt: end },
        OR: [{ subscriptionEndsAt: null }, { subscriptionEndsAt: { lt: end } }],
      },
      data: { subscriptionEndsAt: end, upgradeRequestedAt: null },
    })
    if (!confirmed.count) throw new Error('Check the pending request and select a date beyond the current plan.')
    await createOrganizationAudit(tx, {
      businessId: application.businessId, actorId: admin.id, actorRole: admin.platformRole,
      action: 'SUBSCRIPTION_CONFIRMED', details: { reference, endsAt: end.toISOString() },
    })
  })
  revalidatePath('/admin/applications', 'layout')
  revalidatePath('/business', 'layout')
}
