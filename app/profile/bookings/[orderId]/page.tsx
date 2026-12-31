import Link from 'next/link'
import { notFound } from 'next/navigation'

import { CustomerBookingCard } from '@/components/booking/CustomerBookingCard'
import { noticeMinutes, canCustomerCancel } from '@/modules/bookings/policies'
import { CustomerOrderNotFoundError, getCustomerOrder } from '@/modules/bookings/repository'
import { requireActor } from '@/modules/identity/session'

import { CustomerBookingActions } from '../CustomerBookingActions'

export const dynamic = 'force-dynamic'

export default async function CustomerBookingDetailPage({ params }: { params: Promise<{ orderId: string }> }) {
  const { orderId } = await params
  const actor = await requireActor()
  let order
  try {
    order = await getCustomerOrder({ orderId, customerId: actor.id })
  } catch (error) {
    if (error instanceof CustomerOrderNotFoundError) notFound()
    throw error
  }

  const now = new Date()
  const active = order.Segments.filter(segment => segment.status !== 'CANCELLED')
  const deadline = (change: 'cancel' | 'reschedule') => new Date(Math.min(...active.map(segment =>
    segment.startsAt.getTime() - noticeMinutes(segment.offering.cancellationLeadMin, order.business.Policy, change) * 60000)))
  const eligible = active.length > 0 && active.every(segment => canCustomerCancel({status:segment.status,startsAt:segment.startsAt,now,leadMinutes:0}))
  const canCancel = eligible && deadline('cancel') >= now
  const canMove = eligible && active.length === order.Segments.length && deadline('reschedule') >= now
  const format = (date: Date) => date.toLocaleString('en-LC',{dateStyle:'medium',timeStyle:'short',timeZone:'America/St_Lucia'})
  const serviceIds = order.Segments.map((segment) => segment.offeringId).join(',')

  return <main className="min-h-screen bg-cream-100 px-5 py-8 sm:px-8 sm:py-12">
    <div className="mx-auto max-w-4xl">
      <Link href="/profile/bookings" className="text-sm font-semibold text-clay-600">← All bookings</Link>
      <header className="mb-7 mt-6"><p className="text-xs font-bold uppercase tracking-[.18em] text-clay-600">Booking details</p><h1 className="mt-2 font-display text-4xl text-cocoa-950">Your appointment</h1></header>
      <CustomerBookingCard order={order} detailed />
      {eligible && <aside className="mt-5 space-y-1 rounded-2xl bg-sand-100 p-5 text-sm">
        <h2 className="font-semibold">Changes · Saint Lucia time</h2>
        <p>{canCancel ? 'Cancel by '+format(deadline('cancel')) : 'Online cancellation closed'}</p>
        <p>{canMove ? 'Reschedule by '+format(deadline('reschedule')) : 'Online rescheduling closed'}</p>
        <p>{order.business.Policy?.cancellationPolicyText}</p>
      </aside>}
      <CustomerBookingActions orderId={order.id} canCancel={canCancel} rescheduleHref={canMove ? `/book/${order.business.slug}?services=${serviceIds}&reschedule=${order.id}` : null} />
      {canMove && <p className="mt-4 text-xs text-cocoa-500">Choose a replacement time first. Your current appointment remains reserved until the new time is confirmed.</p>}
    </div>
  </main>
}
