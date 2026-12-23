import { describe, expect, it, vi } from 'vitest'

import { buildCustomerExport, cancelDeletionRequest, requestAccountDeletion } from '@/modules/profile/privacy'

describe('customer privacy controls', () => {
  it('exports only allowlisted account and booking data', () => {
    const result = buildCustomerExport({
      id: 'user-1', email: 'customer@example.com', name: 'Customer', points: 2, role: 'USER', createdAt: new Date('2026-01-01T00:00:00Z'), updatedAt: new Date('2026-02-01T00:00:00Z'),
      hashedPassword: 'never-export', deletionRequestedAt: null, deletionRequestReason: null,
      BusinessMemberships: [], BookingOrders: [{ id: 'order-1', customerName: 'Customer', customerEmail: 'customer@example.com', customerPhone: '758-555-0100', status: 'CONFIRMED', currency: 'XCD', subtotalCents: 12000, paidCents: 0, dueAtAppointmentCents: 12000, createdAt: new Date('2026-03-01T00:00:00Z'), intakeResponses: { preference: 'quiet' }, sensitiveIntakeCiphertext: 'never-export', business: { name: 'Island Glow' }, Segments: [] }],
    } as any)
    expect(result.account).toMatchObject({ id: 'user-1', email: 'customer@example.com' })
    expect(JSON.stringify(result)).not.toContain('never-export')
    expect(result.bookings[0]).toMatchObject({ id: 'order-1', businessName: 'Island Glow', intakeResponses: { preference: 'quiet' } })
  })

  it('records and cancels a reversible deletion request with an audit event', async () => {
    const update = vi.fn().mockResolvedValue({ id: 'user-1' })
    const create = vi.fn().mockResolvedValue({ id: 'audit-1' })
    const db = { $transaction: (work: any) => work({ user: { update }, auditLog: { create } }) }
    const now = new Date('2026-12-23T12:00:00Z')
    await requestAccountDeletion({ actorId: 'user-1', reason: ' No longer needed ', now, db: db as any })
    expect(update).toHaveBeenCalledWith({ where: { id: 'user-1' }, data: { deletionRequestedAt: now, deletionRequestReason: 'No longer needed' } })
    expect(create).toHaveBeenCalledWith({ data: expect.objectContaining({ actorId: 'user-1', userId: 'user-1', action: 'ACCOUNT_DELETION_REQUESTED' }) })
    await cancelDeletionRequest({ actorId: 'user-1', db: db as any })
    expect(update).toHaveBeenLastCalledWith({ where: { id: 'user-1' }, data: { deletionRequestedAt: null, deletionRequestReason: null } })
  })
})
