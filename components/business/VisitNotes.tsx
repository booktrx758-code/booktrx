import { revalidatePath } from 'next/cache'
import { prisma } from '@/lib/prisma'
import { requireWorkspaceRole } from '@/modules/organizations/context'
import { encryptSensitiveIntake, decryptSensitiveIntake } from '@/modules/intake/encryption'

async function access(orderId: string, write = false) {
  const { business, actor, membership, availableLocations } = await requireWorkspaceRole(write ? ['OWNER','MANAGER'] : ['OWNER','MANAGER','STAFF'])
  const order = await prisma.bookingOrder.findFirst({
    where: { id: orderId, businessId: business.id, Segments: { some: {}, every: {
      locationId: { in: availableLocations.map(location => location.id) },
      ...(membership.role === 'STAFF' ? { membershipId: membership.id } : {}),
    } } }, select: { id: true },
  })
  if (!order) return null
  return { businessId: business.id, actorId: actor.id, editable: membership.role !== 'STAFF' }
}

async function saveNote(orderId: string, data: FormData) {
  'use server'
  const scope = await access(orderId, true)
  const preference = String(data.get('preference') ?? '').trim()
  const treatment = String(data.get('treatment') ?? '').trim()
  if (!scope || (!preference && !treatment) || preference.length > 500 || treatment.length > 2000) return
  const secret = process.env.INTAKE_ENCRYPTION_SECRET ?? process.env.NEXTAUTH_SECRET ?? ''
  await prisma.visitNote.create({ data: { orderId, authorId: scope.actorId, ...encryptSensitiveIntake({ preference, treatment }, secret) } })
  revalidatePath('/business/bookings/' + orderId)
}

export async function VisitNotes({ orderId }: { orderId: string }) {
  const scope = await access(orderId)
  if (!scope) return null
  const secret = process.env.INTAKE_ENCRYPTION_SECRET ?? process.env.NEXTAUTH_SECRET ?? ''
  if (secret.length < 16) return <p>Private notes require an encryption key.</p>
  const notes = await prisma.visitNote.findMany({ where: { orderId }, orderBy: { createdAt: 'desc' } })
  if (notes.length) await prisma.sensitiveIntakeAccessAudit.create({data:{businessId:scope.businessId,orderId,actorUserId:scope.actorId,accessType:'VIEW'}})
  return <section className="space-y-4 rounded-3xl border border-sand-200 bg-white p-5 print:hidden">
    <h2 className="font-display text-3xl">Private visit notes</h2>
    <p className="text-sm text-cocoa-600">Visible to authorized managers, the owner and staff assigned to the entire visit.</p>
    {notes.map(note => {
      let content
      try { content = decryptSensitiveIntake(note, secret) } catch { return <p key={note.id}>This entry could not be opened.</p> }
      return <article key={note.id} className="space-y-2 whitespace-pre-wrap break-words rounded-2xl bg-cream-100 p-4 text-sm">
        <time className="text-xs font-semibold text-clay-700">{note.createdAt.toLocaleString('en-LC',{timeZone:'America/St_Lucia'})}</time>
        {Boolean(content.preference) && <p><strong>Preferences · </strong>{String(content.preference)}</p>}
        {Boolean(content.treatment) && <p>{String(content.treatment)}</p>}
      </article>
    })}
    {scope.editable && <form action={saveNote.bind(null,orderId)} className="space-y-3 text-sm font-semibold">
      <label className="block">Preferences<input name="preference" maxLength={500} className="mt-2 block w-full rounded-xl border border-sand-300 p-3 font-normal" /></label>
      <label className="block">Treatment notes<textarea name="treatment" rows={3} maxLength={2000} className="mt-2 block w-full rounded-xl border border-sand-300 p-3 font-normal" /></label>
      <button className="rounded-full bg-cocoa-900 px-5 py-3 text-white">Add private note</button>
    </form>}
  </section>
}
