import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import PrivacyPage from '@/app/legal/privacy/page'
import TermsPage from '@/app/legal/terms/page'
import CancellationPage from '@/app/legal/cancellation/page'
import RefundsPage from '@/app/legal/refunds/page'

describe('public legal drafts', () => {
  it.each([
    [PrivacyPage, 'Privacy Policy'], [TermsPage, 'Terms of Service'], [CancellationPage, 'Cancellation Policy'], [RefundsPage, 'Refund Policy'],
  ])('renders %s as a clearly identified reviewable policy', (Page, heading) => {
    render(<Page />)
    expect(screen.getByRole('heading', { name: heading })).toBeInTheDocument()
    expect(screen.getByText(/Last updated:/)).toBeInTheDocument()
    expect(screen.getByText(/legal review/i)).toBeInTheDocument()
  })
})
