import { describe, expect, it, vi } from 'vitest'

import { runLaunchChecks } from '@/modules/operations/launch-check'

describe('public launch checks', () => {
  it('verifies homepage, database health, sign-in, and the www redirect', async () => {
    const fetchImpl = vi.fn(async (url: string) => {
      if (url.endsWith('/api/health')) return new Response(JSON.stringify({ status: 'ok', database: 'reachable' }), { status: 200 })
      if (url.startsWith('https://www.')) return new Response(null, { status: 301, headers: { location: 'https://booktrx.com/' } })
      return new Response('ok', { status: 200 })
    }) as any
    await expect(runLaunchChecks({ baseUrl: 'https://booktrx.com', fetchImpl })).resolves.toEqual({ ok: true, checks: 4 })
  })
  it('rejects non-HTTPS targets and unhealthy databases', async () => {
    await expect(runLaunchChecks({ baseUrl: 'http://booktrx.com', fetchImpl: vi.fn() as any })).rejects.toThrow('LAUNCH_URL_MUST_USE_HTTPS')
    await expect(runLaunchChecks({ baseUrl: 'https://booktrx.com', fetchImpl: vi.fn().mockResolvedValue(new Response('{}', { status: 503 })) as any })).rejects.toThrow('LAUNCH_CHECK_FAILED')
  })
})
