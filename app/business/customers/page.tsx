import Link from 'next/link'

import { prisma } from '@/lib/prisma'
import { requireWorkspaceRole } from '@/modules/organizations/context'

export const dynamic = 'force-dynamic'

export default async function CustomersPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const query = (await searchParams).q?.trim().slice(0,100) ?? ''
  const context = await requireWorkspaceRole(['OWNER', 'MANAGER'])
  const locationIds = context.availableLocations.map((item) => item.id)
  const orders = await prisma.bookingOrder.findMany({
    where: { businessId: context.business.id, Segments: { some: {}, every: { locationId: { in: locationIds } } } },
    select: { id:true, customerId:true, customerName:true, customerEmail:true, customerPhone:true, customer: { select: { id: true, name: true, email: true } }, Segments: { select: { startsAt:true, status:true, offering:{select:{name:true}} }, where: { locationId: { in: locationIds } }, orderBy: { startsAt: 'asc' } } },
    orderBy: { createdAt: 'desc' },
  })
  const now = new Date()
  const customers = new Map<string, { name: string; email: string | null; phone: string | null; orders: typeof orders; latest: Date | null; upcoming: Date | null }>()
  for (const order of orders) {
    const email = order.customer?.email ?? order.customerEmail
    const name = order.customer?.name ?? order.customerName ?? 'Walk-in customer'
    if (![name,email,order.customerPhone].some(value => value?.toLowerCase().includes(query.toLowerCase()))) continue
    const key = order.customerId ?? 'guest:' + order.id
    const latest = order.Segments.filter(item => item.status === 'COMPLETED').at(-1)?.startsAt ?? null
    const next = order.Segments.find(item => ['CONFIRMED','REQUESTED'].includes(item.status) && item.startsAt >= now)?.startsAt ?? null
    const existing = customers.get(key)
    if (existing) {
      existing.orders.push(order)
      if (latest && (!existing.latest || latest > existing.latest)) existing.latest = latest
      if (next && (!existing.upcoming || next < existing.upcoming)) existing.upcoming = next
    } else customers.set(key, { name: order.customer?.name ?? order.customerName ?? 'Walk-in customer', email, phone: order.customerPhone, orders: [order], latest, upcoming: next })
  }
  const date = new Intl.DateTimeFormat('en-LC', { dateStyle: 'medium', timeZone: 'America/St_Lucia' })
  return <div className="space-y-7"><header><p className="text-xs font-bold uppercase tracking-[.18em] text-clay-600">Relationships</p><h1 className="mt-2 font-display text-4xl text-cocoa-950">Customers</h1><p className="mt-2 text-cocoa-600">Location-scoped contact details and booking history. Private intake responses stay on individual bookings.</p></header><form className="flex gap-2"><input name="q" type="search" aria-label="Search customers" placeholder="Name, phone or email" defaultValue={query} className="min-w-0 flex-1 rounded-full border border-sand-300 px-5 py-3"/><button className="rounded-full bg-cocoa-900 px-5 text-white">Search</button></form>{customers.size ? <div className="grid gap-4 lg:grid-cols-2">{Array.from(customers.entries()).map(([key, customer]) => <article key={key} className="min-w-0 break-words rounded-2xl border border-sand-200 bg-white p-5"><h2 className="font-display text-2xl text-cocoa-950">{customer.name}</h2><p className="mt-1 text-sm text-cocoa-600">{customer.email ?? 'No email'}{customer.phone ? ` · ${customer.phone}` : ''}</p><dl className="mt-4 grid grid-cols-3 gap-3 text-sm"><div><dt className="text-cocoa-500">Bookings</dt><dd className="font-semibold text-cocoa-950">{customer.orders.length}</dd></div><div><dt className="text-cocoa-500">Last visit</dt><dd className="font-semibold text-cocoa-950">{customer.latest ? date.format(customer.latest) : 'None'}</dd></div><div><dt className="text-cocoa-500">Upcoming</dt><dd className="font-semibold text-cocoa-950">{customer.upcoming ? date.format(customer.upcoming) : 'None'}</dd></div></dl><details className="mt-5 border-t border-sand-200 pt-4"><summary className="cursor-pointer text-sm font-semibold text-clay-700">Visit history &amp; notes</summary>{customer.orders.map(order => <Link key={order.id} href={'/business/bookings/'+order.id} className="mt-3 block rounded-xl bg-cream-100 p-3 text-sm hover:bg-sand-100">{order.Segments.map((item,i)=><p key={i} className="break-words">{date.format(item.startsAt)} · {item.offering.name} · {item.status.replaceAll('_',' ')}</p>)}</Link>)}</details></article>)}</div> : <div className="rounded-3xl border border-dashed border-sand-300 bg-white/60 p-10 text-center text-cocoa-600">{query ? 'No matching customers.' : 'Customers appear here after their first booking.'}</div>}</div>
}
