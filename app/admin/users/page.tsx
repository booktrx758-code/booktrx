import Link from 'next/link'
import type { Prisma } from '@prisma/client'
import { Button } from '@/components/ui/Button'
import { prisma } from '@/lib/prisma'
import { requireSuperAdmin } from '@/modules/admin/access'
import { AccountForm } from './AccountForm'

const field = 'mt-1 block w-full min-w-0 rounded-xl border border-sand-300 bg-white p-3 text-base font-normal text-cocoa-950'
const label = 'block min-w-0 text-sm font-semibold text-cocoa-800'
const panel = 'min-w-0 rounded-2xl border border-sand-200 bg-white p-5'
const summary = 'cursor-pointer text-sm font-bold text-clay-700'
const roles = ['STAFF','MANAGER','ACCOUNTS'] as const
const statusLabels = { all:'All accounts', active:'Active', suspended:'Suspended', requests:'Deletion requests', admin:'Administrators' }
const limit = 20

function ProfileFields({user}:{user?:{name:string | null;email:string}}) {
  return <div className="grid gap-3 sm:grid-cols-2">
    <label className={label}>Full name<input name="name" required maxLength={120} className={field} defaultValue={user?.name ?? ''}/></label>
    <label className={label}>Email address<input name="email" type="email" required maxLength={191} className={field} defaultValue={user?.email}/></label>
    {!user && <label className={label}>Password<input name="password" required minLength={12} maxLength={72} autoComplete="new-password" type="password" className={field}/><span className="text-xs font-normal">Use 12–72 characters and no more than 72 bytes.</span></label>}
  </div>
}

