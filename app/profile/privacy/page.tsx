import Link from 'next/link'
import { redirect } from 'next/navigation'

import { prisma } from '@/lib/prisma'
import { requireActor } from '@/modules/identity/session'
import { cancelDeletionAction, requestDeletionAction } from './actions'

export const dynamic = 'force-dynamic'

export default async function PrivacyControlsPage() {
  const actor = await requireActor().catch(() => null)
  if (!actor) redirect('/auth/sign-in?callbackUrl=/profile/privacy')
  const user = await prisma.user.findUnique({ where: { id: actor.id }, select: { deletionRequestedAt: true } })
  if (!user) redirect('/auth/sign-in')
  return <main className="min-h-screen bg-cream-100 px-5 py-10"><div className="mx-auto max-w-3xl space-y-6">
    <div><Link href="/profile" className="text-sm font-semibold text-clay-700">← Back to account</Link><p className="mt-6 text-xs font-bold uppercase tracking-[.18em] text-clay-600">Privacy controls</p><h1 className="mt-2 font-display text-5xl text-cocoa-950">Your data, under your control</h1></div>
    <section className="rounded-3xl border border-sand-200 bg-white p-6 shadow-soft"><h2 className="font-display text-2xl text-cocoa-950">Download your data</h2><p className="mt-2 text-sm text-cocoa-600">Download a JSON copy of your Booktrx account, memberships, bookings, and non-encrypted intake responses.</p><a href="/api/profile/export" className="mt-5 inline-flex rounded-full bg-cocoa-900 px-5 py-2.5 text-sm font-semibold text-white">Download account data</a></section>
    <section className="rounded-3xl border border-sand-200 bg-white p-6 shadow-soft"><h2 className="font-display text-2xl text-cocoa-950">Request account deletion</h2>{user.deletionRequestedAt ? <><p className="mt-2 text-sm text-cocoa-600">Requested on {user.deletionRequestedAt.toLocaleDateString('en-LC')}. Booktrx will review records that must be retained for bookings, payments, security, or legal obligations before erasure.</p><form action={cancelDeletionAction}><button className="mt-5 rounded-full border border-cocoa-300 px-5 py-2.5 text-sm font-semibold text-cocoa-900">Cancel deletion request</button></form></> : <form action={requestDeletionAction} className="mt-4"><label className="text-sm font-semibold text-cocoa-900" htmlFor="reason">Reason (optional)</label><textarea id="reason" name="reason" maxLength={500} className="mt-2 min-h-28 w-full rounded-2xl border border-sand-300 bg-cream-50 p-4 text-cocoa-950" /><p className="mt-3 text-xs text-cocoa-500">This records a reversible request. It does not immediately remove booking or financial records.</p><button className="mt-5 rounded-full bg-red-700 px-5 py-2.5 text-sm font-semibold text-white">Request account deletion</button></form>}</section>
  </div></main>
}
