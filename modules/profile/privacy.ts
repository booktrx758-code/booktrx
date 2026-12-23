import { prisma } from '@/lib/prisma'

type PrivacyDb = Pick<typeof prisma, '$transaction'>

export function buildCustomerExport(user: any) {
  return {
    exportedAt: new Date().toISOString(),
    account: {
      id: user.id, email: user.email, name: user.name, points: user.points, role: user.role,
      createdAt: user.createdAt, updatedAt: user.updatedAt, deletionRequestedAt: user.deletionRequestedAt,
    },
    businessMemberships: (user.BusinessMemberships ?? []).map((membership: any) => ({
      businessName: membership.business?.name, role: membership.role, active: membership.active, createdAt: membership.createdAt,
    })),
    bookings: (user.BookingOrders ?? []).map((order: any) => ({
      id: order.id, businessName: order.business?.name, status: order.status, customerName: order.customerName,
      customerEmail: order.customerEmail, customerPhone: order.customerPhone, currency: order.currency,
      subtotalCents: order.subtotalCents, paidCents: order.paidCents, dueAtAppointmentCents: order.dueAtAppointmentCents,
      intakeResponses: order.intakeResponses, createdAt: order.createdAt,
      services: (order.Segments ?? []).map((segment: any) => ({
        serviceName: segment.offering?.name, locationName: segment.location?.name,
        startsAt: segment.startsAt, endsAt: segment.endsAt, status: segment.status, priceCents: segment.priceCents,
      })),
    })),
  }
}

function normalizedReason(reason?: string) {
  const value = reason?.trim()
  return value ? value.slice(0, 500) : null
}

export async function requestAccountDeletion(input: { actorId: string; reason?: string; now?: Date; db?: PrivacyDb }) {
  const now = input.now ?? new Date()
  return (input.db ?? prisma).$transaction(async (tx: any) => {
    const user = await tx.user.update({
      where: { id: input.actorId },
      data: { deletionRequestedAt: now, deletionRequestReason: normalizedReason(input.reason) },
    })
    await tx.auditLog.create({ data: { actorId: input.actorId, userId: input.actorId, actorRole: user.role ?? 'USER', action: 'ACCOUNT_DELETION_REQUESTED', details: { requestedAt: now.toISOString() } } })
    return user
  })
}

export async function cancelDeletionRequest(input: { actorId: string; db?: PrivacyDb }) {
  return (input.db ?? prisma).$transaction(async (tx: any) => {
    const user = await tx.user.update({ where: { id: input.actorId }, data: { deletionRequestedAt: null, deletionRequestReason: null } })
    await tx.auditLog.create({ data: { actorId: input.actorId, userId: input.actorId, actorRole: user.role ?? 'USER', action: 'ACCOUNT_DELETION_REQUEST_CANCELLED' } })
    return user
  })
}