export default async function UsersPage({searchParams}:{searchParams:Promise<{q?:string;status?:string;page?:string}>}) {
  const actor = await requireSuperAdmin()
  const params = await searchParams
  const q = typeof params.q === 'string' ? params.q.trim().slice(0,191) : ''
  const status = params.status && Object.hasOwn(statusLabels,params.status) ? params.status : 'all'
  const where: Prisma.UserWhereInput = {
    ...(q ? { OR:[{email:{contains:q}},{name:{contains:q}},{BusinessMemberships:{some:{business:{name:{contains:q}}}}}] } : {}),
    ...(status === 'active' ? {suspendedAt:null} : status === 'suspended' ? {suspendedAt:{not:null}} :
      status === 'requests' ? {deletionRequestedAt:{not:null}} : status === 'admin' ? {role:'ADMIN' as const} : {}),
  }
  const count = await prisma.user.count({where})
  const pages = Math.max(1,Math.ceil(count/limit))
  const page = Math.min(pages, Math.max(1,Math.trunc(Number(params.page)) || 1))
  const users = await prisma.user.findMany({
    where, skip:(page-1)*limit, take:limit, orderBy:[{createdAt:'desc'},{id:'asc'}],
    select:{
      id:true,name:true,email:true,role:true,platformSuperAdmin:true,createdAt:true,updatedAt:true,suspendedAt:true,deletionRequestedAt:true,
      _count:{select:{BookingOrders:true}},
      BusinessMemberships:{
        select:{id:true,active:true,role:true,updatedAt:true,business:{select:{name:true}}, Locations:{select:{location:{select:{name:true}}}}},
        orderBy:{business:{name:'asc'}},
      },
    },
  })
  const href = (next:number) => '/admin/users?' + new URLSearchParams({q,status,page:String(next)})
  return <div className="space-y-5 text-cocoa-950">
    <header><p className="text-xs font-bold uppercase tracking-[.18em] text-clay-600">Platform access</p>
      <h1 className="mt-2 font-display text-4xl">User accounts</h1>
      <p className="mt-2 text-sm text-cocoa-600">Manage sign-in access and review each person’s roles across businesses.</p>
    </header>
    <details className={panel}>
      <summary className={summary}>Create account</summary>
      <p className="my-3 text-sm">New accounts start as customers. Business owners can invite them through Team.</p>
      <AccountForm action="create" label="Create user"><ProfileFields/></AccountForm>
    </details>
    <form className="flex flex-wrap items-end gap-3">
      <label className={label+' grow'}>Find a user<input type="search" placeholder="Name, email or business" name="q" maxLength={191} defaultValue={q} className={field}/></label>
      <label className={label}>Show<select name="status" defaultValue={status} className={field}>{Object.entries(statusLabels).map(([id,text])=><option key={id} value={id}>{text}</option>)}</select></label>
      <Button>Search</Button>
      {(q || status !== 'all') && <Link href="/admin/users" className="p-3 text-sm font-semibold text-clay-700">Clear</Link>}
    </form>
    <p className="text-sm font-semibold text-cocoa-600">{count} {count === 1 ? 'account' : 'accounts'} · Page {page} of {pages}</p>
    {!users.length && <p className={panel}>No accounts found. Try another name or filter.</p>}
    {users.map(user=>{
      const protectedAccount = user.id === actor.id || user.platformSuperAdmin || user.role === 'ADMIN'
      const account = {id:user.id,version:user.updatedAt.toISOString()}
      const owner = user.BusinessMemberships.some(member=>member.active && member.role === 'OWNER')
      return <article key={user.id} className={panel}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 break-words"><h2 className="font-display text-2xl">{user.name || 'Unnamed account'}</h2>
            <p className="text-sm text-cocoa-600">{user.email}</p>
          </div>
          <span className="rounded-full bg-cream-100 px-3 py-1 text-xs font-semibold text-cocoa-800">
            {user.suspendedAt ? 'Suspended' : user.platformSuperAdmin ? 'Super admin' : user.role === 'ADMIN' ? 'Admin' : 'Active'}
          </span>
        </div>
        <p className="mt-3 text-xs text-cocoa-600">Joined {user.createdAt.toLocaleDateString('en-LC',{timeZone:'America/St_Lucia',dateStyle:'medium'})} · {user._count.BookingOrders} bookings</p>
        {user.deletionRequestedAt && <p className="mt-2 text-sm font-semibold text-clay-700">Deletion requested {user.deletionRequestedAt.toLocaleDateString('en-LC',{timeZone:'America/St_Lucia'})}</p>}
        {user.BusinessMemberships.map(member=><div key={member.id} className="mt-3 rounded-xl bg-cream-100 p-4 text-sm">
          <p className="break-words font-semibold">{member.business.name} · {member.role.toLowerCase()}{member.active ? '' : ' · Inactive'}</p>
          <p className="mt-1 break-words text-xs text-cocoa-600">{member.role === 'OWNER' ? 'All locations' : member.Locations.map(item=>item.location.name).join(', ') || 'No locations assigned'}</p>
          {!protectedAccount && member.active && !user.suspendedAt && member.role !== 'OWNER' && <details className="mt-3">
            <summary className={summary}>Change business role</summary>
            <AccountForm action="role" account={account} label="Save role">
              <input type="hidden" name="membershipId" value={member.id}/>
              <input type="hidden" name="membershipVersion" value={member.updatedAt.toISOString()}/>
              <label className={label+' mt-3'}>Role at {member.business.name}<select name="role" defaultValue={member.role} className={field}>{roles.map(role=><option key={role} value={role}>{role.toLowerCase()}</option>)}</select></label>
              <p>Changing roles signs this person out and clears service qualifications. Locations stay assigned. Owners can set staff services in Team.</p>
            </AccountForm>
          </details>}
        </div>)}
        {protectedAccount ? <p className="mt-4 text-sm text-cocoa-600">Protected account · View only</p> :
          <details className="mt-4 border-t border-sand-200 pt-4">
            <summary className={summary}>Manage account</summary>
            <div className="mt-4 space-y-5">
              <AccountForm action="edit" account={account} label="Save account">
                <ProfileFields user={user}/>
                <p>Saving signs this person out on all devices. Verify the new address before changing their email.</p>
              </AccountForm>
              <div className="flex flex-wrap gap-3">
                <AccountForm action="revoke" account={account} label="Sign out all devices"/>
                {!user.suspendedAt && <AccountForm action="reset" account={account} label="Send password reset"/>}
                {user.suspendedAt ? <AccountForm action="reactivate" account={account} label="Restore access"/> :
                  owner ? <p className="text-sm">Transfer ownership in <Link className="underline" href="/admin/businesses">Businesses</Link> before suspension.</p> :
                    <AccountForm action="suspend" account={account} label="Suspend account"/>}
              </div>
              {user.suspendedAt && <details className="rounded-xl border border-red-200 p-4">
                <summary className="cursor-pointer text-sm font-semibold text-red-800">Permanently delete unused account</summary>
                <AccountForm action="delete" account={account} label="Delete permanently">
                  <p className="mt-3">This cannot be undone. Accounts with linked records are retained.</p>
                  <label className={label}>Type the account email to confirm<input type="email" name="confirmation" autoComplete="off" required className={field}/></label>
                </AccountForm>
              </details>}
            </div>
          </details>}
      </article>
    })}
    {pages > 1 && <nav aria-label="Accounts" className="flex justify-between text-sm font-semibold text-clay-700">
      {page > 1 && <Link href={href(page-1)}>← Previous</Link>}
      {page < pages && <Link className="ml-auto" href={href(page+1)}>Next →</Link>}
    </nav>}
  </div>
}
