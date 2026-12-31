import { beforeEach, expect, it, vi } from 'vitest'
import { saveReminderPreferences } from '@/app/profile/notifications/actions'

const mocks = vi.hoisted(() => ({ requireActor: vi.fn(), update: vi.fn() }))
vi.mock('@/lib/prisma', () => ({ prisma: { user: { update: mocks.update } } }))
vi.mock('@/modules/identity/session', () => ({ requireActor: mocks.requireActor }))

beforeEach(() => {
  vi.clearAllMocks()
  mocks.requireActor.mockResolvedValue({ id: 'me' })
})

it('changes only the authenticated user’s reminder choices', async () => {
  await saveReminderPreferences(false, true)
  expect(mocks.update).toHaveBeenCalledWith({
    where: { id: 'me' }, data: { reminderEmail: false, reminderInApp: true }, select: { id: true },
  })
})

it('rejects anonymous and invalid submissions before any writes', async () => {
  mocks.requireActor.mockRejectedValueOnce(new Error('AUTHENTICATION_REQUIRED'))
  await expect(saveReminderPreferences(false, false)).rejects.toThrow('AUTHENTICATION_REQUIRED')
  await expect(saveReminderPreferences('false' as never, true)).rejects.toThrow('INVALID_PREFERENCES')
  expect(mocks.update).not.toHaveBeenCalled()
})
