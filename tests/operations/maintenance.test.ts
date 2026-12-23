import { describe, expect, it, vi } from 'vitest'

import { maintenanceCutoffs, runMaintenance } from '@/modules/operations/maintenance'

describe('production maintenance', () => {
  it('uses conservative deterministic cutoffs', () => {
    const now = new Date('2026-12-23T15:00:00.000Z')
    expect(maintenanceCutoffs(now)).toEqual({
      expiredHoldBefore: now,
      staleLockBucketBefore: new Date('2026-12-20T00:00:00.000Z'),
    })
  })

  it('purges expired unconsumed holds, old locks, and sensitive intake sequentially', async () => {
    const events: string[] = []
    const db = {
      bookingHold: { deleteMany: vi.fn(async () => { events.push('holds'); return { count: 4 } }) },
      schedulingLock: { deleteMany: vi.fn(async () => { events.push('locks'); return { count: 7 } }) },
    }
    const purgeIntake = vi.fn(async () => { events.push('intake'); return { purged: 2, cutoff: new Date('2025-12-23T15:00:00.000Z') } })
    const now = new Date('2026-12-23T15:00:00.000Z')

    await expect(runMaintenance({ db: db as any, now, retentionDays: 365, purgeIntake })).resolves.toEqual({
      expiredHolds: 4,
      staleLocks: 7,
      sensitiveIntake: 2,
      completedAt: now,
    })
    expect(events).toEqual(['holds', 'locks', 'intake'])
    expect(db.bookingHold.deleteMany).toHaveBeenCalledWith({ where: { expiresAt: { lt: now }, consumedAt: null } })
    expect(db.schedulingLock.deleteMany).toHaveBeenCalledWith({ where: { bucketAt: { lt: new Date('2026-12-20T00:00:00.000Z') } } })
  })
})
