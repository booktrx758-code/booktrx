'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { prisma } from '@/lib/prisma'
import { requireSuperAdmin } from '@/modules/admin/access'
import { billingPeriod, decimalUnits } from '@/modules/admin/billing'
import { previewInvoice, recordReceipt } from '@/modules/admin/billing-store'

export async function billingAction(data: FormData) {
  const actor = await requireSuperAdmin()
  const field = (name: string) => String(data.get(name) ?? '').trim()
  const action = field('action')
  const businessId = field('businessId')
  const month = field('month')
  const params = new URLSearchParams({ businessId, month })
  let result = 'saved'
  try {
    billingPeriod(month)
    await prisma.$transaction(async tx => {
      const audit = (name: string, details: Record<string,string | number | null>) => tx.auditLog.create({
        data: { actorId: actor.id, actorRole: actor.platformRole, action: name, details },
      })
      if (action === 'defaults' || action === 'override') {
        if (!data.has('monthly') || !data.has('commission')) throw new Error()
        const values = { monthlyCents: decimalUnits(field('monthly')), commissionBps: decimalUnits(field('commission'), 10000) }
        if (action === 'defaults' && (values.monthlyCents == null || values.commissionBps == null)) throw new Error()
        if (action === 'override') await tx.business.findUniqueOrThrow({ where: { id: businessId }, select: { id: true } })
        const scope = action === 'defaults' ? 'platform' : 'business:' + businessId
        await tx.platformRate.upsert({ where: { scope }, create: { scope, ...values }, update: values })
        await audit('PLATFORM_PRICING_CHANGED', { scope, ...values })
        return
      }
      if (field('confirm') !== 'on') throw new Error()
      if (action === 'issue') {
        const quote = await previewInvoice(tx, businessId, month)
        if (!quote || !quote.totalCents || JSON.stringify(quote) !== field('preview')) throw new Error()
        const invoice = await tx.platformInvoice.create({ data: quote })
        await audit('PLATFORM_INVOICE_ISSUED', { businessId, month, invoiceId: invoice.id, totalCents: invoice.totalCents })
        params.set('businessId', businessId)
        return
      }
      if (action !== 'receipt' && action !== 'correction') throw new Error()
      const amount = decimalUnits(field('amount'))
      if (!amount || !field('paid')) throw new Error()
      const amountCents = action === 'correction' ? -amount : amount
      const invoice = await recordReceipt(tx, field('invoiceId'), amountCents, field('reference'), Number(field('paid')))
      if (invoice.businessId !== businessId || invoice.month !== month) throw new Error()
      await audit('PLATFORM_RECEIPT_RECORDED', { businessId, invoiceId: invoice.id, amountCents })
    })
  } catch {
    result = 'error'
  }
  revalidatePath('/admin/finance')
  revalidatePath('/admin')
  params.set('result', result)
  redirect('/admin/finance?' + params)
}
