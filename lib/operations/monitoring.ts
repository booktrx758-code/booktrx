const REDACTED_KEYS = /password|secret|token|authorization|cookie|email|phone|address|intake/i

export function redactOperationalContext(value: unknown, key = ''): unknown {
  if (REDACTED_KEYS.test(key)) return '[REDACTED]'
  if (Array.isArray(value)) return value.map((item) => redactOperationalContext(item))
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([nestedKey, nestedValue]) => [nestedKey, redactOperationalContext(nestedValue, nestedKey)]))
  }
  return value
}

export async function reportOperationalError(
  error: unknown,
  context: Record<string, unknown>,
  input: { environment?: { MONITORING_ENABLED?: string; OPERATIONS_WEBHOOK_URL?: string }; fetchImpl?: typeof fetch } = {},
) {
  const environment = input.environment ?? process.env
  const webhook = environment.OPERATIONS_WEBHOOK_URL
  if (environment.MONITORING_ENABLED !== 'true' || !webhook) return { status: 'disabled' } as const
  try {
    const response = await (input.fetchImpl ?? fetch)(webhook, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        service: 'booktrx',
        level: 'error',
        message: error instanceof Error ? error.name : 'Unknown operational error',
        context: redactOperationalContext(context),
        occurredAt: new Date().toISOString(),
      }),
      signal: AbortSignal.timeout(5_000),
    })
    return response.ok ? { status: 'sent' } as const : { status: 'failed' } as const
  } catch {
    return { status: 'failed' } as const
  }
}
