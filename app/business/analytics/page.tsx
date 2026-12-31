import { prisma } from '@/lib/prisma'
import { requireWorkspaceRole } from '@/modules/organizations/context'
import { summarizeVisits } from '@/modules/dashboard/insights'

function Ranking({ title, rows }: { title: string; rows: [string, number][] }) {
  return <section className="min-w-0 rounded-3xl border border-sand-200 bg-white p-5">
    <h2 className="font-display text-2xl">{title}</h2>
    <p className="mt-1 text-sm text-cocoa-600">Completed services</p>
    {rows.length === 0 && <p className="mt-6 rounded-xl bg-cream-100 p-4 text-sm">No completed services in this period.</p>}
    {rows.map(([name, count]) => <div key={name} className="mt-5">
      <div className="flex justify-between gap-3 text-sm font-semibold"><span className="break-words">{name}</span><span>{count}</span></div>
      <div className="mt-2 h-2 rounded-full bg-sand-100"><div className="h-full rounded-full bg-clay-500" style={{width: count / rows[0][1] * 100 + '%'}} /></div>
    </div>)}
  </section>
}

export default async function Analytics({ searchParams }: { searchParams: Promise<{ days?: string; location?: string }> }) {
  const { business, membership, availableLocations } = await requireWorkspaceRole(['OWNER', 'MANAGER'])
  const query = await searchParams
  const days = [7,30,90].includes(Number(query.days)) ? Number(query.days) : 30
  const selected = availableLocations.find(location => location.id === query.location)
  const now = new Date()
  const start = new Date(Math.floor((now.getTime() - 14400000) / 86400000 - days + 1) * 86400000 + 14400000)
  const rows = await prisma.bookingSegment.findMany({
    where: { order: { businessId: business.id }, locationId: { in: selected ? [selected.id] : availableLocations.map(l => l.id) }, startsAt: { gte: start, lte: now } },
    select: { orderId: true, status: true, priceCents: true, offering: { select: { name: true } },
      membership: { select: { user: { select: { name: true } } } }, order: { select: { customerId: true, status: true } } },
  })
  const stats = summarizeVisits(rows)
  const metrics = [
    ['Completed services', stats.completed], ['Cancellations', stats.cancelled], ['No-shows', stats.missed],
    ['Repeat customers', stats.customers ? stats.repeat + ' of ' + stats.customers : '—'],
  ]
  return <main className="space-y-6 text-cocoa-950">
    <header><p className="text-xs font-bold uppercase tracking-widest text-clay-600">Performance</p>
      <h1 className="mt-2 font-display text-4xl">Business insights</h1>
      <p className="mt-2 text-cocoa-600">Appointments through today · Saint Lucia time</p></header>
    <form className="flex flex-wrap items-end gap-3 text-sm font-semibold">
      <label>Period<select className="mt-1 block rounded-xl border border-sand-300 bg-white p-3" name="days" defaultValue={days}>
        {[7,30,90].map(n => <option key={n} value={n}>Last {n} days</option>)}</select></label>
      <label className="min-w-0">Location<select className="mt-1 block max-w-full rounded-xl border border-sand-300 bg-white p-3" name="location" defaultValue={selected?.id ?? ''}>
        <option value="">All assigned locations</option>{availableLocations.map(l => <option value={l.id} key={l.id}>{l.name}</option>)}</select></label>
      <button className="rounded-full bg-cocoa-900 px-6 py-3 text-white">Apply</button>
    </form>
    {membership.role === 'OWNER' && <section className="rounded-3xl bg-cocoa-900 p-6 text-white">
      <p className="text-sm">Completed service value</p><p className="my-2 break-words font-display text-4xl">EC${(stats.value / 100).toFixed(2)}</p>
      <a className="text-sm underline" href="/business/finance">View collections in Finance</a></section>}
    <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{metrics.map(([title,value]) => <div key={title} className="rounded-2xl border border-sand-200 bg-white p-5">
      <dt className="text-sm text-cocoa-600">{title}</dt><dd className="mt-2 font-display text-3xl">{value}</dd></div>)}</dl>
    <div className="grid gap-4 lg:grid-cols-2"><Ranking title="Popular services" rows={stats.services}/><Ranking title="Team activity" rows={stats.staff}/></div>
    <p className="text-sm text-cocoa-600">Each service counts separately. Repeat customers are signed-in customers with at least two distinct completed bookings in this period.</p>
  </main>
}
