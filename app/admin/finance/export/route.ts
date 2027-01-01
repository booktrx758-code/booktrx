import { prisma } from '@/lib/prisma'
import { requireSuperAdmin } from '@/modules/admin/access'
import { billingPeriod, invoiceCsv } from '@/modules/admin/billing'

export async function GET(request: Request) {
  await requireSuperAdmin()
  const params = new URL(request.url).searchParams
  const month = params.get('month') ?? ''
  try { billingPeriod(month) } catch { return new Response('Invalid period', { status: 400 }) }
  const businessId = params.get('businessId') || undefined
  const invoices = await prisma.platformInvoice.findMany({ where: { month, businessId }, orderBy: { issuedAt: 'desc' } })
  return new Response(invoiceCsv(invoices), { headers: {
    'Content-Type': 'text/csv; charset=utf-8', 'Cache-Control': 'private, no-store',
    'Content-Disposition': 'attachment; filename="booktrx-invoices-' + month + '.csv"',
  } })
}
