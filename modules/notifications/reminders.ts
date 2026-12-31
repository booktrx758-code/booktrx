import type { Prisma } from '@prisma/client'
import { prisma } from '@/lib/prisma'
import { sendTransactionalEmail } from '@/lib/notifications/email'

const DAY = 86_400_000
const PAGE = 100

// Both runners use the same checkpoints. Email retries share an idempotency
// key for the entire 24-hour window, even if a process dies after submission.
export async function runReminders({
  now = new Date(), db = prisma, send = sendTransactionalEmail,
}: { now?: Date; db?: typeof prisma; send?: typeof sendTransactionalEmail } = {}) {
  const counts = { inApp: 0, emailed: 0, failed: 0, disabled: 0 }
  const until = new Date(now.getTime() + DAY)
  const eligible: Prisma.BookingOrderWhereInput = {
    status: { in: ['CONFIRMED', 'PARTIALLY_CANCELLED'] },
    origin: { notIn: ['WALK_IN', 'LEGACY'] },
    Segments: {
      some: { status: 'CONFIRMED', startsAt: { gt: now, lte: until } },
      none: { status: { notIn: ['CANCELLED', 'REJECTED'] }, startsAt: { lte: now } },
    },
  }
  let after: string | undefined
  for (;;) {
    const batch: { id: string }[] = await db.bookingOrder.findMany({
      where: { ...eligible, ...(after ? { id: { gt: after } } : {}) },
      select: { id: true }, orderBy: { id: 'asc' }, take: PAGE,
    })
    for (const { id } of batch) {
      try {
        const order = await db.bookingOrder.findFirst({
          where: { ...eligible, id },
          select: {
            customerId: true, customerEmail: true, reminderEmailFor: true, reminderInAppFor: true,
            customer: { select: { email: true, reminderEmail: true, reminderInApp: true } },
            Segments: {
              where: { status: 'CONFIRMED' }, orderBy: { startsAt: 'asc' }, take: 1,
              select: { startsAt: true, location: { select: { name: true, timezone: true } } },
            },
          },
        })
        const segment = order?.Segments[0]
        if (!order || !segment) continue
        const { startsAt, location } = segment
        const stamp = startsAt.getTime()
        const time = new Intl.DateTimeFormat('en-LC', {
          timeZone: location.timezone, dateStyle: 'full', timeStyle: 'short',
        }).format(startsAt)
        const message = `Your appointment at ${location.name} is on ${time} (local time).`
        const { customerId, customer } = order
        const where = {
          ...eligible, id, customerId,
          AND: { Segments: { some: { status: 'CONFIRMED' as const, startsAt } } },
        }
        if (customerId && customer?.reminderInApp && order.reminderInAppFor?.getTime() !== stamp) {
          const created = await db.$transaction(async tx => {
            const result = await tx.bookingOrder.updateMany({
              where: { ...where, reminderInAppFor: order.reminderInAppFor },
              data: { reminderInAppFor: startsAt },
            })
            if (!result.count) return false
            await tx.notification.create({
              data: { userId: customerId, type: 'BOOKING_REMINDER', title: 'Upcoming appointment', message, data: { orderId: id } },
            })
            return true
          })
          if (created) counts.inApp++
        }
        const to = customerId ? customer?.email : order.customerEmail
        if (!to || customer?.reminderEmail === false || order.reminderEmailFor?.getTime() === stamp) continue
        const footer = customerId
          ? 'Open My account in Booktrx to view your booking or change your notification preferences.'
          : 'Use the private link in your booking confirmation to view your appointment.'
        const result = await send({
          to, subject: 'Your upcoming Booktrx appointment', text: message + '\n\n' + footer,
          idempotencyKey: `reminder-${id}-${stamp}`,
        })
        if (result.status === 'sent') {
          await db.bookingOrder.updateMany({ where, data: { reminderEmailFor: startsAt } })
          counts.emailed++
        } else counts[result.status]++
      } catch {
        // Keep processing other orders. Neither logs nor the cron response
        // should contain a customer's name, contact details or appointment.
        counts.failed++
      }
    }
    if (batch.length < PAGE) break
    after = batch[batch.length - 1]!.id
  }
  return counts
}
