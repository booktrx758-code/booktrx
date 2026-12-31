import { VisitNotes } from '@/components/business/VisitNotes'
import { PrintIntake } from '@/components/booking/PrintIntake'
import { inkStrokes } from '@/modules/intake/validate'
import Link from 'next/link'
import { notFound } from 'next/navigation'

import { getAuthorizedBookingDetail } from '@/modules/bookings/detail-access'
import { requireActor } from '@/modules/identity/session'

export const dynamic = 'force-dynamic'
const dateTime = new Intl.DateTimeFormat('en-LC', { dateStyle: 'full', timeStyle: 'short', timeZone: 'America/St_Lucia' })
const money = (cents: number, currency: string) => new Intl.NumberFormat('en-LC', { style: 'currency', currency }).format(cents / 100)

export default async function BusinessBookingDetailPage({ params }: { params: Promise<{ orderId: string }> }) {
  const { orderId } = await params
  const actor = await requireActor()
  const order = await getAuthorizedBookingDetail({ orderId, actorId: actor.id })
  if (!order) notFound()
  const collected = order.CashCollections.reduce((sum,item)=>sum+item.amountCents,0)
  const customerName = order.customer?.name ?? order.customerName ?? 'Walk-in customer'
  const customerEmail = order.customer?.email ?? order.customerEmail
  const intakeDefinition = Array.isArray(order.intakeDefinition) ? order.intakeDefinition as Array<{ id?: string; label?: string; type?: string; sensitive?: boolean }> : []
  return <div className="space-y-7">
    <header><Link href={order.viewerRole === 'STAFF' ? '/business/my-bookings' : '/business/calendar'} className="text-sm font-semibold text-clay-700">← Back to bookings</Link><p className="mt-6 text-xs font-bold uppercase tracking-[.18em] text-clay-600">Booking details</p><h1 className="mt-2 font-display text-4xl text-cocoa-950">{customerName}</h1><p className="mt-2 text-cocoa-600">Order {order.id} · {order.status.replaceAll('_', ' ')}</p></header>
    <section className="grid gap-5 rounded-3xl border border-sand-200 bg-white p-6 sm:grid-cols-2"><div><h2 className="text-xs font-bold uppercase tracking-wider text-cocoa-500">Customer contact</h2><p className="mt-2 text-cocoa-900">{customerEmail ?? 'No email provided'}<br />{order.customerPhone ?? 'No phone provided'}</p></div><div><h2 className="text-xs font-bold uppercase tracking-wider text-cocoa-500">Payment</h2><p className="mt-2 text-cocoa-900">{order.paymentChoice.replaceAll('_', ' ')} · {money(order.subtotalCents, order.currency)}</p><p className="text-sm text-cocoa-600">Paid {money(order.paidCents + collected, order.currency)} · Due at appointment {money(order.status === 'CANCELLED' ? 0 : Math.max(0,order.dueAtAppointmentCents-collected), order.currency)}</p></div></section>
    <section><h2 className="font-display text-3xl text-cocoa-950">Appointments</h2><div className="mt-4 space-y-4">{order.Segments.map((segment) => <article key={segment.id} className="rounded-2xl border border-sand-200 bg-white p-5"><div className="flex flex-wrap justify-between gap-3"><div><h3 className="font-display text-2xl text-cocoa-950">{segment.offering.name}</h3><p className="mt-1 text-cocoa-700">{dateTime.format(segment.startsAt)}</p><p className="mt-1 text-sm text-cocoa-600">{segment.location.name}{segment.membership?.user.name ? ` · With ${segment.membership.user.name}` : ''}</p></div><span className="h-fit rounded-full bg-sand-100 px-3 py-1 text-xs font-bold uppercase text-cocoa-700">{segment.status.replaceAll('_', ' ')}</span></div></article>)}</div></section>
    {intakeDefinition.length > 0 && <section className="rounded-3xl border border-sand-200 bg-white p-6">
      <PrintIntake>
        <h2 className="font-display text-3xl text-cocoa-950">Intake responses</h2>
        <p className="hidden print:block">{order.business.name} · {customerName} · Booking {order.id}</p>
        <dl className="mt-5 grid gap-4">{intakeDefinition.map(question => {
          const answer = String(order.intakeAnswers[String(question.id)] ?? 'No answer')
          const strokes = question.type === 'SIGNATURE' ? inkStrokes(answer) : []
          return <div key={question.id} className="break-inside-avoid rounded-xl bg-cream-50 p-4">
            <dt className="text-sm font-semibold text-cocoa-700">{question.label}{question.type === 'SIGNATURE' ? ' · Electronic signature' : ''}{question.sensitive ? ' · Sensitive' : ''}</dt>
            <dd className="mt-1 whitespace-pre-wrap break-words text-cocoa-950">{strokes.length ?
              <svg role="img" aria-label="Handwritten signature" viewBox="0 0 400 160" className="w-full max-w-sm">
                {strokes.map((stroke, i) => <polyline key={i} points={stroke} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />)}
              </svg> : answer}</dd>
          </div>
        })}</dl>
        {order.sensitiveConsentAt && <p className="mt-3 text-xs text-cocoa-600">Sensitive information consent recorded {dateTime.format(order.sensitiveConsentAt)}</p>}
      </PrintIntake>
    </section>}
    <VisitNotes orderId={order.id} />
    {order.viewerRole === 'STAFF' && <aside className="rounded-2xl bg-sand-100 p-5 text-sm text-cocoa-700">Only appointments assigned to you are shown. Customer information is provided solely to deliver this service.</aside>}
  </div>
}
