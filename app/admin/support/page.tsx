import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { prisma } from '@/lib/prisma'
import { requireSuperAdmin } from '@/modules/admin/access'

const states=['OPEN','IN_PROGRESS','RESOLVED','CLOSED'] as const
async function update(data:FormData) {
  'use server'
  const actor=await requireSuperAdmin()
  const id=String(data.get('id'))
  const status=states.find(state=>state===data.get('status'))
  const replies=String(data.get('reply')??'').trim()
  const updatedAt=new Date(String(data.get('version')))
  if (!status || replies.length>191 || !Number.isFinite(updatedAt.getTime())) redirect('/admin/support?result=invalid')
  const saved=await prisma.$transaction(async tx=>{
    const result=await tx.supportTicket.updateMany({where:{id,updatedAt,spaId:null},data:{status,replies:replies||null}})
    if (result.count) await tx.auditLog.create({data:{actorId:actor.id,actorRole:'ADMIN',action:'SUPPORT_UPDATED',details:{ticketId:id,status}}})
    return result.count
  })
  revalidatePath('/support')
  redirect('/admin/support?result='+(saved?'saved':'changed'))
}

export default async function Support({searchParams}:{searchParams:Promise<{status?:string;result?:string;page?:string}>}) {
  await requireSuperAdmin()
  const query=await searchParams
  const status=states.find(state=>state===query.status)
  const page=Math.min(100000,Math.max(1,Math.floor(Number(query.page)||1)))
  const tickets=await prisma.supportTicket.findMany({where:{spaId:null,status:status??{in:['OPEN','IN_PROGRESS']}},orderBy:[{createdAt:'desc'},{id:'desc'}],include:{user:{select:{name:true,email:true}}},skip:(page-1)*20,take:21})
  return <section className="space-y-6">
    <h1 className="font-display text-4xl">Support inbox</h1>
    <nav className="flex flex-wrap gap-2">{['',...states].map(value=><a className={'rounded-full px-4 py-2 text-sm font-semibold '+((status??'')===value?'bg-cocoa-900 text-white':'bg-white')} href={'?status='+value} key={value}>{value.replaceAll('_',' ')||'Needs attention'}</a>)}</nav>
    {query.result && <p role="status">{query.result==='saved'?'Ticket updated.':'Update failed. Check the latest ticket and try again.'}</p>}
    {!tickets.length && <p className="rounded-2xl border border-sand-200 bg-white p-6">No tickets in this queue.</p>}
    {tickets.slice(0,20).map(ticket=><article key={ticket.id} className="space-y-3 break-words rounded-3xl border border-sand-200 bg-white p-6">
      <p className="text-xs font-semibold text-clay-700">{ticket.user.email} · {ticket.createdAt.toLocaleDateString('en-LC',{timeZone:'America/St_Lucia'})} · {ticket.priority}</p>
      <h2 className="font-display text-2xl">{ticket.subject}</h2><p className="whitespace-pre-wrap">{ticket.message}</p>
      <form className="space-y-4 text-sm" action={update}>
        <input type="hidden" name="id" value={ticket.id}/><input type="hidden" name="version" value={ticket.updatedAt.toISOString()}/>
        <label className="block">Latest response visible on the customer’s support page<textarea maxLength={191} name="reply" defaultValue={ticket.replies??''} className="mt-1 w-full rounded-xl border border-sand-300 p-3"/></label>
        <select name="status" aria-label="Status" className="mr-3 rounded-xl border border-sand-300 p-3" defaultValue={ticket.status}>{states.map(state=><option key={state} value={state}>{state.replaceAll('_',' ')}</option>)}</select>
        <button className="rounded-full bg-cocoa-900 px-5 py-3 font-semibold text-white">Save response</button>
      </form>
    </article>)}
    <div className="flex gap-5">{page>1&&<a href={'?status='+(status??'')+'&page='+(page-1)}>← Previous</a>}{tickets.length>20&&<a href={'?status='+(status??'')+'&page='+(page+1)}>Next →</a>}</div>
  </section>
}
