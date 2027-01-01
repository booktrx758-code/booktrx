import { platformSettings } from '@/modules/admin/settings'
import Link from 'next/link'
import type { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { requireSuperAdmin } from '@/modules/admin/access'
import { bookingAccess } from '@/modules/organizations/trial'
import { manageBusiness } from './actions'
import { button, card, Contact, Description, eyebrow, field, grid, Input, Notice } from './controls'

const statuses = ['UNDER_REVIEW','SETUP','PUBLISHED','SUSPENDED','ARCHIVED','REJECTED','APPLICATION','APPROVED'] as const
const limit = 20

export default async function BusinessDirectory({searchParams}:{
  searchParams:Promise<{q?:string;status?:string;page?:string;notice?:string}>
}) {
  await requireSuperAdmin()
  const {days:trialDays}=await platformSettings()
  const params = await searchParams
  const q = String(params.q ?? '').trim().slice(0,120)
  const status = statuses.find(value => value === params.status)
  const page = Math.max(1, Math.min(100000, Math.floor(Number(params.page)) || 1))
  const where: Prisma.BusinessWhereInput = {status, ...(q ? {OR:[
    {name:{contains:q}},{slug:{contains:q}},{email:{contains:q}},
    {Memberships:{some:{active:true,role:'OWNER',user:{email:{contains:q}}}}},
  ]} : {})}
  const rows = await prisma.business.findMany({
    where, orderBy:[{name:'asc'},{id:'asc'}],skip:(page-1)*limit,take:limit+1,
    select:{id:true,name:true,slug:true,status:true,trialEndsAt:true,subscriptionEndsAt:true,
      Memberships:{where:{role:'OWNER',active:true},take:1,select:{user:{select:{email:true}}}},
      _count:{select:{Locations:true,ServiceOfferings:true,BookingOrders:true}}},
  })
  const href = (value:number) => '/admin/businesses?' + new URLSearchParams({q,status:status ?? '',page:String(value)})
  return <div className="space-y-6 text-cocoa-950">
    <header><p className={eyebrow}>Marketplace</p><h1 className="mt-2 font-display text-4xl">Businesses</h1>
      <p className="mt-2 text-cocoa-600">Manage storefronts, owners and trial access across Booktrx.</p></header>
    <Notice code={params.notice}/>
    <details className={card} open={params.notice === 'duplicate' || params.notice === 'invalid' || params.notice === 'owner'}>
      <summary className="cursor-pointer font-semibold">Create a business</summary>
      <p className="my-4 text-sm text-cocoa-600">Use an existing owner account. The new workspace starts a {trialDays}-day trial and stays private until the owner completes setup and publishes.</p>
      <form action={manageBusiness} className={grid}>
        <input type="hidden" name="action" value="create"/>
        <Input title="Owner account email" name="ownerEmail" type="email"/>
        <Input title="Industry" name="industry" maxLength={100} minLength={2}/>
        <Contact/>
        <Input title="Web address after booktrx.com/s/" name="slug" maxLength={120}/>
        <Description required/>
        <button className={button}>Create private workspace</button>
      </form>
    </details>
    <form className="flex flex-wrap items-end gap-3">
      <label className="min-w-0 flex-1 basis-56 text-sm font-semibold">Search<input className={field} name="q" type="search" placeholder="Name, web address or email" maxLength={120} defaultValue={q}/></label>
      <label className="min-w-0 text-sm font-semibold">Status<select name="status" className={field} defaultValue={status ?? ''}>
        <option value="">All statuses</option>{statuses.map(value=><option key={value} value={value}>{value.replaceAll('_',' ')}</option>)}
      </select></label>
      <button className={button}>Apply</button><Link href="/admin/businesses" className="py-3 text-sm underline">Reset</Link>
    </form>
    <div className="grid gap-4 xl:grid-cols-2">
      {!rows.length && <p className={card}>No businesses found.</p>}
      {rows.slice(0,limit).map(row=><Link key={row.id} href={'/admin/businesses/'+row.id} className={card+' break-words transition hover:border-clay-500'}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className={eyebrow}>{row.status.replaceAll('_',' ')}</span>
          <span className="rounded-full bg-sand-100 px-3 py-1 text-xs font-semibold capitalize">{bookingAccess(row) === 'legacy' ? 'No expiry' : bookingAccess(row)}</span>
        </div>
        <h2 className="mt-4 font-display text-2xl">{row.name} →</h2>
        <p className="mt-1 text-sm text-cocoa-600">{row.Memberships[0]?.user.email ?? 'No active owner'}</p>
        <p className="mt-4 border-t border-sand-200 pt-3 text-sm">Locations {row._count.Locations} · Services {row._count.ServiceOfferings} · Bookings {row._count.BookingOrders}</p>
      </Link>)}
    </div>
    <nav aria-label="Directory pages" className="flex items-center gap-5 text-sm font-semibold">
      {page>1 && <Link href={href(page-1)}>← Previous</Link>}Page {page}{rows.length>limit && <Link href={href(page+1)}>Next →</Link>}
    </nav>
  </div>
}
