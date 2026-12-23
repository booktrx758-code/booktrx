'use server'

import { revalidatePath } from 'next/cache'
import { requireActor } from '@/modules/identity/session'
import { cancelDeletionRequest, requestAccountDeletion } from '@/modules/profile/privacy'

export async function requestDeletionAction(formData: FormData) {
  const actor = await requireActor()
  await requestAccountDeletion({ actorId: actor.id, reason: String(formData.get('reason') ?? '') })
  revalidatePath('/profile/privacy')
}

export async function cancelDeletionAction() {
  const actor = await requireActor()
  await cancelDeletionRequest({ actorId: actor.id })
  revalidatePath('/profile/privacy')
}
