'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'

interface SupportTicket {
  id: string
  replies?: string | null
  subject: string
  message: string
  status: string
  priority: string
  spa?: {
    name: string
  }
  createdAt: string
  updatedAt: string
}

export default function SupportPage() {
  const [tickets, setTickets] = useState<SupportTicket[]>([])
  const [guest, setGuest] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [formData, setFormData] = useState({
    subject: '',
    message: '',
    priority: 'MEDIUM',
    spaId: '',
  })
  const [submitting, setSubmitting] = useState(false)

  const fetchTickets = async () => {
    try {
      const response = await fetch('/api/support')
      const data = await response.json()
      if (response.status === 401) {
        setGuest(true)
        setErrorMessage('Sign in to view your tickets or contact support.')
        return
      }
      if (!response.ok || !Array.isArray(data)) throw new Error()
      setTickets(data)
    } catch (error) {
      setErrorMessage('Unable to load support tickets. Please reload and try again.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void fetchTickets()
  }, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMessage('')
    setSubmitting(true)

    try {
      const response = await fetch('/api/support', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      })

      if (!response.ok) throw new Error()
      const newTicket = await response.json()
      setTickets([newTicket, ...tickets])
      setFormData({
        subject: '',
        message: '',
        priority: 'MEDIUM',
        spaId: '',
      })
      setShowForm(false)
    } catch (error) {
      setErrorMessage('Unable to send your ticket. Please try again.')
    } finally {
      setSubmitting(false)
    }
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'OPEN':
        return 'bg-red-100 text-red-800'
      case 'IN_PROGRESS':
        return 'bg-yellow-100 text-yellow-800'
      case 'RESOLVED':
        return 'bg-green-100 text-green-800'
      case 'CLOSED':
        return 'bg-gray-100 text-cocoa-800'
      default:
        return 'bg-gray-100 text-cocoa-800'
    }
  }

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'HIGH':
        return 'text-red-600'
      case 'MEDIUM':
        return 'text-yellow-600'
      case 'LOW':
        return 'text-green-600'
      default:
        return 'text-cocoa-600'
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
          <div className="flex flex-wrap gap-4 items-center justify-between">
            <div>
              <h1 className="font-display text-4xl">Support & Help</h1>
              <p className="text-cocoa-600 mt-2">Get help with your bookings and account</p>
            </div>
            {!loading && !guest && <button
              onClick={() => setShowForm(!showForm)}
              className="bg-cocoa-900 text-white px-6 py-2 rounded-lg hover:bg-clay-700"
            >
              {showForm ? 'Cancel' : 'Create Ticket'}
            </button>}
          </div>
          {errorMessage && <p role="alert" className="mt-4">{errorMessage} {guest && <Link className="font-bold underline" href="/auth/sign-in?callbackUrl=/support">Sign in</Link>}</p>}
        </div>
      </div>

      {/* New Ticket Form */}
      {showForm && (
        <div className="bg-white border-b">
          <div className="max-w-4xl mx-auto px-6 py-6">
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-semibold mb-2">Subject</label>
                <input
                  type="text"
                  required
                  value={formData.subject}
                  onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                  placeholder="Brief description of your issue"
                  className="w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-clay-500"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold mb-2">Priority</label>
                <select
                  value={formData.priority}
                  onChange={(e) => setFormData({ ...formData, priority: e.target.value })}
                  className="w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-clay-500"
                >
                  <option value="LOW">Low</option>
                  <option value="MEDIUM">Medium</option>
                  <option value="HIGH">High</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-semibold mb-2">Message</label>
                <textarea
                  required
                  value={formData.message}
                  onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                  placeholder="Describe your issue in detail..."
                  rows={5}
                  className="w-full px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-clay-500"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full bg-cocoa-900 text-white py-2 rounded-lg hover:bg-clay-700 disabled:opacity-50"
              >
                {submitting ? 'Submitting...' : 'Submit Support Ticket'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Support Tickets List */}
      <div className="max-w-4xl mx-auto px-6 py-8">
        {loading ? (
          <div className="text-center py-12">
            <p className="text-cocoa-500">Loading support tickets...</p>
          </div>
        ) : errorMessage ? null : tickets.length === 0 ? (
          <div className="text-center py-12 bg-white rounded-lg shadow">
            <p className="text-cocoa-500 text-lg">No support tickets yet</p>
            <p className="text-cocoa-400 mt-2">Create one to get help from our support team</p>
          </div>
        ) : (
          <div className="space-y-4">
            {tickets.map((ticket) => (
              <div key={ticket.id} className="bg-white rounded-lg shadow p-6">
                <div className="flex items-start justify-between mb-4">
                  <div>
                    <h3 className="font-semibold text-lg">{ticket.subject}</h3>
                    {ticket.spa && (
                      <p className="text-sm text-cocoa-600 mt-1">Related to: {ticket.spa.name}</p>
                    )}
                  </div>
                  <div className="flex gap-2">
                    <span className={`text-xs px-3 py-1 rounded-full ${getStatusColor(ticket.status)}`}>
                      {ticket.status}
                    </span>
                    <span className={`text-xs px-3 py-1 rounded-full border font-semibold ${getPriorityColor(ticket.priority)}`}>
                      {ticket.priority}
                    </span>
                  </div>
                </div>

                <p className="text-cocoa-700 mb-4">{ticket.message}</p>
                {ticket.replies && <section className="rounded-2xl bg-sand-100 p-4 text-cocoa-900"><strong>Booktrx support</strong><p className="mt-2 whitespace-pre-wrap break-words">{ticket.replies}</p></section>}

                <div className="flex items-center justify-between text-sm text-cocoa-500">
                  <span>Created: {new Date(ticket.createdAt).toLocaleDateString()}</span>
                  <span>Updated: {new Date(ticket.updatedAt).toLocaleDateString()}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
