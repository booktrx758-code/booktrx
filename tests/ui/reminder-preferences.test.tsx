import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import NotificationsPage from '@/app/profile/notifications/page'
import { saveReminderPreferences } from '@/app/profile/notifications/actions'

vi.mock('@/app/profile/notifications/actions', () => ({ saveReminderPreferences: vi.fn() }))
afterEach(() => vi.unstubAllGlobals())

it('shows persisted reminder preferences and links directly to the appointment', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({
    preferences: { email: true, inApp: false },
    notifications: [{
      id: 'one', title: 'Upcoming appointment', type: 'BOOKING_REMINDER', message: 'Tomorrow',
      read: false, createdAt: '2026-12-28T12:00:00Z', data: { orderId: 'example' },
    }],
  })))
  render(<NotificationsPage />)
  const email = await screen.findByRole('checkbox', { name: 'Email' })
  expect(email).toBeChecked()
  expect(screen.getByRole('checkbox', { name: 'Booktrx inbox' })).not.toBeChecked()
  expect(screen.getByRole('link', { name: 'View booking' })).toHaveAttribute('href', '/profile/bookings/example')
  const save = screen.getByRole('button', { name: 'Save preferences' })
  expect(save).toBeDisabled()
  fireEvent.click(email)
  fireEvent.click(save)
  expect(await screen.findByText('Reminder settings saved.')).toBeVisible()
  expect(saveReminderPreferences).toHaveBeenCalledWith(false, false)
  expect(save).toBeDisabled()
})
