import Link from 'next/link'
import { prisma } from '@/lib/prisma'
import { adminAccess } from '@/modules/admin/access'
import { bookableBusiness } from '@/modules/organizations/trial'

const money = (cents:number) => 'EC$' + (cents/100).toLocaleString('en-LC',{minimumFractionDigits:2})
export default async function Overview(){
  const {elevated}=await adminAccess()
  const now=new Date()
  const pending=await prisma.businessApplication.count({where:{status:{in:['SUBMITTED','UNDER_REVIEW']}}})
  if (!elevated) return <section className="rounded-3xl bg-white p-8"><h1 className="font-display text-4xl">Application review</h1><p className="my-5">{pending} awaiting review</p><Link href="/admin/applications" className="font-semibold text-clay-700 underline">Open applications →</Link></section>
  const [live,accounts,trials,subscriptions,orders,tickets,totals,expiring,requests,serviceValue,plans,pricing]=await Promise.all([
    prisma.business.count({where:bookableBusiness(now)}),
    prisma.user.count({where:{suspendedAt:null}}),
    prisma.business.count({where:{status:{in:['PUBLISHED','SETUP']},trialEndsAt:{gt:now},OR:[{subscriptionEndsAt:null},{subscriptionEndsAt:{lte:now}}]}}),
    prisma.business.count({where:{status:{in:['PUBLISHED','SETUP']},subscriptionEndsAt:{gt:now}}}),
    prisma.bookingOrder.count({where:{createdAt:{gte:new Date(now.getTime()-30*86400000)},status:{in:['CONFIRMED','COMPLETED','REQUESTED','PARTIALLY_CANCELLED']}}}),
    prisma.supportTicket.count({where:{spaId:null,status:{in:['OPEN','IN_PROGRESS']}}}),
    prisma.platformInvoice.aggregate({_sum:{totalCents:true,paidCents:true,commissionCents:true}}),
    prisma.business.findMany({where:{status:{in:['PUBLISHED','SETUP']},trialEndsAt:{gt:now,lte:new Date(now.getTime()+7*86400000)},OR:[{subscriptionEndsAt:null},{subscriptionEndsAt:{lte:now}}]},select:{name:true,id:true,trialEndsAt:true},orderBy:{trialEndsAt:'asc'},take:8}),
    prisma.business.count({where:{upgradeRequestedAt:{not:null}}}),
    prisma.bookingSegment.aggregate({where:{status:'COMPLETED',startsAt:{gte:new Date(now.getTime()-30*86400000),lte:now},order:{currency:'XCD',status:{not:'CANCELLED'}}},_sum:{priceCents:true}}),
    prisma.business.findMany({where:{status:{in:['PUBLISHED','SETUP']},subscriptionEndsAt:{gt:now}},select:{id:true}}),
    prisma.platformRate.findMany({select:{scope:true,monthlyCents:true}}),
  ])
  const billed=totals._sum.totalCents??0, paid=totals._sum.paidCents??0
  const prices=new Map(pricing.map(row=>[row.scope,row.monthlyCents]))
  const recurring=plans.reduce((sum,plan)=>sum+(prices.get('business:'+plan.id)??prices.get('platform')??0),0)
  const metrics=[['Live storefronts',live,'businesses'],['Active accounts',accounts,'users'],['Free trials',trials,'businesses'],['Paid plans',subscriptions,'finance']]
  return <div className="space-y-7">
    <header className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-[.2em] text-clay-700">Platform overview</p><h1 className="mt-2 font-display text-4xl sm:text-5xl">Control centre</h1></div><Link href="/" className="text-sm font-semibold text-clay-700">View marketplace ↗</Link></header>
    <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">{metrics.map(([name,count,path])=><div key={name} className="rounded-2xl border border-sand-200 bg-white p-4 sm:p-6"><dt className="text-sm font-medium text-cocoa-600"><Link href={'/admin/'+path}>{name} ↗</Link></dt><dd className="mt-3 font-display text-4xl">{count}</dd></div>)}</dl>
    <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
      <section className="rounded-3xl bg-cocoa-900 p-6 text-white sm:p-8"><p className="text-sm text-sand-200">Platform payments received · All time</p><h2 className="mt-2 break-words font-display text-4xl">{money(paid)}</h2>
        <dl className="my-7 grid gap-4 border-y border-white/15 py-6 sm:grid-cols-2">{[['Outstanding',billed-paid],['Monthly fees at current rates',recurring],['Completed services · 30 days',serviceValue._sum.priceCents??0],['Commission invoiced',totals._sum.commissionCents??0]].map(([name,value])=><div key={name}><dt className="text-sm text-sand-200">{name}</dt><dd className="mt-1 text-xl font-semibold">{money(Number(value))}</dd></div>)}</dl>
        <Link href="/admin/finance" className="text-sm font-semibold">Manage invoices →</Link>
      </section>
      <section className="rounded-3xl border border-sand-200 bg-white p-6"><h2 className="font-display text-2xl">Needs attention</h2>
        {[['Applications',pending,'applications'],['Plan requests',requests,'applications'],['Support tickets',tickets,'support']].map(([name,count,path])=><Link key={name} href={'/admin/'+path} className="mt-3 flex items-center justify-between border-t border-sand-200 pt-3 text-sm font-semibold">{name}<span className="rounded-full bg-sand-100 px-3 py-1">{count}</span></Link>)}
      </section>
    </div>
    <section className="rounded-3xl border border-sand-200 bg-white p-6"><h2 className="font-display text-2xl">Trials ending this week</h2>
      {!expiring.length && <p className="mt-3 text-sm text-cocoa-600">No trials expire in the next seven days.</p>}
      {expiring.map(item=><Link className="mt-3 flex flex-wrap justify-between gap-2 border-t border-sand-200 pt-3" href={'/admin/businesses?q='+encodeURIComponent(item.name)} key={item.id}>{item.name}<span>{item.trialEndsAt?.toLocaleDateString('en-LC',{timeZone:'America/St_Lucia'})}</span></Link>)}
    </section>
    <p className="text-sm text-cocoa-600">{orders} bookings created in the last 30 days, excluding fully cancelled, unpaid pending and expired orders.</p>
  </div>
}
