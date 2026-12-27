import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { validateProductionEnvironment } from '@/lib/environment'

describe('production environment validation', () => {
  const valid = {
    NODE_ENV: 'production',
    DATABASE_URL: 'mysql://user:secret@db.example.com:3306/booktrix',
    NEXTAUTH_URL: 'https://staging.booktrix.com',
    NEXTAUTH_SECRET: 'a-high-entropy-secret-with-at-least-32-characters',
    GUEST_ACCESS_SECRET: 'guest-access-secret-with-32-random-characters',
    INTAKE_ENCRYPTION_SECRET: 'intake-encryption-secret-with-32-random-chars',
  }

  it('accepts a secure production environment', () => {
    expect(() => validateProductionEnvironment(valid)).not.toThrow()
  })

  it.each(['DATABASE_URL', 'NEXTAUTH_URL', 'NEXTAUTH_SECRET', 'GUEST_ACCESS_SECRET', 'INTAKE_ENCRYPTION_SECRET'] as const)('rejects a missing %s', (key) => {
    expect(() => validateProductionEnvironment({ ...valid, [key]: '' })).toThrow(key)
  })

  it('requires HTTPS and a high-entropy auth secret in production', () => {
    expect(() => validateProductionEnvironment({ ...valid, NEXTAUTH_URL: 'http://booktrix.example.com' })).toThrow('NEXTAUTH_URL')
    expect(() => validateProductionEnvironment({ ...valid, NEXTAUTH_SECRET: 'password123' })).toThrow('NEXTAUTH_SECRET')
  })

  it('requires a structurally valid MySQL database URL', () => {
    expect(() => validateProductionEnvironment({ ...valid, DATABASE_URL: 'not-a-url' })).toThrow('DATABASE_URL')
    expect(() => validateProductionEnvironment({ ...valid, DATABASE_URL: 'postgresql://db.example.com/booktrix' })).toThrow('DATABASE_URL')
    expect(() => validateProductionEnvironment({ ...valid, DATABASE_URL: 'mysql://db.example.com' })).toThrow('DATABASE_URL')
    expect(() => validateProductionEnvironment({ ...valid, DATABASE_URL: 'mysql://USER:PASSWORD@HOST:3306/DATABASE' })).toThrow('DATABASE_URL')
  })

  it('requires NEXTAUTH_URL to be a canonical origin without credentials, query, hash, or path', () => {
    expect(() => validateProductionEnvironment({ ...valid, NEXTAUTH_URL: 'https://user:pass@booktrix.example.com' })).toThrow('NEXTAUTH_URL')
    expect(() => validateProductionEnvironment({ ...valid, NEXTAUTH_URL: 'https://booktrix.example.com/path?mode=test#fragment' })).toThrow('NEXTAUTH_URL')
  })

  it('rejects known placeholder and low-diversity authentication secrets', () => {
    expect(() => validateProductionEnvironment({ ...valid, NEXTAUTH_SECRET: 'replace-with-at-least-32-random-characters' })).toThrow('NEXTAUTH_SECRET')
    expect(() => validateProductionEnvironment({ ...valid, NEXTAUTH_SECRET: 'a'.repeat(32) })).toThrow('NEXTAUTH_SECRET')
  })

  it.each(['GUEST_ACCESS_SECRET', 'INTAKE_ENCRYPTION_SECRET'] as const)('requires an independent high-entropy %s', (key) => {
    expect(() => validateProductionEnvironment({ ...valid, [key]: 'too-short' })).toThrow(key)
    expect(() => validateProductionEnvironment({ ...valid, [key]: valid.NEXTAUTH_SECRET })).toThrow(key)
  })

  it('does not impose production-only requirements during local development', () => {
    expect(() => validateProductionEnvironment({ NODE_ENV: 'development' })).not.toThrow()
  })

  it('requires complete optional integration settings when either integration is enabled', () => {
    expect(() => validateProductionEnvironment({ ...valid, EMAIL_ENABLED: 'true' })).toThrow('RESEND_API_KEY')
    expect(() => validateProductionEnvironment({ ...valid, EMAIL_ENABLED: 'true', RESEND_API_KEY: 're_test', EMAIL_FROM: 'invalid' })).toThrow('EMAIL_FROM')
    expect(() => validateProductionEnvironment({ ...valid, MONITORING_ENABLED: 'true', OPERATIONS_WEBHOOK_URL: 'http://monitor.example.com' })).toThrow('OPERATIONS_WEBHOOK_URL')
  })

  it('accepts Sentry-only monitoring and rejects a malformed Sentry DSN', () => {
    expect(() => validateProductionEnvironment({ ...valid, MONITORING_ENABLED: 'true', SENTRY_DSN: 'https://public@sentry.example.com/1' })).not.toThrow()
    expect(() => validateProductionEnvironment({ ...valid, MONITORING_ENABLED: 'true', SENTRY_DSN: 'not-a-url' })).toThrow('SENTRY_DSN')
  })

  it('runs the validator before the production server starts', () => {
    const packageJson = JSON.parse(readFileSync(resolve(process.cwd(), 'package.json'), 'utf8'))
    expect(packageJson.scripts.prestart).toBe('node scripts/validate-production-env.js')
  })
})
