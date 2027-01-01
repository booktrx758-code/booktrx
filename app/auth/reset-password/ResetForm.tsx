'use client'

import Link from 'next/link'
import { useActionState, useEffect, useRef } from 'react'
import { Button } from '@/components/ui/Button'
import { completeResetAction, sendResetAction } from './actions'

const field = 'mt-2 block w-full rounded-2xl border border-sand-300 bg-white px-4 py-3.5 text-base font-normal text-cocoa-950'
const label = 'block text-sm font-semibold text-cocoa-800'
const link = 'block pt-4 text-sm font-semibold text-clay-700 underline underline-offset-4'

export function RequestForm() {
  const [sent,submit,pending] = useActionState(sendResetAction,false)
  return <>
    {sent ? <p role="status" className="rounded-2xl bg-sand-100 p-5 text-cocoa-900">If this email belongs to an eligible password account, a link will arrive shortly. Check spam or try again in a few minutes. Google accounts can continue with Google.</p> :
      <form action={submit} className="space-y-5">
        <label className={label}>Email address<input type="email" className={field} required maxLength={191} name="email" autoComplete="email"/></label>
        <Button className="w-full" disabled={pending}>{pending?'Requesting…':'Send reset link'}</Button>
      </form>}
    <Link className={link} href="/auth/sign-in">Back to sign in</Link>
  </>
}

export function ResetForm() {
  const [message,submit,pending] = useActionState(completeResetAction,'')
  const token = useRef('')
  useEffect(()=>{
    const fragment = window.location.hash.slice(1)
    if (fragment) {
      token.current = fragment
      window.history.replaceState(window.history.state,'',window.location.pathname)
    }
  },[])
  return <>
    {message === 'updated' ? <p role="status">Password changed. Sign in again on your devices.</p> :
      <form action={data=>{data.set('token',token.current);submit(data)}} className="space-y-5">
        <label className={label}>New password<input className={field} type="password" minLength={12} maxLength={72} name="password" required autoComplete="new-password"/></label>
        <label className={label}>Confirm password<input className={field} type="password" minLength={12} maxLength={72} name="confirm" required autoComplete="new-password"/></label>
        {message && <p role="alert" className="text-sm text-red-800">{message}</p>}
        <Button className="w-full" disabled={pending}>{pending?'Saving…':'Change password'}</Button>
      </form>}
    {message !== 'updated' && <Link className={link} href="/auth/forgot-password">Request another link</Link>}
    <Link className={link} href="/auth/sign-in">Back to sign in</Link>
  </>
}
