import { timingSafeEqual } from 'node:crypto'
import { sendTransactionalEmail } from '@/lib/notifications/email'
import { runReminders } from '@/modules/notifications/reminders'

export async function POST(request: Request) {
  const secret = process.env.REMINDER_CRON_SECRET
  if (!secret || secret.length < 32) return new Response(null, { status: 404 })
  const supplied = Buffer.from(request.headers.get('authorization') ?? '')
  const expected = Buffer.from('Bearer ' + secret)
  if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) {
    return new Response(null, { status: 401 })
  }
  try {
    if (request.headers.get('x-booktrx-delivery-check') === 'true') {
      const result = await sendTransactionalEmail({
        to: 'booktrx758@gmail.com',
        subject: 'Booktrx email delivery check',
        text: 'This is a delivery test from Booktrx. No appointment was created or changed.',
        idempotencyKey: 'booktrx-delivery-check-' + Math.floor(Date.now() / 3600000),
      })
      return Response.json({ deliveryCheck: result.status }, { status: result.status === 'sent' ? 200 : 503 })
    }
    const counts = await runReminders()
    return Response.json(counts, { status: counts.failed ? 503 : 200 })
  } catch {
    return Response.json({ error: 'Reminder processing unavailable' }, { status: 503 })
  }
}
