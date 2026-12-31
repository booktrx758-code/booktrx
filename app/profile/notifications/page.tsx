'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { saveReminderPreferences } from './actions'

interface Notification {
  id: string
  type: string
  title: string
  message: string
  read: boolean
  createdAt: string
  data?: { orderId?: string } | null
}

type Preferences = { email: boolean; inApp: boolean }

function ReminderSettings({ initial }: { initial: Preferences }) {
  const [choice, setChoice] = useState(initial)
  const [saved, setSaved] = useState(initial)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const changed = choice.email !== saved.email || choice.inApp !== saved.inApp
  async function save() {
    setSaving(true)
    setMessage('')
    try {
      await saveReminderPreferences(choice.email, choice.inApp)
      setSaved(choice)
      setMessage('Reminder settings saved.')
    } catch {
      setMessage('Could not save your preferences. Please try again.')
    } finally {
      setSaving(false)
    }
  }
  return <section aria-labelledby="reminders" className="mb-8 rounded-3xl border border-sand-200 bg-white p-5 shadow-sm sm:p-7">
    <p className="text-xs font-bold uppercase tracking-[.16em] text-clay-600">Preferences</p>
    <h2 className="mt-2 font-display text-3xl" id="reminders">Appointment reminders</h2>
    <p className="mt-2 text-sm leading-relaxed text-cocoa-600">Choose where to get a reminder within 24 hours of each confirmed appointment on this account. Booking confirmations are separate.</p>
    <div className="my-5 grid gap-3 sm:grid-cols-2">
      {(['email', 'inApp'] as const).map(key => <label key={key} className="flex cursor-pointer items-center justify-between gap-3 rounded-2xl border border-sand-200 p-4 text-sm font-semibold has-[:checked]:border-clay-400 has-[:checked]:bg-clay-50">
        {key === 'email' ? 'Email' : 'Booktrx inbox'}
        <input type="checkbox" className="h-5 w-5 accent-clay-600" checked={choice[key]} disabled={saving}
          onChange={event => { setChoice({ ...choice, [key]: event.target.checked }); setMessage('') }} />
      </label>)}
    </div>
    <div className="flex flex-wrap items-center gap-3">
      <button type="button" onClick={save} disabled={!changed || saving} className="rounded-full bg-cocoa-900 px-5 py-3 text-sm font-semibold text-white disabled:opacity-50">
        {saving ? 'Saving…' : 'Save preferences'}
      </button>
      <p role="status" className="text-sm text-cocoa-700">{message}</p>
    </div>
  </section>
}

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState<Notification[]>([])
  const [preferences, setPreferences] = useState<Preferences | null>(null)
  const [errorMessage, setErrorMessage] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const fetchNotifications = async () => {
      try {
        const response = await fetch('/api/notifications')
        const data = await response.json()
        if (!response.ok || !Array.isArray(data.notifications)) throw new Error()
        setNotifications(data.notifications)
        setPreferences(data.preferences)
      } catch (error) {
        setErrorMessage('Could not load notifications. Please reload and try again.')
      } finally {
        setLoading(false)
      }
    }

    fetchNotifications()
  }, [])

  const markAsRead = async (notificationId: string) => {
    try {
      const response = await fetch('/api/notifications', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ notificationId, read: true }),
      })
      if (!response.ok) throw new Error()
      setErrorMessage('')
      setNotifications(current =>
        current.map((n) =>
          n.id === notificationId ? { ...n, read: true } : n
        )
      )
    } catch (error) {
      setErrorMessage('Could not mark this notification as read. Please try again.')
    }
  }

  const getNotificationIcon = (type: string) => {
    switch (type) {
      case 'BOOKING_CONFIRMED':
        return '✓'
      case 'BOOKING_CANCELLED':
        return '✕'
      case 'BOOKING_REMINDER':
        return '🔔'
      case 'PAYMENT_RECEIVED':
        return '💳'
      case 'REVIEW_RECEIVED':
        return '⭐'
      case 'SUPPORT_RESPONSE':
        return '💬'
      default:
        return '•'
    }
  }

  return (
    <div className="min-h-screen bg-cream-50 text-cocoa-950">
      {/* Header */}
      <div className="border-b border-sand-200">
        <div className="max-w-4xl mx-auto px-6 py-8">
          <Link href="/profile" className="text-clay-600 hover:text-clay-700 mb-4 inline-block">
            ← My account
          </Link>
          <h1 className="font-display text-4xl">Notifications</h1>
          <p className="text-cocoa-600 mt-2">Stay updated with your bookings and account activity</p>
        </div>
      </div>

      {/* Notifications List */}
      <div className="max-w-4xl mx-auto px-6 py-8">
        {preferences && <ReminderSettings initial={preferences} />}
        <h2 className="mb-4 font-display text-3xl">Your inbox</h2>
        {errorMessage && <p role="alert">{errorMessage}</p>}
        {loading ? (
          <div className="text-center py-12">
            <p className="text-cocoa-500">Loading notifications...</p>
          </div>
        ) : notifications.length === 0 ? errorMessage ? null : (
          <div className="rounded-3xl border border-sand-200 bg-white p-10 text-center shadow-soft">
            <p className="font-display text-2xl">No notifications yet</p>
          </div>
        ) : (
          <div className="space-y-4">
            {notifications.map((notification) => (
              <div
                key={notification.id}
                className={`bg-white rounded-2xl border border-sand-200 p-5 break-words transition ${
                  !notification.read ? 'border-l-4 border-clay-500 bg-clay-50' : ''
                }`}

              >
                <div className="flex flex-col items-start justify-between gap-3 sm:flex-row">
                  <div className="flex min-w-0 items-start gap-4 flex-1">
                    <div className="text-2xl mt-1">{getNotificationIcon(notification.type)}</div>
                    <div className="min-w-0 flex-1">
                      <h3 className="font-semibold text-lg">{notification.title}</h3>
                      <p className="text-cocoa-700 mt-1">{notification.message}</p>
                      {typeof notification.data?.orderId === 'string' && <Link href={'/profile/bookings/' + encodeURIComponent(notification.data.orderId)} className="mt-2 inline-block text-sm font-semibold text-clay-700 underline">View booking</Link>}
                      <p className="text-sm text-cocoa-500 mt-2">
                        {new Date(notification.createdAt).toLocaleDateString()} at{' '}
                        {new Date(notification.createdAt).toLocaleTimeString()}
                      </p>
                    </div>
                  </div>
                  {!notification.read && (
                    <button onClick={() => markAsRead(notification.id)} className="text-sm font-semibold text-clay-700 underline">Mark as read</button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
