import { ServiceEditor } from '@/components/business/ServiceEditor'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { prisma } from '@/lib/prisma'
import { requireWorkspaceRole } from '@/modules/organizations/context'
import { saveCashDeposit, saveOfferingAction } from './actions'
export const dynamic = 'force-dynamic'
export default async function ServicesPage(){const context=await requireWorkspaceRole(['OWNER','MANAGER']);const services=await prisma.serviceOffering.findMany({where:{businessId:context.business.id},include:{Locations:{include:{location:true}}},orderBy:{name:'asc'}});return <div className="space-y-8"><header><p className="text-xs font-bold uppercase tracking-[.18em] text-clay-600">Catalog</p><h1 className="mt-2 font-display text-4xl text-cocoa-950">Services</h1><p className="mt-2 text-cocoa-600">Manage pricing, capacity, booking approval, payments, and location availability.</p></header><div className="grid gap-4 sm:grid-cols-2">{services.map(service=><article key={service.id} className="rounded-2xl border border-sand-200 bg-white p-5"><div className="flex justify-between gap-3"><h2 className="font-display text-2xl">{service.name}</h2><StatusBadge tone={service.active?'success':'neutral'}>{service.active?'Active':'Inactive'}</StatusBadge></div><p className="mt-2 text-sm text-cocoa-600">{service.durationMinutes} min · EC${(service.priceCents/100).toFixed(2)} · Capacity {service.capacity}</p><p className="mt-2 text-xs text-cocoa-500">{service.Locations.map(item=>item.location.name).join(', ')}</p>{service.allowCash && (context.membership.role === 'OWNER' || (service.Locations.length > 0 && service.Locations.every(item=>context.availableLocations.some(location=>location.id===item.locationId)))) && <details className="mt-4 border-t border-sand-200 pt-4 text-sm">
  <summary className="cursor-pointer font-semibold text-clay-700">Cash deposit · {service.suggestedCashDepositCents ? 'EC$'+(service.suggestedCashDepositCents/100).toFixed(2) : 'Off'}</summary>
  <form action={saveCashDeposit} className="mt-3 space-y-3">
    <p>Suggest an advance payment in person for new bookings. Enter zero to turn it off. Record payments in Finance.</p>
    <input type="hidden" name="id" value={service.id}/>
    <label className="block">Suggested deposit (EC$)<input className="mt-1 block w-full rounded-xl border border-sand-300 p-3" name="deposit" type="number" min="0" max={service.priceCents/100} step="0.01" required defaultValue={service.suggestedCashDepositCents/100}/></label>
    <button className="rounded-full bg-cocoa-900 px-5 py-2 text-white">Save deposit</button>
  </form></details>}</article>)}</div><ServiceEditor action={saveOfferingAction} locations={context.availableLocations.map(({id,name})=>({id,name}))}/></div>}
