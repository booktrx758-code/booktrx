'use server'

import { prisma } from '@/lib/prisma'
import { requireActor } from '@/modules/identity/session'

export async function saveReminderPreferences(email: boolean, inApp: boolean) {
  const actor = await requireActor()
  if (typeof email !== 'boolean' || typeof inApp !== 'boolean') throw new Error('INVALID_PREFERENCES')
  await prisma.user.update({
    where: { id: actor.id },
    data: { reminderEmail: email, reminderInApp: inApp },
    select: { id: true },
  })
}
