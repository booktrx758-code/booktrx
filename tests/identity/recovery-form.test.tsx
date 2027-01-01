import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { ResetForm } from '@/app/auth/reset-password/ResetForm'
import { completeResetAction } from '@/app/auth/reset-password/actions'

vi.mock('@/app/auth/reset-password/actions',()=>({completeResetAction:vi.fn(),sendResetAction:vi.fn()}))

it('removes the fragment from history and sends it only with password submission', async()=>{
  window.history.replaceState(null,'','/auth/reset-password#private-value')
  vi.mocked(completeResetAction).mockResolvedValue('updated')
  render(<ResetForm/>)
  expect(window.location.hash).toBe('')
  expect(completeResetAction).not.toHaveBeenCalled()
  fireEvent.change(screen.getByLabelText('New password'), {target:{value:'long-test-password'}})
  fireEvent.change(screen.getByLabelText('Confirm password'), {target:{value:'long-test-password'}})
  fireEvent.click(screen.getByRole('button',{name:'Change password'}))
  await waitFor(()=>expect(completeResetAction).toHaveBeenCalledOnce())
  expect(vi.mocked(completeResetAction).mock.calls[0][1].get('token')).toBe('private-value')
  expect(await screen.findByRole('status')).toHaveTextContent('Password changed')
})
