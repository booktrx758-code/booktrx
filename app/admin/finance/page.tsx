import type { PlatformRate } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { requireSuperAdmin } from '@/modules/admin/access'
import { billingPeriod, currency, previousMonth, ratesFor } from '@/modules/admin/billing'
import { previewInvoice } from '@/modules/admin/billing-store'
import { billingAction } from './actions'

export const dynamic = 'force-dynamic'

const card = 'min-w-0 rounded-3xl border border-sand-200 bg-white p-5 sm:p-6'
const field = 'mt-1 block w-full min-w-0 rounded-xl border border-sand-300 bg-white px-3 py-2.5 text-base text-cocoa-950'
const button = 'rounded-full bg-cocoa-900 px-5 py-3 text-sm font-semibold text-white hover:bg-clay-700'

function Context({ businessId, month }: { businessId: string; month: string }) {
  return <><input type="hidden" name="businessId" value={businessId}/><input type="hidden" name="month" value={month}/></>
}

function Pricing({ month, businessId, rate, global }: { month: string; businessId: string; rate?: PlatformRate; global?: boolean }) {
  return <details className={card}>
    <summary className="cursor-pointer font-semibold">{global ? 'Platform defaults' : 'Business overrides'}</summary>
    <form action={billingAction} className="mt-4 space-y-4 text-sm">
      <Context month={month} businessId={businessId}/>
      <input type="hidden" name="action" value={global ? 'defaults' : 'override'}/>
      <p>{global ? 'These apply to all businesses unless overridden. Issued invoices stay unchanged.' : 'Leave either field blank to inherit the platform rate. Enter zero to waive that fee.'}</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <label>Monthly fee (EC$)<input className={field} name="monthly" required={global} type="number" min="0" max="21474836.47" step="0.01" defaultValue={rate?.monthlyCents != null ? rate.monthlyCents/100 : global ? 0 : ''}/></label>
        <label>Commission (%)<input className={field} name="commission" required={global} type="number" min="0" max="100" step="0.01" defaultValue={rate?.commissionBps != null ? rate.commissionBps/100 : global ? 0 : ''}/></label>
      </div>
      <button className={button}>Save {global ? 'defaults' : 'overrides'}</button>
    </form>
  </details>
}

