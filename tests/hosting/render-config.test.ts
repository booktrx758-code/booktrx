import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

describe('Render production contract', () => {
  const source = readFileSync(resolve(process.cwd(), 'render.yaml'), 'utf8')
  it('builds, migrates, starts, and checks the correct health endpoint', () => {
    expect(source).toContain('buildCommand: npm ci && npm run build')
    expect(source).toContain('startCommand: npx prisma migrate deploy && npm start')
    expect(source).toContain('healthCheckPath: /api/health')
  })
  it('does not hard-code secrets or enable online payments', () => {
    expect(source).not.toMatch(/mysql:\/\//)
    expect(source).toContain('value: "false"')
    expect(source).toContain('sync: false')
  })
  it('pins a Node runtime supported by Next and the test toolchain', () => {
    expect(source).toContain('key: NODE_VERSION')
    expect(source).toContain('value: "22.22.0"')
  })
})
