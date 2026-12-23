export async function runLaunchChecks(input: { baseUrl: string; fetchImpl?: typeof fetch }) {
  const base = new URL(input.baseUrl)
  if (base.protocol !== 'https:') throw new Error('LAUNCH_URL_MUST_USE_HTTPS')
  const fetchImpl = input.fetchImpl ?? fetch
  const request = async (url: string, init?: RequestInit) => {
    const response = await fetchImpl(url, { ...init, signal: AbortSignal.timeout(30_000) })
    if (!response.ok && response.status < 300) throw new Error(`LAUNCH_CHECK_FAILED:${new URL(url).pathname}`)
    return response
  }

  const homepage = await request(base.origin)
  if (!homepage.ok) throw new Error('LAUNCH_CHECK_FAILED:HOMEPAGE')
  const health = await request(`${base.origin}/api/health`)
  const healthBody = await health.json() as { status?: string; database?: string }
  if (healthBody.status !== 'ok' || healthBody.database !== 'reachable') throw new Error('LAUNCH_CHECK_FAILED:HEALTH')
  const signIn = await request(`${base.origin}/auth/sign-in`)
  if (!signIn.ok) throw new Error('LAUNCH_CHECK_FAILED:SIGN_IN')
  const wwwUrl = `${base.protocol}//www.${base.hostname}/`
  const redirect = await fetchImpl(wwwUrl, { redirect: 'manual', signal: AbortSignal.timeout(30_000) })
  if (![301, 302, 307, 308].includes(redirect.status) || redirect.headers.get('location') !== `${base.origin}/`) {
    throw new Error('LAUNCH_CHECK_FAILED:WWW_REDIRECT')
  }
  return { ok: true, checks: 4 } as const
}