export default async function PlatformFinance({ searchParams }: {searchParams: Promise<{month?: string; businessId?: string; result?: string}>}) {
  await requireSuperAdmin()
  const query = await searchParams
  let month = query.month || previousMonth()
  try { billingPeriod(month) } catch { month = previousMonth() }
  const businesses = await prisma.business.findMany({ orderBy:{name:'asc'}, select:{id:true,name:true,status:true,slug:true} })
  const selected = businesses.find(b => b.id === query.businessId)
  const businessId = selected?.id ?? ''
  const rates = await prisma.platformRate.findMany({where:{scope:{in:['platform','business:'+businessId]}}})
  const defaults = rates.find(r => r.scope === 'platform')
  const override = rates.find(r => r.scope !== 'platform')
  const applied = ratesFor(defaults, override)
  const invoices = await prisma.platformInvoice.findMany({
    where: { month, businessId: businessId || undefined }, orderBy: {issuedAt:'desc'},
    include: { payments: { orderBy: {createdAt:'desc'} } },
  })
  const quote = selected && !invoices.length ? await previewInvoice(prisma,businessId,month) : null
  const billed = invoices.reduce((sum, item) => sum + item.totalCents, 0)
  const paid = invoices.reduce((sum, item) => sum + item.paidCents, 0)
  const date = (d:Date) => d.toLocaleDateString('en-LC',{dateStyle:'medium',timeZone:'America/St_Lucia'})
  return <div className="space-y-6 text-cocoa-950">
    <header><p className="text-xs font-bold uppercase tracking-widest text-clay-700">Platform finance</p>
      <h1 className="my-2 font-display text-4xl">Billing &amp; invoices</h1>
      <p className="text-sm text-cocoa-600">Review fees for closed months in Saint Lucia. Payments are recorded manually. Manage access dates separately in Applications.</p>
    </header>
    {query.result && <p role="status" className="rounded-2xl bg-sand-100 p-4">{query.result === 'saved' ? 'Billing records updated.' : 'Unable to save. Check the balance, receipt reference and latest rates before retrying.'}</p>}
    <form className="grid items-end gap-3 text-sm font-semibold sm:grid-cols-[1fr_auto_auto]">
      <label className="min-w-0">Business<select name="businessId" defaultValue={businessId} className={field}>
        <option value="">All businesses</option>{businesses.map(b=><option key={b.id} value={b.id}>{b.name} · {b.slug}</option>)}
      </select></label>
      <label className="min-w-0">Service month<input name="month" className={field} type="month" required min="2000-01" max={previousMonth()} defaultValue={month}/></label>
      <button className={button}>Apply</button>
    </form>
    <dl className="grid gap-3 sm:grid-cols-3">
      {[['Invoiced',billed],['Received',paid],['Outstanding',billed-paid]].map(([label,amount])=><div className={card} key={label}>
        <dt className="text-sm text-cocoa-600">{label}</dt><dd className="mt-2 break-words font-display text-2xl">{currency(Number(amount))}</dd>
      </div>)}
    </dl>
    <section className="space-y-3">
      <h2 className="font-display text-2xl">{selected ? selected.name : 'Platform rates'}</h2>
      <p className="text-sm">{currency(applied.monthlyCents)} monthly · {applied.commissionBps/100}% commission</p>
      <div className="grid items-start gap-3 xl:grid-cols-2">
        <Pricing month={month} businessId={businessId} global rate={defaults}/>
        {selected && <Pricing key={businessId} month={month} businessId={businessId} rate={override}/>}
      </div>
    </section>
    {selected && !invoices.length && <section className="space-y-3 rounded-3xl bg-cocoa-900 p-6 text-white">
      <h2 className="font-display text-2xl">Invoice preview · {month}</h2>
      {quote ? <>
        <p className="text-sm">Subscription {currency(quote.monthlyCents)} · Commission {currency(quote.commissionCents)} on {currency(quote.eligibleCents)} of completed services</p>
        <p className="font-display text-3xl">{currency(quote.totalCents)}</p>
        <p className="text-sm">Uses today’s rates for completed XCD services from every booking channel except legacy imports. Trial dates are excluded and the first partial month has no subscription fee. Check any suspension or plan changes before issuing.</p>
        {quote.totalCents > 0 && <form action={billingAction} className="space-y-4 text-sm">
          <Context month={month} businessId={businessId}/>
          <input type="hidden" name="action" value="issue"/><input type="hidden" name="preview" value={JSON.stringify(quote)}/>
          <label className="block"><input type="checkbox" name="confirm" required/> I verified these fees. This creates a permanent invoice without charging or emailing the business.</label>
          <button className="rounded-full bg-white px-5 py-3 font-semibold text-cocoa-900">Issue invoice</button>
        </form>}
      </> : <p className="text-sm">This period is outside the business’s billable history.</p>}
    </section>}
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="font-display text-2xl">Invoices · {month}</h2>
      <a className="font-semibold text-clay-700 underline" href={'/admin/finance/export?'+new URLSearchParams({month,businessId})}>Download CSV</a>
    </div>
    {!invoices.length && <p className={card}>No invoices for this selection. Choose a business to review its rates and preview a monthly invoice.</p>}
    {invoices.map(item => {
      const due = item.totalCents-item.paidCents
      return <article key={item.id} className={card+' space-y-3 break-words text-sm'}>
        <div className="flex flex-wrap justify-between gap-3"><h3 className="font-display text-2xl">{item.businessName}</h3>
          <span className="rounded-full bg-sand-100 px-4 py-2 font-semibold">{due ? currency(due)+' due' : 'Paid'}</span>
        </div>
        <p>Booktrx · {item.id} · Issued {date(item.issuedAt)}</p>
        <p>Monthly {currency(item.monthlyCents)} · Commission {item.commissionBps/100}% of {currency(item.eligibleCents)} · Total {currency(item.totalCents)}</p>
        {item.payments.map(payment=><p key={payment.id} className="rounded-xl bg-cream-100 p-3">{date(payment.createdAt)} · {payment.reference} · {currency(payment.amountCents)}</p>)}
        <details><summary className="cursor-pointer font-semibold text-clay-700">Record payment or correction</summary>
          <form action={billingAction} className="mt-3 grid gap-3">
            <Context month={month} businessId={item.businessId}/>
            <input type="hidden" name="invoiceId" value={item.id}/><input type="hidden" name="paid" value={item.paidCents}/>
            <label>Entry<select name="action" className={field}>{due>0 && <option value="receipt">Payment received</option>}{item.paidCents>0 && <option value="correction">Reduce recorded payments</option>}</select></label>
            <label>Amount (EC$)<input className={field} type="number" name="amount" min="0.01" step="0.01" required/></label>
            <label>Unique receipt reference or correction reason<input className={field} name="reference" maxLength={100} required/></label>
            <label><input required type="checkbox" name="confirm"/> I verified this entry against the payment record.</label>
            <button className={button}>Record entry</button>
          </form>
        </details>
      </article>
    })}
  </div>
}
