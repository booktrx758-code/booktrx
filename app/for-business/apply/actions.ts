'use server'

import { cookies } from 'next/headers'
import { selectedBusinessCookie } from '@/modules/organizations/workspace-selection'
import { redirect } from 'next/navigation'
import { requireActor } from '@/modules/identity/session'
import { submitBusinessApplication } from '@/modules/organizations/applications'
import { businessApplicationSchema } from '@/modules/organizations/application-schema'

export async function submitApplicationAction(formData: FormData) {
	const actor = await requireActor()
	const input = businessApplicationSchema.parse({
		businessName: String(formData.get('businessName') ?? ''), ownerName: String(formData.get('ownerName') ?? ''),
		email: String(formData.get('email') ?? ''), phone: String(formData.get('phone') ?? ''),
		address: String(formData.get('address') ?? ''), industry: String(formData.get('industry') ?? ''),
		serviceSummary: String(formData.get('serviceSummary') ?? ''), termsAccepted: formData.get('termsAccepted') === 'on',
	})
	const application = await submitBusinessApplication(input, actor.id)
	const cookieStore = await cookies()
	cookieStore.set(selectedBusinessCookie, application.businessId, {
		httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', maxAge: 90 * 86_400,
	})
	redirect('/business/setup')
}
