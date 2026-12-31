import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createIntakeTemplateAction } from '@/app/business/intake/actions'

const mocks = vi.hoisted(() => ({
  requireRole: vi.fn(), findOffering: vi.fn(), updateMany: vi.fn(), create: vi.fn(),
}))
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))
vi.mock('@/modules/organizations/context', () => ({ requireWorkspaceRole: mocks.requireRole }))
vi.mock('@/lib/prisma', () => ({
  prisma: {
    serviceOffering: { findFirst: mocks.findOffering },
    $transaction: (run: (tx: unknown) => unknown) => run({ intakeTemplate: mocks }),
  },
}))

function form() {
  const data = new FormData()
  data.set('name', 'Before your visit')
  data.set('offeringId', 'massage')
  data.set('revisionOf', 'previous')
  data.set('row', '3')
  data.set('3.label', 'I have reviewed my answers')
  data.set('3.type', 'SIGNATURE')
  return data
}

describe('intake revisions', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.requireRole.mockResolvedValue({ business: { id: 'studio' } })
    mocks.findOffering.mockResolvedValue({ id: 'massage' })
  })
  it('prevents stale or cross-business edits from creating another active form', async () => {
    mocks.updateMany.mockResolvedValue({ count: 0 })
    expect(await createIntakeTemplateAction(form())).toMatch(/reload/i)
    expect(mocks.requireRole).toHaveBeenCalledWith(['OWNER', 'MANAGER'])
    expect(mocks.updateMany).toHaveBeenCalledWith({
      where: { id: 'previous', businessId: 'studio', active: true,
        Services: { some: { offeringId: 'massage' }, every: { offeringId: 'massage' } } },
      data: { active: false },
    })
    expect(mocks.create).not.toHaveBeenCalled()
  })
  it('always protects signatures in the new revision', async () => {
    mocks.updateMany.mockResolvedValue({ count: 1 })
    expect(await createIntakeTemplateAction(form())).toBeNull()
    expect(mocks.create.mock.calls[0][0].data.Questions.create[0]).toMatchObject({ type: 'SIGNATURE', sensitive: true })
  })
})
