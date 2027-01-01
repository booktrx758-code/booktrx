'use server'

import { headers } from 'next/headers'
import { after } from 'next/server'
import { z } from 'zod'
import { clientIdentifier, requestRateLimiter } from '@/lib/security/rate-limit'
import { requestReset, finishReset } from '@/modules/identity/password-reset'

export async function sendResetAction(_previous:boolean, form:FormData) {
  const email = z.string().trim().max(191).email().toLowerCase().safeParse(form.get('email'))
  const client = clientIdentifier(await headers())
  if (email.success && requestRateLimiter.consume(client,{bucket:'reset-requests',limit:8,windowMs:900000}).allowed) {
    // The browser receives the same response before the account lookup for all valid addresses.
    after(async ()=>{
      try { await requestReset({email:email.data}) }
      catch { console.error('Password reset delivery unavailable') }
    })
  }
  return true
}

export async function completeResetAction(_previous:string,form:FormData) {
  const client = clientIdentifier(await headers())
  if (!requestRateLimiter.consume(client,{bucket:'reset-confirm',limit:10,windowMs:900000}).allowed) return 'Too many attempts. Try again in 15 minutes.'
  const password = String(form.get('password') ?? '')
  if (password.length < 12 || Buffer.byteLength(password)>72) return 'Use 12–72 characters and at most 72 bytes.'
  if (password !== form.get('confirm')) return 'Those passwords do not match.'
  try {
    if (await finishReset(String(form.get('token') ?? ''),password)) return 'updated'
    return 'This link has expired or is no longer valid. Request another link.'
  } catch {
    return 'Unable to change your password right now. Try again shortly.'
  }
}
