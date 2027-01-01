import Link from 'next/link'
import { notFound } from 'next/navigation'
import { prisma } from '@/lib/prisma'
import { requireSuperAdmin } from '@/modules/admin/access'
import { localExpiry } from '@/modules/organizations/trial'
import { manageBusiness } from '../actions'
import { button, card, Contact, Description, eyebrow, grid, Input, Notice } from '../controls'

export default async function BusinessDetail({params,searchParams}:{params:Promise<{id:string}>;searchParams:Promise<{notice?:string}>}) {
  await requireSuperAdmin()
  const {id} = await params
  const record = await prisma.business.findUnique({
    where:{id},include:{
      Locations:{orderBy:{name:'asc'}},ServiceOfferings:{orderBy:{name:'asc'}},
      Memberships:{where:{active:true,role:'OWNER'},select:{id:true,user:{select:{name:true,email:true}}}},
      Applications:{orderBy:{createdAt:'desc'},take:1,select:{id:true}},
    },
  })
  if (!record) notFound()
  const editable = ['SETUP','PUBLISHED','SUSPENDED'].includes(record.status)
  const end = record.subscriptionEndsAt ?? record.trialEndsAt
  const actions = [
    ...(['SETUP','PUBLISHED'].includes(record.status) ? ['suspend'] : []),
    ...(editable ? ['archive'] : []),
    ...(['SUSPENDED','ARCHIVED'].includes(record.status) ? ['restore'] : []),
  ]
  const hidden = (action:string,child?:{id:string;updatedAt:Date}) => <>
    <input type="hidden" name="businessId" value={id}/>
    <input type="hidden" name="version" value={record.updatedAt.toISOString()}/>
    <input type="hidden" name="action" value={action}/>
    {child && <><input type="hidden" name="recordId" value={child.id}/><input type="hidden" name="recordVersion" value={child.updatedAt.toISOString()}/></>}
  </>
  const confirm = <Input title={'Type “'+record.slug+'” to confirm'} name="confirm"/>
  return <div className="space-y-6 break-words text-cocoa-950">
    <Link href="/admin/businesses" className="text-sm font-semibold text-clay-700">← Businesses</Link>
    <header className="rounded-3xl bg-cocoa-900 p-6 text-white sm:p-8">
      <p className="text-xs font-semibold uppercase tracking-widest text-sand-200">{record.status.replaceAll('_',' ')}</p>
      <h1 className="mt-2 font-display text-4xl">{record.name}</h1>
      <p className="mt-2 text-sm text-sand-200">booktrx.com/s/{record.slug}</p>
      <div className="mt-5 flex flex-wrap gap-4 text-sm font-semibold">
        {record.status==='PUBLISHED' && (!end || end > new Date()) && <Link className="underline" href={'/s/'+record.slug}>View storefront ↗</Link>}
        {record.Applications[0] && <Link className="underline" href={'/admin/applications/'+record.Applications[0].id}>View application →</Link>}
      </div>
    {editable && <form action={manageBusiness} className="mt-4">{hidden('feature')}
        <input type="hidden" name="featured" value={record.featured?'no':'yes'}/>
        <button className="rounded-full bg-white px-4 py-2 text-sm font-semibold text-cocoa-900">{record.featured?'Remove homepage priority':'Feature on homepage'}</button>
        <p className="mt-2 text-xs">Priority applies to published, bookable businesses only.</p></form>}</header>
    <Notice code={(await searchParams).notice}/>
    {editable && <section className={card}>
      <h2 className="mb-4 font-display text-2xl">Public profile</h2>
      <form className={grid} action={manageBusiness}>{hidden('profile')}<Contact record={record}/><Description value={record.description}/>
        <button className={button}>Save profile</button>
      </form>
    </section>}
    <div className={grid}>
      <section className={card}>
        <h2 className="font-display text-2xl">Plan access</h2>
        <p className="my-3 text-sm text-cocoa-600">{end ? (record.subscriptionEndsAt ? 'Subscription' : 'Trial') + (end <= new Date() ? ' ended ' : ' ends ') + localExpiry(end) + ' · Saint Lucia' : 'No expiration date'}</p>
        {editable && record.trialEndsAt && !record.subscriptionEndsAt && <>
          <form action={manageBusiness} className="space-y-3">{hidden('extend')}
            <Input title="Additional days" type="number" min={1} max={365} name="days" value={7}/>
            <button className={button}>Extend trial</button>
          </form>
          {record.trialEndsAt > new Date() && <details className="mt-4">
            <summary className="cursor-pointer text-sm font-semibold text-red-800">End trial now</summary>
            <form action={manageBusiness} className="mt-3 space-y-3">{hidden('end')}
              <p className="text-sm">New bookings will stop immediately.</p>{confirm}
              <button className={button}>End trial</button>
            </form>
          </details>}
        </>}
      </section>
      <section className={card}>
        <h2 className="font-display text-2xl">Ownership</h2>
        {!record.Memberships.length && <p>No active owner</p>}
        {record.Memberships.map(owner=><div key={owner.id} className="mt-4">
          <p className="font-semibold">{owner.user.name}</p><p className="text-sm">{owner.user.email}</p>
          {editable && <details className="mt-4"><summary className="cursor-pointer text-sm font-semibold text-clay-700">Transfer ownership</summary>
            <form action={manageBusiness} className="mt-4 space-y-3">
              {hidden('transfer')}<input type="hidden" name="memberId" value={owner.id}/>
              <p className="text-sm">The new account gets full business access. This owner loses access and all outstanding team invitations are revoked.</p>
              <Input title="New owner account email" name="ownerEmail" type="email"/>{confirm}
              <button className={button}>Transfer ownership</button>
            </form>
          </details>}
        </div>)}
      </section>
    </div>
    {editable && <>
      <section className={card}><h2 className="mb-4 font-display text-2xl">Locations · {record.Locations.length}</h2>
        {record.Locations.map(location=><details key={location.id} className="border-t border-sand-200 py-4">
          <summary className="cursor-pointer font-semibold">{location.name} · {location.isActive ? 'Active' : 'Inactive'}</summary>
          <form action={manageBusiness} className={grid+' mt-4'}>{hidden('location',location)}<Contact record={location} location/>
            <p className="text-sm text-cocoa-600 sm:col-span-2">Changing the address clears its map pin. The business can add the new coordinates in Locations.</p>
            <button className={button}>Save location</button>
          </form>
        </details>)}
      </section>
      <section className={card}><h2 className="mb-4 font-display text-2xl">Services · {record.ServiceOfferings.length}</h2>
        {record.ServiceOfferings.map(service=><details key={service.id} className="border-t border-sand-200 py-4">
          <summary className="cursor-pointer font-semibold">{service.name} · EC${(service.priceCents/100).toFixed(2)} · {service.active ? 'Active' : 'Inactive'}</summary>
          <form action={manageBusiness} className={grid+' mt-4'}>{hidden('service',service)}
            <Input title="Service name" name="name" value={service.name} maxLength={120}/>
            <Input title="Category" name="category" value={service.category} maxLength={100}/>
            <Input title="Duration (minutes)" name="durationMinutes" type="number" value={service.durationMinutes} min={1} max={1440}/>
            <Input title="Price (EC$)" name="price" type="number" min={0} step={0.01} value={(service.priceCents/100).toFixed(2)}/>
            <Description value={service.description}/>
            <button className={button}>Save service</button>
          </form>
        </details>)}
      </section>
    </>}
    {actions.length>0 && <section className={card}>
      <h2 className="font-display text-2xl">Storefront access</h2>
      <p className="my-3 text-sm text-cocoa-600">Suspension pauses new bookings. Archiving requires all upcoming appointments and holds to be resolved. Both preserve history and workspace access. Restoring returns the storefront to private setup.</p>
      {actions.map(action=><details key={action} className="border-t border-sand-200 py-4">
        <summary className="cursor-pointer font-semibold capitalize">{action} storefront</summary>
        <form className="mt-3 max-w-md space-y-3" action={manageBusiness}>{hidden(action)}{confirm}
          <button className={button+' capitalize'}>{action} storefront</button>
        </form>
      </details>)}
    </section>}
  </div>
}
