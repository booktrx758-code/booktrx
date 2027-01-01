import { prisma } from '@/lib/prisma'
import { bookableBusiness } from '@/modules/organizations/trial'

import type { PublishedOfferingFilters } from './types'

export function listPublishedOfferings(filters: PublishedOfferingFilters = {}) {
  const query = filters.query?.trim()
  return prisma.serviceOffering.findMany({
    where: {
      active: true,
      business: bookableBusiness(),
      category: filters.category,
      priceCents: {
        gte: filters.minimumPriceCents,
        lte: filters.maximumPriceCents,
      },
      OR: query
        ? [
            { name: { contains: query } },
            { category: { contains: query } },
            { business: { name: { contains: query } } },
          ]
        : undefined,
      Locations: {
        some: {
          active: true,
          locationId: filters.locationId,
          location: { isActive: true },
        },
      },
    },
    include: {
      business: { select: { id: true, featured:true, name: true, slug: true, status: true, coverImageUrl: true } },
      Locations: {
        where: { active: true, location: { isActive: true } },
        include: { location: true },
      },
    },
    orderBy: [...(filters.featuredFirst?[{business:{featured:'desc' as const}}]:[]),{ business: { name: 'asc' } }, { name: 'asc' }],
    take: Math.min(filters.take ?? 24, 50),
    skip: filters.skip ?? 0,
  })
}
