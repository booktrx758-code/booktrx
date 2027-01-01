'use server'

import { revalidatePath } from 'next/cache'
import { requireSuperAdmin } from '@/modules/admin/access'
import { AccountError, manageAccount } from '@/modules/admin/users'
import { requestReset } from '@/modules/identity/password-reset'
import { requestRateLimiter } from '@/lib/security/rate-limit'

export async function accountAction(_previous: { ok:boolean; message:string }, form: FormData) {
  const actor = await requireSuperAdmin()
  try {
    if (form.get('action') === 'reset') {
      if (!requestRateLimiter.consume(actor.id,{bucket:'admin-reset',limit:20,windowMs:900000}).allowed) {
        return {ok:false,message:'Too many requests. Try again in 15 minutes.'}
      }
      const sent = await requestReset({admin:actor,userId:String(form.get('id')),version:String(form.get('version'))})
      return sent ? {ok:true,message:'Reset link sent to the account email.'} :
        {ok:false,message:'Unable to send. Check that the account uses a password and try again in a few minutes.'}
    }
    await manageAccount(actor,Object.fromEntries(form))
  } catch (error) {
    const code = (error as {code?:string})?.code
    const message = error instanceof AccountError ? error.message
      : code === 'P2002' ? 'An account already uses this email.'
      : code === 'P2003' ? 'Linked records prevent deletion. Keep this account suspended.'
      : 'Could not update this account. Refresh the page and try again.'
    return {ok:false,message}
  }
  revalidatePath('/admin','layout')
  const messages: Record<string,string> = {
    create:'Account created. Search by email to find it.',
    edit:'Account updated. Existing sessions have been revoked.',
    revoke:'Signed out on all devices.',
    suspend:'Account suspended.',
    reactivate:'Access restored.',
    delete:'Unused account deleted.',
    role:'Business role updated.',
  }
  return {ok:true,message:messages[String(form.get('action'))]}
}
