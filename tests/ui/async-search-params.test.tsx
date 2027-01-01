import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  searchMarketplace: vi.fn(),
  requireWorkspaceRole: vi.fn(),
  listManagedSegments: vi.fn(),
  loadFinanceLedger: vi.fn(),
  offerings: vi.fn(),
  invoices: vi.fn().mockResolvedValue([]),
  memberships: vi.fn(),
}))

vi.mock('@/modules/marketplace/search', () => ({ searchMarketplace: mocks.searchMarketplace }))
vi.mock('@/modules/organizations/context', () => ({ requireWorkspaceRole: mocks.requireWorkspaceRole }))
vi.mock('@/modules/bookings/management', () => ({ listManagedSegments: mocks.listManagedSegments }))
vi.mock('@/modules/finance/ledger', () => ({ loadFinanceLedger: mocks.loadFinanceLedger }))
vi.mock('@/lib/prisma', () => ({
  prisma: {
    platformInvoice: { findMany: mocks.invoices },
    serviceOffering: { findMany: mocks.offerings },
    businessMembership: { findMany: mocks.memberships },
  },
}))

describe('Next 16 async search parameters', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.searchMarketplace.mockResolvedValue([])
    mocks.requireWorkspaceRole.mockResolvedValue({
      actor: { id: 'actor-1' },
      business: { id: 'business-1' },
      membership: { role: 'OWNER' },
      activeLocation: null,
      availableLocations: [{ id: 'location-1', name: 'Castries' }],
    })
    mocks.listManagedSegments.mockResolvedValue([])
    mocks.offerings.mockResolvedValue([])
    mocks.memberships.mockResolvedValue([])
    mocks.loadFinanceLedger.mockResolvedValue({ summary: {}, filters: {}, rows: [], locations: [], pagination: {} })
  })

  it('passes resolved marketplace filters to search', async () => {
    const { default: SearchPage } = await import('@/app/search/page')
    await SearchPage({ searchParams: Promise.resolve({ q: 'massage', district: 'Castries' }) })
    expect(mocks.searchMarketplace).toHaveBeenCalledWith(expect.objectContaining({ query: 'massage', district: 'Castries' }))
  })

  it('passes resolved calendar filters to booking lookup', async () => {
    const { default: CalendarPage } = await import('@/app/business/calendar/page')
    await CalendarPage({ searchParams: Promise.resolve({ location: 'location-1', date: '2026-12-27', staff: 'staff-1', service: 'service-1', status: 'CONFIRMED' }) })
    expect(mocks.listManagedSegments).toHaveBeenCalledWith(expect.objectContaining({ locationId: 'location-1', membershipId: 'staff-1', offeringId: 'service-1', status: 'CONFIRMED' }))
  })

  it('keeps platform invoices out of location-scoped accounts views',async()=>{
    mocks.requireWorkspaceRole.mockResolvedValueOnce({actor:{id:'accounts'},membership:{role:'ACCOUNTS'},business:{id:'business-1'}})
    const { default: FinancePage } = await import('@/app/business/finance/page')
    await FinancePage({searchParams:Promise.resolve({})})
    expect(mocks.invoices).not.toHaveBeenCalled()
  })

  it('passes resolved finance filters and pagination to the ledger', async () => {
    const { default: FinancePage } = await import('@/app/business/finance/page')
    await FinancePage({ searchParams: Promise.resolve({ fromDate: '2026-12-01', locationId: 'location-1', page: '3' }) })
    expect(mocks.invoices).toHaveBeenCalledWith(expect.objectContaining({where:{businessId:'business-1'}}))
    expect(mocks.loadFinanceLedger).toHaveBeenCalledWith({
      actorId: 'actor-1',
      rawFilters: expect.objectContaining({ fromDate: '2026-12-01', locationId: 'location-1', page: '3' }),
    })
  })
})
