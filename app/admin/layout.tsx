import Link from 'next/link'
import { redirect } from 'next/navigation'
import { getActor } from '@/modules/identity/session'
import { adminAccess } from '@/modules/admin/access'
import { SignOutButton } from '@/components/auth/SignOutButton'
import { AdminNav } from './AdminNav'

export default async function AdminLayout({children}:{children:React.ReactNode}) {
  const current = await getActor()
  if (current?.platformRole !== 'ADMIN') redirect(current?'/profile':'/auth/sign-in')
  const {actor,elevated}=await adminAccess()
  return <div className="min-h-screen text-cocoa-950">
    <header className="bg-cocoa-950 text-white">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-3 px-4 py-4 sm:px-8">
        <Link href="/admin" className="font-display text-3xl font-bold tracking-tight">booktrx<span className="text-clay-400">.</span></Link>
        <span className="rounded-full bg-white/10 px-3 py-1 text-[10px] font-bold uppercase tracking-wider">{elevated?'Super admin':'Admin'}</span>
        <div className="ml-auto flex items-center gap-5"><Link className="hidden text-sm sm:block" href="/profile">{actor.name || 'My profile'}</Link><SignOutButton tone="account"/></div>
      </div>
    </header>
    <div className="border-b border-sand-200 bg-white"><div className="mx-auto max-w-7xl px-3 sm:px-8"><AdminNav elevated={elevated}/></div></div>
    <div className="mx-auto max-w-7xl px-4 py-7 sm:px-8 sm:py-10">{children}</div>
  </div>
}
