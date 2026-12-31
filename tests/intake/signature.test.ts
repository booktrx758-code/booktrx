import { expect, it } from 'vitest'
import { validAnswer } from '@/modules/intake/validate'
import { buildIntakeSubmission } from '@/modules/intake/snapshot'
import { decryptSensitiveIntake } from '@/modules/intake/encryption'

const signature = { id: 's', type: 'SIGNATURE', label: 'Agree', required: true, options: null, sensitive: true }
it('checks the ink format, bounds and meaningful strokes before storing a drawing', () => {
  for (const invalid of ['ink:', 'ink:12,3', 'ink:1,2 1,2', 'ink:0,0 401,170', 'ink:0,0 1,200', 'ink:<svg/>']) {
    expect(validAnswer(signature, invalid)).toBe(false)
  }
  const ink = 'ink:14,22 76,39 90,10;81,20 52,50'
  const input = { questions: [signature], answers: { s: ink }, secret: 'local-test-crypto-secret', sensitiveConsent: false }
  expect(() => buildIntakeSubmission(input)).toThrow('INTAKE_CONSENT_REQUIRED')
  const saved = buildIntakeSubmission({ ...input, sensitiveConsent: true })
  expect(saved.responses).toEqual({})
  expect(decryptSensitiveIntake(saved.sensitive!, input.secret)).toEqual({ s: ink })
})
