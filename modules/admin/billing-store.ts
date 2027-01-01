import type { Prisma } from '@prisma/client'
import { billingPeriod, feeQuote, ratesFor } from './billing'

export async function previewInvoice(db: Prisma.TransactionClient, businessId: string, month: string) {
  const { start, end } = billingPeriod(month)
  const business = await db.business.findUniqueOrThrow({
    where: { id: businessId },
    select: { name: true, createdAt: true, trialEndsAt: true, status: true },
  })
  if (['APPLICATION','UNDER_REVIEW','REJECTED'].includes(business.status)) return null
  const from = new Date(Math.max(start.getTime(), business.createdAt.getTime(), business.trialEndsAt?.getTime() ?? 0))
  if (from >= end) return null
  const rates = await db.platformRate.findMany({ where: { scope: { in: ['platform', 'business:' + businessId] } } })
  const current = ratesFor(rates.find(r => r.scope === 'platform'), rates.find(r => r.scope !== 'platform'))
  const services = await db.bookingSegment.aggregate({
    where: {
      startsAt: { gte: from, lt: end }, status: 'COMPLETED',
      order: { businessId, origin: { not: 'LEGACY' }, currency: 'XCD', status: { in: ['COMPLETED','PARTIALLY_CANCELLED','CONFIRMED','REQUESTED'] } },
    },
    _sum: { priceCents: true },
  })
  // Waive the subscription fee for any partial first month.
  const quote = feeQuote({ ...current, monthlyCents: from > start ? 0 : current.monthlyCents }, services._sum.priceCents ?? 0)
  return { businessId, businessName: business.name, month, ...quote }
}

export async function recordReceipt(db: Prisma.TransactionClient, invoiceId: string, amountCents: number, reference: string, expectedPaid: number) {
  const invoice = await db.platformInvoice.findUniqueOrThrow({ where: { id: invoiceId } })
  const paidCents = expectedPaid + amountCents
  if (!Number.isInteger(amountCents) || !amountCents || !Number.isInteger(expectedPaid) ||
      invoice.paidCents !== expectedPaid || paidCents < 0 || paidCents > invoice.totalCents ||
      !reference.trim() || reference.length > 100) throw new Error('Invalid payment.')
  const updated = await db.platformInvoice.updateMany({ where: { id: invoiceId, paidCents: expectedPaid }, data: { paidCents } })
  if (!updated.count) throw new Error('Balance changed.')
  await db.platformReceipt.create({ data: { invoiceId, amountCents, reference: reference.trim() } })
  return invoice
}
