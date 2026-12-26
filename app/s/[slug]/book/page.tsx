import { redirect } from 'next/navigation'
import { canonicalLegacyBookingUrl, resolveLegacyOfferingId } from '@/lib/legacy-booking'
import { prisma } from '@/lib/prisma'

export default async function BookPage({
	params,
	searchParams,
}: {
	params: Promise<{ slug: string }>
	searchParams: Promise<{ service?: string }>
}) {
	const { slug } = await params
	const query = await searchParams
	const offeringId = await resolveLegacyOfferingId(slug, query.service, async ({ slug, legacyServiceId }) => {
		const offering = await prisma.serviceOffering.findFirst({
			where: {
				business: { slug },
				active: true,
				OR: [{ legacySubserviceId: legacyServiceId }, { id: legacyServiceId }],
			},
			select: { id: true },
		})
		return offering?.id ?? null
	})
	redirect(canonicalLegacyBookingUrl(slug, offeringId))
}
