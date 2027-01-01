import { prisma } from '@/lib/prisma'
import { bookableBusiness, bookingAccess } from '@/modules/organizations/trial'

export function getPublishedStorefront(slug: string) {
  return prisma.business.findFirst({
    where: { slug, ...bookableBusiness() },
    include: {
      Policy: true,
      Locations: { where: { isActive: true }, orderBy: { name: 'asc' } },
      ServiceOfferings: {
        where: { active: true, Locations: { some: { active: true, location: { isActive: true } } } },
        include: { Qualifications: { where: { active: true, membership:{active:true,user:{suspendedAt:null}} }, include: { membership: { include: { user: true } } } }, IntakeTemplates: { include: { template: { include: { Questions: { orderBy: { sortOrder: 'asc' } } } } } } },
        orderBy: [{ category: 'asc' }, { name: 'asc' }],
      },
    },
  })
}

export async function getCurrentStorefrontSlug(previousSlug: string) {
  const redirect = await prisma.storefrontSlugRedirect.findUnique({ where: { oldSlug: previousSlug }, include: { business: { select: { slug: true, status: true, trialEndsAt: true, subscriptionEndsAt: true } } } })
  return redirect?.business.status === 'PUBLISHED' && bookingAccess(redirect.business) !== 'expired' ? redirect.business.slug : null
}
