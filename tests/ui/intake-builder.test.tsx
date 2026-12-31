import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { IntakeBuilder } from '@/app/business/intake/IntakeBuilder'
import { createIntakeTemplateAction } from '@/app/business/intake/actions'

vi.mock('@/app/business/intake/actions', () => ({ createIntakeTemplateAction: vi.fn().mockResolvedValue(null) }))

it('preloads a revision and duplicates it without retiring the source', async () => {
  const template = { id: 'form', name: 'Consultation', active: true, offerings: [{ id: 'a', name: 'Massage' }],
    questions: [{ label: 'Please sign', type: 'SIGNATURE', required: true, sensitive: true, options: [] }] }
  render(<IntakeBuilder offerings={template.offerings} templates={[template]} />)
  fireEvent.click(screen.getByText('Edit'))
  expect(screen.getByLabelText('Question or statement')).toHaveValue('Please sign')
  expect(screen.getByLabelText('Required')).toBeChecked()
  expect(new FormData(screen.getByText('Save new version').closest('form')!).get('revisionOf')).toBe('form')
  fireEvent.click(screen.getByText('Cancel'))
  fireEvent.click(screen.getByText('Duplicate'))
  expect(screen.getByLabelText('Template name')).toHaveValue('Consultation (copy)')
  expect(new FormData(screen.getByText('Create intake template').closest('form')!).has('revisionOf')).toBe(false)
})

it('keeps the signature and its required flag attached after deleting an earlier question', async () => {
  render(<IntakeBuilder offerings={[{ id: 'a', name: 'Massage' }]} />)
  const add = screen.getByText('Add question')
  fireEvent.click(add)
  fireEvent.click(add)
  fireEvent.change(screen.getAllByLabelText('Answer type')[2], { target: { value: 'SIGNATURE' } })
  fireEvent.click(screen.getAllByLabelText('Required')[2])
  fireEvent.click(screen.getAllByText('Remove question')[1])
  fireEvent.submit(add.closest('form')!)
  await waitFor(() => expect(createIntakeTemplateAction).toHaveBeenCalledOnce())
  const data = vi.mocked(createIntakeTemplateAction).mock.calls[0][0]
  expect(data.getAll('row')).toEqual(['0', '2'])
  expect(data.get('2.type')).toBe('SIGNATURE')
  expect(data.get('2.required')).toBe('on')
})
