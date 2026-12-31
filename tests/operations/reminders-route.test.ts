import { afterEach, expect, it, vi } from 'vitest'
import { POST } from '@/app/api/operations/reminders/route'
import { sendTransactionalEmail } from '@/lib/notifications/email'
import { runReminders } from '@/modules/notifications/reminders'

vi.mock('@/modules/notifications/reminders', () => ({ runReminders: vi.fn() }))
vi.mock('@/lib/notifications/email', () => ({ sendTransactionalEmail: vi.fn() }))

it('isolates the authenticated delivery check from customer mail', async () => {
  vi.stubEnv('REMINDER_CRON_SECRET', secret)
  const check = request(secret)
  check.headers.set('x-booktrx-delivery-check', 'true')
  vi.mocked(sendTransactionalEmail).mockResolvedValueOnce({ status: 'sent', id: 'test' })
  expect((await POST(check)).status).toBe(200)
  expect(sendTransactionalEmail).toHaveBeenCalledWith(expect.objectContaining({ to: 'booktrx758@gmail.com' }))
  expect(runReminders).not.toHaveBeenCalled()
})

const secret = 'test-only-reminder-secret-32-bytes-long'
const request = (key: string) => new Request('https://booktrx.test/api/operations/reminders', {
  method: 'POST', headers: { authorization: 'Bearer ' + key },
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.clearAllMocks()
})

it('does not run with missing, short or incorrect credentials', async () => {
  vi.stubEnv('REMINDER_CRON_SECRET', '')
  expect((await POST(request(''))).status).toBe(404)
  vi.stubEnv('REMINDER_CRON_SECRET', 'short')
  expect((await POST(request('short'))).status).toBe(404)
  vi.stubEnv('REMINDER_CRON_SECRET', secret)
  expect((await POST(request(secret.toUpperCase()))).status).toBe(401)
  expect(runReminders).not.toHaveBeenCalled()
})

it('reports aggregate results only and signals a retryable failed run', async () => {
  vi.stubEnv('REMINDER_CRON_SECRET', secret)
  const counts = { inApp: 1, emailed: 2, failed: 0, disabled: 0 }
  vi.mocked(runReminders).mockResolvedValueOnce(counts).mockResolvedValueOnce({ ...counts, failed: 1 })
  const result = await POST(request(secret))
  expect(result.status).toBe(200)
  expect(await result.json()).toEqual(counts)
  expect((await POST(request(secret))).status).toBe(503)
})
