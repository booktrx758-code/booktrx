import { createHmac, randomInt } from 'node:crypto'
import { redirect } from 'next/navigation'
import { prisma } from '@/lib/prisma'
import { getActor } from '@/modules/identity/session'
import { sendTransactionalEmail } from '@/lib/notifications/email'
import { SignOutButton } from '@/components/auth/SignOutButton'
import { verifiedAdmin } from '@/modules/admin/policy'

async function identity() {
  const actor = await getActor()
  if (!actor) redirect('/auth/sign-in')
  if (actor.platformRole !== 'ADMIN') redirect('/profile')
  if (!actor.adminKey || !actor.email) return null
  return {userId:actor.id,sessionKey:actor.adminKey,email:actor.email}
}
function digest(key:string, code:string) {
  return createHmac('sha256',process.env.NEXTAUTH_SECRET!).update(key + ':' + code).digest('hex')
}
async function send() {
  'use server'
  const identityData = await identity()
  if (!identityData) redirect('/auth/sign-in')
  const {userId,sessionKey,email} = identityData
  const code = String(randomInt(100000,1000000))
  const sentAt = new Date()
  const created = await prisma.$transaction(async tx=>{
    await tx.$queryRaw`SELECT id FROM User WHERE id = ${userId} FOR UPDATE`
    const last = await tx.adminChallenge.findUnique({where:{userId}})
    if (last && sentAt.getTime()-last.sentAt.getTime()<60000) return false
    const data = {sessionKey,sentAt,verifiedAt:null,attempts:0,digest:digest(sessionKey,code)}
    await tx.adminChallenge.upsert({where:{userId},create:{userId,...data},update:data})
    return true
  })
  if (!created) redirect('/auth/admin-check?state=wait')
  const result = await sendTransactionalEmail({to:email,subject:'Your Booktrx admin code',text:'Your Booktrx verification code is '+code+'. It expires in 10 minutes. Do not share this code.'})
  redirect('/auth/admin-check?state='+(result.status==='sent'?'sent':'failed'))
}
async function verify(data:FormData) {
  'use server'
  const identityData = await identity()
  if (!identityData) redirect('/auth/sign-in')
  const {userId,sessionKey} = identityData
  const code = String(data.get('code')).trim()
  const criteria = { userId,sessionKey,verifiedAt:null,sentAt:{gt:new Date(Date.now()-600000)},attempts:{lt:5} }
  const ok = await prisma.$transaction(async tx=>{
    const checked = await tx.adminChallenge.updateMany({where:{...criteria,digest:digest(sessionKey,code)},data:{verifiedAt:new Date(),digest:''}})
    if (!checked.count) await tx.adminChallenge.updateMany({where:criteria,data:{attempts:{increment:1}}})
    else await tx.auditLog.create({data:{actorId:userId,actorRole:'ADMIN',action:'ADMIN_VERIFIED'}})
    return checked.count
  })
  redirect(ok?'/admin':'/auth/admin-check?state=invalid')
}
const messages:Record<string,string>={wait:'Please wait one minute between emails.',sent:'Check your inbox. Your code expires in 10 minutes.',failed:'Email delivery failed. Check your mail configuration before trying again.',invalid:'Incorrect or expired code. Request a new code after five attempts.'}
export default async function Verify({searchParams}:{searchParams:Promise<{state?:string}>}) {
  const identityData = await identity()
  if (!identityData) return <section className="mx-auto max-w-md space-y-4 p-8"><h1 className="font-display text-3xl">Sign in again</h1><p>Sign out and sign back in to verify your admin access.</p><SignOutButton/></section>
  const {userId,sessionKey,email} = identityData
  const proof = await prisma.adminChallenge.findUnique({where:{userId}})
  if (verifiedAdmin(proof,userId,sessionKey)) redirect('/admin')
  const {state} = await searchParams
  return <section className="mx-auto my-12 max-w-md space-y-5 rounded-3xl border border-sand-200 bg-white p-7 text-cocoa-950">
    <h1 className="font-display text-3xl">Verify admin access</h1>
    <p className="break-words text-sm">Send a six-digit code to {email}. Verification lasts up to eight hours in this signed-in session.</p>
    <form action={send}><button className="font-semibold text-clay-700 underline">Send verification code</button></form>
    <p role="status">{messages[state ?? ''] ?? ''}</p>
    <form action={verify}><label>Verification code<input required name="code" inputMode="numeric" maxLength={6} pattern="[0-9]{6}" autoComplete="one-time-code" className="mt-2 w-full rounded-xl border border-sand-300 p-3 tracking-widest"/></label>
    <button className="mt-4 w-full rounded-full bg-cocoa-900 p-3 font-semibold text-white">Open control centre</button></form>
    <SignOutButton/>
  </section>
}
