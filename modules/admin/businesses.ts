import type { BusinessStatus } from '@prisma/client'
import { z } from 'zod'

export const messages = {
  saved: 'Changes saved.',
  created: 'Business created. The owner can finish setup and publish from their workspace.',
  invalid: 'Check the required fields and try again.',
  conflict: 'This record changed or is no longer available. Reload and try again.',
  duplicate: 'That web address is already in use. Choose a different one.',
  owner: 'Enter an active account email different from the current owner.',
  confirmed: 'Enter the exact storefront address shown to confirm.',
  status: 'That change is unavailable for this storefront status.',
  booked: 'Resolve upcoming appointments and active reservations before making this change.',
  trial: 'Only unpaid trials can be extended or ended. Enter 1 to 365 whole days to extend.',
  price: 'The price cannot be lower than the configured deposit.',
  failed: 'Unable to save changes. Please try again.',
}

export class BusinessIssue extends Error {
  constructor(readonly code: keyof typeof messages) { super(messages[code]) }
}

export function businessTransition(status: BusinessStatus, change: string): BusinessStatus {
  if (change === 'restore' && (status === 'SUSPENDED' || status === 'ARCHIVED')) return 'SETUP'
  if (change === 'archive' && ['SETUP','PUBLISHED','SUSPENDED'].includes(status)) return 'ARCHIVED'
  if (change === 'suspend' && ['SETUP','PUBLISHED'].includes(status)) return 'SUSPENDED'
  throw new BusinessIssue('status')
}

export function trialChange(
  plan: {trialEndsAt: Date | null; subscriptionEndsAt: Date | null},
  change: string, days: number, now: Date,
) {
  if (!plan.trialEndsAt || plan.subscriptionEndsAt) throw new BusinessIssue('trial')
  if (change === 'end' && plan.trialEndsAt > now) return now
  if (change !== 'extend' || !Number.isInteger(days) || days < 1 || days > 365) throw new BusinessIssue('trial')
  return new Date(Math.max(now.getTime(),plan.trialEndsAt.getTime()) + days * 86400000)
}

export function requireConfirmation(slug: string, entered: string) {
  if (!slug || slug !== entered.trim()) throw new BusinessIssue('confirmed')
}

export const ownerEmail = z.string().trim().email().max(191).toLowerCase()
const optionalEmail = z.union([ownerEmail,z.literal('')]).transform(value => value || null)
const contact = {
  name: z.string().trim().min(1).max(120),
  phone: z.string().trim().max(30).transform(value => value || null),
  email: optionalEmail,
}
const description = z.string().trim().max(2000).transform(value => value || null)
export const profileInput = z.object({...contact,description})
export const locationInput = z.object({...contact,address:z.string().trim().min(1).max(191)})
export const serviceInput = z.object({
  name: contact.name, description,
  category: z.string().trim().min(1).max(100),
  durationMinutes: z.coerce.number().int().min(1).max(1440),
  price: z.string().trim().regex(/^\d{1,8}(\.\d{1,2})?$/).transform(value => Math.round(Number(value)*100)).pipe(z.number().int().max(2147483647)),
}).transform(({price,...service}) => ({...service,priceCents:price}))
