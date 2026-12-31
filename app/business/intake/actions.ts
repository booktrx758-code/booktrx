'use server'

import type { IntakeQuestionType } from '@prisma/client'
import { revalidatePath } from 'next/cache'

import { prisma } from '@/lib/prisma'
import { requireWorkspaceRole } from '@/modules/organizations/context'

const allowedTypes = new Set<IntakeQuestionType>(['SHORT_TEXT', 'LONG_TEXT', 'SINGLE_CHOICE', 'MULTIPLE_CHOICE', 'YES_NO', 'DATE', 'CONSENT', 'SIGNATURE'])

export async function createIntakeTemplateAction(formData: FormData) {
  const context = await requireWorkspaceRole(['OWNER', 'MANAGER'])
  const name = String(formData.get('name') ?? '').trim()
  const offeringId = String(formData.get('offeringId') ?? '')
  const ids = formData.getAll('row').map(String)
  if (name.length < 2 || name.length > 191 || !ids.length || ids.length > 30 || new Set(ids).size !== ids.length) return 'Enter a name and include 1–30 questions.'
  const questions = ids.map((id, sortOrder) => {
    const field = (key: string) => String(formData.get(id + '.' + key) ?? '').trim()
    const type = field('type') as IntakeQuestionType
    const choice = type === 'SINGLE_CHOICE' || type === 'MULTIPLE_CHOICE'
    const options = choice ? [...new Set(field('options').split(',').map(value => value.trim()).filter(Boolean))] : undefined
    return {
      stableKey: crypto.randomUUID(), sortOrder, type, label: field('label'), options,
      required: type === 'CONSENT' || field('required') === 'on',
      sensitive: type === 'SIGNATURE' || field('sensitive') === 'on',
    }
  })
  for (const q of questions) {
    if (!allowedTypes.has(q.type) || q.label.length < 2 || q.label.length > 191) return 'Check question ' + (q.sortOrder + 1) + ' and its answer type.'
    if (q.options && (q.options.length < 2 || q.options.join(', ').length > 5000)) return 'Provide at least two distinct choices for question ' + (q.sortOrder + 1) + ' (5,000 characters maximum).'
  }
  const offering = await prisma.serviceOffering.findFirst({ where: { id: offeringId, businessId: context.business.id, active: true }, select: { id: true } })
  if (!offering) return 'Choose an active service.'
  const revisionOf = String(formData.get('revisionOf') ?? '')
  const businessId = context.business.id
  const saved = await prisma.$transaction(async tx => {
    if (revisionOf) {
      // A stale editor cannot retire a newer version or a different business's form.
      const retired = await tx.intakeTemplate.updateMany({
        where: { id: revisionOf, active: true, businessId, Services: { some: { offeringId }, every: { offeringId } } },
        data: { active: false },
      })
      if (!retired.count) return false
    }
    await tx.intakeTemplate.create({ data: {
      businessId, name,
      Questions: { create: questions },
      Services: { create: { offeringId } },
    } })
    return true
  })
  if (!saved) return 'This form has changed. Reload and edit its latest version.'
  revalidatePath('/business/intake')
  return null
}
