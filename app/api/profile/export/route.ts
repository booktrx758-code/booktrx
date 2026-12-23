import { NextResponse } from 'next/server'

import { prisma } from '@/lib/prisma'
import { requireActor } from '@/modules/identity/session'
import { buildCustomerExport } from '@/modules/profile/privacy'

export async function GET() {
  try {
    const actor = await requireActor()
    const user = await prisma.user.findUnique({
      where: { id: actor.id },
      include: {
        BusinessMemberships: { include: { business: { select: { name: true } } } },
        BookingOrders: { include: { business: { select: { name: true } }, Segments: { include: { offering: { select: { name: true } }, location: { select: { name: true } } } } } },
      },
    })
    if (!user) return NextResponse.json({ error: 'ACCOUNT_NOT_FOUND' }, { status: 404 })
    return NextResponse.json(buildCustomerExport(user), {
      headers: { 'Cache-Control': 'no-store', 'Content-Disposition': 'attachment; filename="booktrx-account-data.json"' },
    })
  } catch {
    return NextResponse.json({ error: 'AUTHENTICATION_REQUIRED' }, { status: 401 })
  }
}
