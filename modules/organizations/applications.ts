import { platformSettings } from '@/modules/admin/settings'
import { prisma } from '@/lib/prisma'
import { requirePlatformAdmin } from './access'
import { businessApplicationSchema, type BusinessApplicationInput } from './application-schema'
import { createOrganizationAudit } from './audit'
import { trialWindow } from './trial'

function applicationSlug(name: string, applicantId: string) {
	const base = name.slice(0, 100).toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')
	return `${base || 'business'}-${applicantId.slice(-6).toLowerCase()}`
}

export async function submitBusinessApplication(raw: BusinessApplicationInput, applicantId: string) {
	const input = businessApplicationSchema.parse(raw)
	return prisma.$transaction(async (tx) => {
		// Serialize concurrent submissions, including double-clicks from separate tabs.
		await tx.$queryRaw`SELECT id FROM User WHERE id = ${applicantId} FOR UPDATE`
		const existing = await tx.businessApplication.findFirst({
			where: { applicantId, status: { in: ['SUBMITTED', 'UNDER_REVIEW', 'APPROVED'] } },
		})
		if (existing) return existing
		const business = await tx.business.create({
			data: {
				name: input.businessName, slug: applicationSlug(input.businessName, crypto.randomUUID()), status: 'UNDER_REVIEW',
				description: input.serviceSummary, phone: input.phone, email: input.email,
				Policy: { create: {} },
				Locations: { create: { name: input.businessName, slug: 'main', address: input.address, phone: input.phone, email: input.email } },
			},
		})
		await tx.businessMembership.create({ data: { businessId: business.id, userId: applicantId, role: 'OWNER' } })
		await tx.businessSetup.create({ data: { businessId: business.id, profileComplete: true, firstLocationComplete: true, policiesAccepted: true } })
		const application = await tx.businessApplication.create({
			data: {
				businessId: business.id, applicantId, status: 'SUBMITTED', ownerName: input.ownerName,
				email: input.email, phone: input.phone, address: input.address, industry: input.industry,
				serviceSummary: input.serviceSummary, submittedAt: new Date(),
			},
		})
		await createOrganizationAudit(tx, {
			businessId: business.id, actorId: applicantId, actorRole: 'USER', action: 'BUSINESS_APPLICATION_SUBMITTED',
		})
		return application
	})
}

export async function reviewBusinessApplication(input: { applicationId: string; decision: 'APPROVED' | 'REJECTED'; note: string }) {
	const admin = await requirePlatformAdmin()
	return prisma.$transaction(async (tx) => {
		await tx.$queryRaw`SELECT id FROM BusinessApplication WHERE id = ${input.applicationId} FOR UPDATE`
		const application = await tx.businessApplication.findUniqueOrThrow({ where: { id: input.applicationId } })
		if (!['SUBMITTED', 'UNDER_REVIEW'].includes(application.status)) {
			throw Object.assign(new Error('Application has already been decided'), { code: 'APPLICATION_ALREADY_DECIDED' })
		}
		const applicationUpdate = await tx.businessApplication.update({
			where: { id: input.applicationId },
			data: { status: input.decision, decisionNote: input.note.trim(), reviewerId: admin.id, reviewedAt: new Date() },
		})
		const business = await tx.business.update({
			where: { id: application.businessId, status: 'UNDER_REVIEW' },
			data: input.decision === 'APPROVED' ? { status: 'SETUP', ...trialWindow(applicationUpdate.reviewedAt!, (await platformSettings(tx)).days) } : { status: 'REJECTED' },
		})
		const audit = await createOrganizationAudit(tx, {
			businessId: business.id, actorId: admin.id, actorRole: admin.platformRole,
			action: `BUSINESS_APPLICATION_${input.decision}`, details: { applicationId: application.id, note: input.note.trim() },
		})
		return { application: applicationUpdate, business, audit }
	})
}
