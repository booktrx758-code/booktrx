'use client'

import { useActionState, type ReactNode } from 'react'
import { Button } from '@/components/ui/Button'
import { accountAction } from './actions'

type Props = {
  action:'create'|'edit'|'revoke'|'suspend'|'reactivate'|'delete'|'role'|'reset'
  label:string
  account?:{ id:string; version:string }
  children?:ReactNode
}

export function AccountForm({action,label,account,children}: Props) {
  const [status,submit,pending] = useActionState(accountAction,{ok:false,message:''})
  return <form action={submit} className="min-w-0 space-y-3 text-sm">
    <input type="hidden" name="action" value={action}/>
    {account && <>
      <input type="hidden" name="id" value={account.id}/>
      <input type="hidden" name="version" value={account.version}/>
    </>}
    {children}
    <Button type="submit" disabled={pending} variant={action === 'delete' || action === 'suspend' ? 'secondary' : 'primary'}>
      {pending ? 'Saving…' : label}
    </Button>
    {status.message && <p role={status.ok ? 'status' : 'alert'} className={status.ok ? 'text-cocoa-700' : 'text-red-800'}>{status.message}</p>}
  </form>
}
