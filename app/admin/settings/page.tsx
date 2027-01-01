import Link from 'next/link'
import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { prisma } from '@/lib/prisma'
import { requireSuperAdmin } from '@/modules/admin/access'
import { parseSettings,platformSettings } from '@/modules/admin/settings'

async function save(form:FormData) {
  'use server'
  const actor=await requireSuperAdmin()
  let data
  try { data=parseSettings(String(form.get('days')),String(form.get('categories')??'')) }
  catch {redirect('/admin/settings?result=invalid')}
  await prisma.$transaction([
    prisma.platformSettings.upsert({where:{id:'platform'},create:{id:'platform',...data},update:data}),
    prisma.auditLog.create({data:{actorId:actor.id,actorRole:'ADMIN',action:'PLATFORM_SETTINGS_UPDATED',details:data}}),
  ])
  revalidatePath('/')
  revalidatePath('/for-business')
  redirect('/admin/settings?result=saved')
}

export default async function Settings({searchParams}:{searchParams:Promise<{result?:string}>}) {
  await requireSuperAdmin()
  const settings=await platformSettings()
  const {result}=await searchParams
  return <section className="max-w-3xl space-y-5">
    <h1 className="font-display text-4xl">Platform settings</h1>
    {result&&<p role="status">{result==='saved'?'Settings saved.':'Check trial length and category limits.'}</p>}
    <form action={save} className="space-y-6 rounded-3xl border border-sand-200 bg-white p-6">
      <label className="block font-semibold">New business trials (days)<input type="number" required defaultValue={settings.days} name="days" min={1} max={90} className="my-2 block rounded-xl border border-sand-300 p-3"/><span className="text-sm font-normal">1–90 days. Existing trials keep their current end date.</span></label>
      <label className="block font-semibold">Homepage search shortcuts<textarea name="categories" rows={7} required className="my-2 block w-full rounded-xl border border-sand-300 p-3 font-normal" defaultValue={settings.categories.join('\n')}/><span className="text-sm font-normal">Up to 12 search terms, one per line, 60 characters each.</span></label>
      <button className="rounded-full bg-cocoa-900 px-5 py-3 font-semibold text-white">Save settings</button>
    </form>
    <p>Set prices in <Link className="underline" href="/admin/finance">Finance</Link> and feature storefronts in <Link className="underline" href="/admin/businesses">Businesses</Link>.</p>
  </section>
}
