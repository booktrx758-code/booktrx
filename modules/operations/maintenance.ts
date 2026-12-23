import { prisma } from '@/lib/prisma'
import { purgeExpiredSensitiveIntake } from '@/modules/intake/retention'

const DAY_MS = 86_400_000

type MaintenanceDb = Pick<typeof prisma, 'bookingHold' | 'schedulingLock'>

export function maintenanceCutoffs(now: Date) {
  const utcDay = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
  return {
    expiredHoldBefore: now,
    staleLockBucketBefore: new Date(utcDay - 3 * DAY_MS),
  }
}

export async function runMaintenance(input: {
  now?: Date
  retentionDays?: number
  db?: MaintenanceDb
  purgeIntake?: typeof purgeExpiredSensitiveIntake
} = {}) {
  const now = input.now ?? new Date()
  const db = input.db ?? prisma
  const cutoffs = maintenanceCutoffs(now)

  const holds = await db.bookingHold.deleteMany({
    where: { expiresAt: { lt: cutoffs.expiredHoldBefore }, consumedAt: null },
  })
  const locks = await db.schedulingLock.deleteMany({
    where: { bucketAt: { lt: cutoffs.staleLockBucketBefore } },
  })
  const intake = await (input.purgeIntake ?? purgeExpiredSensitiveIntake)({
    now,
    retentionDays: input.retentionDays ?? 365,
    db: db as typeof prisma,
  })

  return {
    expiredHolds: holds.count,
    staleLocks: locks.count,
    sensitiveIntake: intake.purged,
    completedAt: now,
  }
}
