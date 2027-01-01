import { beforeEach, expect, it, vi } from 'vitest'
import { accountAction } from '@/app/admin/users/actions'

const mocks = vi.hoisted(() => ({ auth:vi.fn(), manage:vi.fn(), refresh:vi.fn() }))
vi.mock('@/modules/admin/access',()=>({ requireSuperAdmin:mocks.auth }))
vi.mock('@/modules/admin/users',()=>({ manageAccount:mocks.manage, AccountError:class extends Error {} }))
vi.mock('next/cache',()=>({revalidatePath:mocks.refresh}))

const initial = {ok:false,message:''}
const data = new FormData()
data.set('action','suspend')
data.set('id','customer')
data.set('actorId','spoofed')

beforeEach(()=>vi.resetAllMocks())

it('requires an elevated session before accepting any user mutation',async ()=>{
  mocks.auth.mockRejectedValueOnce(new Error('unauthorized'))
  await expect(accountAction(initial,data)).rejects.toThrow('unauthorized')
  expect(mocks.manage).not.toHaveBeenCalled()
})

it('passes the server actor to the account service and refreshes updated admin views',async ()=>{
  const actor = {id:'verified'}
  mocks.auth.mockResolvedValueOnce(actor)
  expect(await accountAction(initial,data)).toEqual({ok:true,message:'Account suspended.'})
  expect(mocks.manage).toHaveBeenCalledWith(actor,expect.objectContaining({id:'customer'}))
  expect(mocks.refresh).toHaveBeenCalledWith('/admin','layout')
})

it('never exposes internal database errors in form messages',async ()=>{
  mocks.auth.mockResolvedValueOnce({id:'verified'})
  mocks.manage.mockRejectedValueOnce(new Error('private internal details'))
  const result = await accountAction(initial,data)
  expect(result.ok).toBe(false)
  expect(result.message).not.toContain('internal')
  expect(mocks.refresh).not.toHaveBeenCalled()
})
