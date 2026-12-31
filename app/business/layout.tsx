import type { ReactNode } from 'react'
import Link from 'next/link'
import { bookingAccess, localExpiry } from '@/modules/organizations/trial'
import { redirect } from 'next/navigation'
import { WorkspaceShell } from '@/components/shells/WorkspaceShell'
import { getActor } from '@/modules/identity/session'
import { resolveBusinessContext } from '@/modules/organizations/context'

export default async function BusinessLayout({ children }: { children: ReactNode }) {
	const actor = await getActor()
	if (!actor) redirect('/auth/sign-in?callbackUrl=/business')
	const context = await resolveBusinessContext(actor.id).catch(() => null)
	if (!context) redirect('/for-business')
	const access = bookingAccess(context.business)
	const review = context.business.status === 'UNDER_REVIEW'
	const end = access === 'subscribed' ? context.business.subscriptionEndsAt : context.business.trialEndsAt
	return <WorkspaceShell title={context.business.name} role={context.membership.role} activeLocationName={context.activeLocation?.name} identityName={actor.name}>
		{context.membership.role === 'OWNER' && (review || end) && <Link href="/business/setup" className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-sand-300 bg-white px-5 py-4 text-sm font-semibold text-cocoa-900">
			<span>{review ? 'Under review · Prepare your workspace' : access === 'expired' ? 'New bookings paused · Plan expired' : (access === 'trial' ? 'Free trial ends ' : 'Plan ends ') + localExpiry(end!)}</span>
			<span className="text-clay-700">Setup &amp; plan →</span>
		</Link>}
		{access === 'expired' && context.membership.role === 'MANAGER' && <p className="mb-5 rounded-2xl bg-sand-100 p-4">New bookings are paused. Ask the owner to renew the plan. You can still manage existing appointments.</p>}
		{children}
	</WorkspaceShell>
}
