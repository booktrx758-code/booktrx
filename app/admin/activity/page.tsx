import { prisma } from '@/lib/prisma'
import { requireSuperAdmin } from '@/modules/admin/access'

export default async function Activity({searchParams}:{searchParams:Promise<{q?:string;page?:string}>}) {
  await requireSuperAdmin()
  const query=await searchParams
  const q=String(query.q??'').slice(0,100).trim()
  const page=Math.min(100000,Math.max(1,Math.floor(Number(query.page)||1)))
  const rows=await prisma.auditLog.findMany({where:{actorRole:'ADMIN',action:{contains:q}},orderBy:[{createdAt:'desc'},{id:'desc'}],take:41,skip:(page-1)*40})
  const actors=await prisma.user.findMany({where:{id:{in:rows.flatMap(row=>row.actorId?[row.actorId]:[])}},select:{id:true,email:true}})
  return <section className="space-y-5"><h1 className="font-display text-4xl">Admin activity</h1>
    <form className="flex gap-2"><input type="search" name="q" defaultValue={q} placeholder="Filter by action" aria-label="Filter by action" className="min-w-0 rounded-xl border border-sand-300 p-3"/><button className="rounded-full bg-cocoa-900 px-5 text-white">Filter</button></form>
    <ol className="divide-y divide-sand-200 rounded-3xl border border-sand-200 bg-white px-5">
      {!rows.length&&<li className="py-6">No matching activity.</li>}
      {rows.slice(0,40).map(row=>{
        const detail=row.details as Record<string,unknown>|null
        const target=[row.userId,detail?.businessId,detail?.ticketId,detail?.invoiceId].filter(value=>typeof value==='string').join(' · ')
        return <li key={row.id} className="flex flex-wrap justify-between gap-2 break-all py-4 text-sm">
          <div><strong className="capitalize">{row.action.toLowerCase().replaceAll('_',' ')}</strong><p>{actors.find(actor=>actor.id===row.actorId)?.email??row.actorId??'System operator'}</p>
          {target&&<p className="text-xs text-cocoa-600">Record · {target}</p>}</div>
          <time className="text-cocoa-600">{row.createdAt.toLocaleString('en-LC',{timeZone:'America/St_Lucia'})}</time>
        </li>
      })}
    </ol>
    <div className="flex gap-4">{page>1&&<a href={'?q='+encodeURIComponent(q)+'&page='+(page-1)}>← Previous</a>}{rows.length>40&&<a href={'?q='+encodeURIComponent(q)+'&page='+(page+1)}>Next →</a>}</div>
  </section>
}
