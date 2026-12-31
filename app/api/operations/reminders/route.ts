import { timingSafeEqual } from 'node:crypto'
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
    const counts = await runReminders()
    return Response.json(counts, { status: counts.failed ? 503 : 200 })
  } catch {
    return Response.json({ error: 'Reminder processing unavailable' }, { status: 503 })
  }
}
