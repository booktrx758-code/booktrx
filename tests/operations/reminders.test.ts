import { describe, expect, it, vi } from 'vitest'
import { runReminders } from '@/modules/notifications/reminders'

const now = new Date('2026-12-29T15:00:00Z')
const startsAt = new Date('2026-12-30T15:00:00Z')
const order = {
  id: 'order-1', customerId: 'customer-1', customerEmail: 'guest@example.test',
  reminderEmailFor: null, reminderInAppFor: null,
  customer: { email: 'customer@example.test', reminderEmail: true, reminderInApp: true },
  Segments: [{ startsAt, location: { name: 'Castries Studio', timezone: 'America/St_Lucia' } }],
}

function setup(overrides = {}) {
  const current = { ...order, ...overrides }
  const bookingOrder = {
    findMany: vi.fn().mockResolvedValue([{ id: order.id }]),
    findFirst: vi.fn().mockResolvedValue(current),
    updateMany: vi.fn(async ({ data }) => {
      Object.assign(current, data)
      return { count: 1 }
    }),
  }
  const notification = { create: vi.fn() }
  const db = { bookingOrder, notification, $transaction: vi.fn((work) => work({ bookingOrder, notification })) }
  const send = vi.fn().mockResolvedValue({ status: 'sent' })
  const run = () => runReminders({ now, db: db as never, send })
  return { run, send, bookingOrder, notification, current }
}

describe('appointment reminders', () => {
  it('sends once per booking time, in local time, with separate channel checkpoints', async () => {
    const { run, send, notification, bookingOrder } = setup()
    await run()
    await run()
    expect(bookingOrder.findMany.mock.calls[0][0].where).toMatchObject({
      status: { in: ['CONFIRMED', 'PARTIALLY_CANCELLED'] },
      Segments: { some: { status: 'CONFIRMED', startsAt: { gt: now, lte: startsAt } } },
    })
    expect(send).toHaveBeenCalledTimes(1)
    expect(send).toHaveBeenCalledWith(expect.objectContaining({
      to: 'customer@example.test', text: expect.stringContaining('11:00'),
      idempotencyKey: expect.stringContaining('order-1'),
    }))
    expect(notification.create).toHaveBeenCalledTimes(1)
    expect(notification.create).toHaveBeenCalledWith({ data: expect.objectContaining({ userId: 'customer-1', type: 'BOOKING_REMINDER' }) })
  })

  it('retries failed mail without duplicating the inbox reminder', async () => {
    const { run, send, notification, current } = setup()
    send.mockResolvedValueOnce({ status: 'failed' })
    expect(await run()).toMatchObject({ failed: 1 })
    expect(current.reminderEmailFor).toBeNull()
    await run()
    expect(send.mock.calls[0][0].idempotencyKey).toBe(send.mock.calls[1][0].idempotencyKey)
    expect(notification.create).toHaveBeenCalledTimes(1)
  })

  it('honors opt outs and rechecks cancellation before dispatch', async () => {
    const { run, send, notification, bookingOrder } = setup({ customer: { ...order.customer, reminderEmail: false, reminderInApp: false } })
    await run()
    bookingOrder.findFirst.mockResolvedValue(null)
    await run()
    expect(send).not.toHaveBeenCalled()
    expect(notification.create).not.toHaveBeenCalled()
  })

  it('emails a guest after a reschedule without generating a profile link', async () => {
    const { run, send, notification } = setup({ customer: null, customerId: null, reminderEmailFor: now })
    await run()
    expect(send).toHaveBeenCalledWith(expect.objectContaining({ to: 'guest@example.test' }))
    expect(send.mock.calls[0][0].text).not.toContain('/profile')
    expect(notification.create).not.toHaveBeenCalled()
  })
})
