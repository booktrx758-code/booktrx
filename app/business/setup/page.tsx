import { platformSettings } from '@/modules/admin/settings'
import Link from 'next/link'
import { requireWorkspaceRole } from '@/modules/organizations/context'
import { bookingAccess, localExpiry } from '@/modules/organizations/trial'
import { getPublicationReadiness } from '@/modules/settings/publication-readiness'
import { requestUpgradeAction } from './actions'

export default async function SetupPage() {
  const { actor, business } = await requireWorkspaceRole(['OWNER'])
  const readiness = await getPublicationReadiness({ actorId: actor.id, businessId: business.id })
  const {days}=await platformSettings()
  const access = bookingAccess(business)
  const end = business.subscriptionEndsAt ?? business.trialEndsAt
  const approved = ['SETUP', 'PUBLISHED'].includes(business.status)
  const tasks = readiness.blockers.filter(item => item.href !== '/business/setup')
  return <div className="mx-auto max-w-4xl space-y-6 text-cocoa-950">
    <header>
      <p className="text-xs font-bold uppercase tracking-[.18em] text-clay-600">{business.name}</p>
      <h1 className="mt-2 font-display text-4xl">Setup &amp; plan</h1>
    </header>
    <section className="space-y-3 rounded-3xl bg-cocoa-900 p-6 text-white sm:p-8">
      {business.status === 'UNDER_REVIEW' ? <>
        <h2 className="font-display text-3xl">Application received</h2>
        <p>Start setting up while we review your application. Your {days}-day trial begins on approval.</p>
      </> : approved && end ? <>
        <h2 className="font-display text-3xl">{access === 'expired' ? 'New bookings paused' : access === 'trial' ? 'Free trial' : 'Active subscription'}</h2>
        <p>{access === 'expired' ? 'Access ended ' : 'Access ends '}{localExpiry(end)} (Saint Lucia time).</p>
        <p className="text-sm text-sand-200">Existing appointments stay accessible. Your plan won’t renew automatically.</p>
        {business.upgradeRequestedAt ? <p role="status" className="rounded-2xl bg-white/10 p-4">Request received. Booktrx will contact you at your application email to arrange payment.</p> :
          <form action={requestUpgradeAction}>
            <input type="hidden" name="businessId" value={business.id} />
            <button className="rounded-full bg-white px-5 py-3 text-sm font-semibold text-cocoa-900">{business.subscriptionEndsAt ? 'Request renewal' : 'Request a paid plan'}</button>
            <p className="mt-3 text-sm text-sand-200">We’ll contact you with pricing and payment details. Requesting a plan is free.</p>
          </form>}
      </> : <h2 className="font-display text-3xl">{business.status.replaceAll('_', ' ')}</h2>}
    </section>
    <section className="rounded-3xl border border-sand-200 bg-white p-6 sm:p-8">
      <h2 className="font-display text-3xl">Storefront checklist</h2>
      {tasks.length ? <ul className="mt-4 divide-y divide-sand-200">{tasks.map((task, index) =>
        <li key={index}><Link href={task.href} className="flex justify-between gap-4 py-4 font-semibold hover:text-clay-700">{task.message}<span aria-hidden>→</span></Link></li>
      )}</ul> : <p className="mt-3">Your storefront details are complete.</p>}
      {approved && <Link className="mt-5 inline-flex rounded-full bg-sand-100 px-5 py-3 text-sm font-semibold" href="/business/settings#publication">Manage publication →</Link>}
    </section>
  </div>
}
