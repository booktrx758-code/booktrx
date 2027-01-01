import { notFound } from 'next/navigation'
import { prisma } from '@/lib/prisma'
import { adminAccess } from '@/modules/admin/access'
import { localExpiry } from '@/modules/organizations/trial'
import { confirmSubscriptionAction, reviewApplicationAction } from '../actions'

export default async function ApplicationReviewPage({ params }: { params: Promise<{ id: string }> }) {
	const { id } = await params
	const {elevated}=await adminAccess()
	const application = await prisma.businessApplication.findUnique({ where: { id }, include: { business: true, applicant: true } })
	if (!application) notFound()
	const decided = ['APPROVED','REJECTED'].includes(application.status)
	return <main className="break-words"><div className="mx-auto max-w-3xl"><p className="text-xs font-bold uppercase tracking-[.2em] text-clay-600">Application review</p><h1 className="mt-3 font-display text-4xl">{application.business.name}</h1><dl className="mt-8 grid gap-5 rounded-3xl bg-white p-7 shadow-soft sm:grid-cols-2"><div><dt className="text-xs uppercase text-cocoa-500">Owner</dt><dd>{application.ownerName}</dd></div><div><dt className="text-xs uppercase text-cocoa-500">Contact</dt><dd>{application.email}<br />{application.phone}</dd></div><div><dt className="text-xs uppercase text-cocoa-500">Industry</dt><dd>{application.industry}</dd></div><div><dt className="text-xs uppercase text-cocoa-500">Address</dt><dd>{application.address}</dd></div><div className="sm:col-span-2"><dt className="text-xs uppercase text-cocoa-500">Services</dt><dd>{application.serviceSummary}</dd></div></dl>{decided ? <p className="mt-6 rounded-2xl bg-sand-100 p-5 font-semibold">Decision: {application.status}</p> : <form action={reviewApplicationAction} className="mt-7 space-y-4"><input type="hidden" name="applicationId" value={application.id} /><label className="block text-sm font-semibold">Decision note<textarea className="mt-2 min-h-28 w-full rounded-2xl border border-sand-300 p-4" name="note" required /></label><div className="flex flex-wrap gap-3"><button name="decision" value="APPROVED" className="rounded-full bg-cocoa-900 px-6 py-3 text-sm font-semibold text-white">Approve</button><button name="decision" value="REJECTED" className="rounded-full bg-red-50 px-6 py-3 text-sm font-semibold text-red-800">Reject</button></div></form>}{application.status === 'APPROVED' && application.business.trialEndsAt && <section className="mt-6 space-y-4 rounded-3xl border border-sand-200 bg-white p-6">
  <h2 className="font-display text-2xl">Plan access</h2>
  <p>Access ends {localExpiry(application.business.subscriptionEndsAt ?? application.business.trialEndsAt)} · Saint Lucia</p>
  {elevated && application.business.upgradeRequestedAt && <form action={confirmSubscriptionAction} className="grid gap-4 text-sm">
    <input type="hidden" name="applicationId" value={id}/>
    <label>Paid through (inclusive)<input required type="date" name="paidThrough" className="mt-2 block w-full rounded-xl border border-sand-300 p-3"/></label>
    <label>Receipt reference<input required maxLength={100} name="reference" className="mt-2 block w-full rounded-xl border border-sand-300 p-3"/></label>
    <label><input type="checkbox" required name="paymentConfirmed"/> I verified payment outside Booktrx.</label>
    <button className="rounded-full bg-cocoa-900 p-3 font-semibold text-white">Confirm subscription</button>
  </form>}
</section>}</div></main>
}
