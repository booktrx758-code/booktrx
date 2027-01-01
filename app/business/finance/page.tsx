import { prisma } from '@/lib/prisma'
import { currency } from '@/modules/admin/billing'
import { FinanceFilters } from '@/components/business/FinanceFilters'
import { FinanceLedger } from '@/components/business/FinanceLedger'
import { FinanceSummary } from '@/components/business/FinanceSummary'
import { PaymentConnectionStatus } from '@/components/business/PaymentConnectionStatus'
import { loadFinanceLedger } from '@/modules/finance/ledger'
import { requireWorkspaceRole } from '@/modules/organizations/context'
import { recordCashCollectionAction } from './actions'

export const dynamic = 'force-dynamic'

type FinanceSearchParams = { fromDate?: string; toDate?: string; locationId?: string; status?: string; paymentState?: string; page?: string }

export default async function FinancePage({ searchParams }: { searchParams: Promise<FinanceSearchParams> }) {
  const query = await searchParams
  const context = await requireWorkspaceRole(['OWNER', 'ACCOUNTS'])
  const model = await loadFinanceLedger({
    actorId: context.actor.id,
    rawFilters: {
      fromDate: query.fromDate ?? null,
      toDate: query.toDate ?? null,
      locationId: query.locationId ?? null,
      status: query.status ?? null,
      paymentState: query.paymentState ?? null,
      page: query.page ?? null,
    },
  })

  const invoices=context.membership.role==='OWNER' ? await prisma.platformInvoice.findMany({
    where:{businessId:context.business.id}, orderBy:{month:'desc'},
  }) : []
  return <div className="space-y-8">
    <header>
      <p className="text-xs font-bold uppercase tracking-[.18em] text-clay-600">Accounts</p>
      <h1 className="mt-2 font-display text-4xl text-cocoa-950">Finance</h1>
      <p className="mt-2 max-w-3xl text-cocoa-600">Canonical booking revenue, cash reconciliation, and pending online-payment requests for your authorized locations. No live payment provider is connected yet — full and deposit online amounts are pending records, not captured funds.</p>
    </header>
    {invoices.length>0 && <details className="rounded-3xl border border-sand-200 bg-white p-5">
      <summary className="cursor-pointer font-semibold text-cocoa-900">Booktrx invoices · {currency(invoices.reduce((sum,item)=>sum+item.totalCents-item.paidCents,0))} outstanding</summary>
      {invoices.map(item=><article key={item.id} className="mt-4 space-y-1 break-words border-t border-sand-200 pt-4 text-sm">
        <h2 className="text-base font-semibold">{item.businessName} · {item.month}</h2>
        <p>Invoice {item.id} · Issued {item.issuedAt.toLocaleDateString('en-LC',{timeZone:'America/St_Lucia'})}</p>
        <p>Subscription {currency(item.monthlyCents)} · Commission {item.commissionBps/100}% of {currency(item.eligibleCents)} = {currency(item.commissionCents)}</p>
        <p>Total {currency(item.totalCents)} · Paid {currency(item.paidCents)} · Balance {currency(item.totalCents-item.paidCents)}</p>
      </article>)}
    </details>}
    <FinanceSummary summary={model.summary} />
    <PaymentConnectionStatus />
    <FinanceFilters model={model} />
    <FinanceLedger model={model} role={context.membership.role} collectAction={recordCashCollectionAction} />
  </div>
}
