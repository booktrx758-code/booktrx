import { prisma } from '@/lib/prisma'
import { requireWorkspaceRole } from '@/modules/organizations/context'
import { IntakeBuilder } from './IntakeBuilder'

export const dynamic = 'force-dynamic'

export default async function IntakeFormsPage() {
  const context = await requireWorkspaceRole(['OWNER', 'MANAGER'])
  const [templates, offerings] = await Promise.all([
    prisma.intakeTemplate.findMany({ where: { businessId: context.business.id }, include: { Questions: { orderBy: { sortOrder: 'asc' } }, Services: { include: { offering: true } } }, orderBy: { createdAt: 'desc' } }),
    prisma.serviceOffering.findMany({ where: { businessId: context.business.id, active: true }, orderBy: { name: 'asc' } }),
  ])
  return <div className="space-y-8">
    <header>
      <p className="text-xs font-bold uppercase tracking-[.18em] text-clay-600">Customer preparation</p>
      <h1 className="mt-2 font-display text-4xl text-cocoa-950">Intake forms</h1>
      <p className="mt-2 text-cocoa-600">Prepare customers for their visit. Sensitive answers and signatures require consent and are encrypted.</p>
    </header>
    <IntakeBuilder offerings={offerings.map(({ id, name }) => ({ id, name }))}
      templates={templates.map(template => ({
        id: template.id, name: template.name, active: template.active,
        offerings: template.Services.map(({ offering }) => ({ id: offering.id, name: offering.name })),
        questions: template.Questions.map(({ label, type, required, sensitive, options }) => ({
          label, type, required, sensitive, options: Array.isArray(options) ? options.map(String) : [],
        })),
      }))} />
  </div>
}
