'use server'

import { revalidatePath } from 'next/cache'
import { prisma } from '@/lib/prisma'
import { requireWorkspaceRole } from '@/modules/organizations/context'
import { createOrganizationAudit } from '@/modules/organizations/audit'

export async function requestUpgradeAction(formData: FormData) {
  const { actor, business } = await requireWorkspaceRole(['OWNER'])
  if (formData.get('businessId') !== business.id) throw new Error('Workspace changed. Refresh and try again.')
  await prisma.$transaction(async (tx) => {
    const requested = await tx.business.updateMany({
      where: { id: business.id, trialEndsAt: { not: null }, status: { in: ['SETUP', 'PUBLISHED'] }, upgradeRequestedAt: null },
      data: { upgradeRequestedAt: new Date() },
    })
    if (requested.count) await createOrganizationAudit(tx, {
      businessId: business.id, actorId: actor.id, actorRole: actor.platformRole, action: 'SUBSCRIPTION_REQUESTED',
    })
  })
  revalidatePath('/business', 'layout')
  revalidatePath('/admin/applications', 'layout')
}
