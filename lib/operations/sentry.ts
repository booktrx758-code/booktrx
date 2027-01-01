type SentryEnvironment = Record<string, string | undefined>

type SentryEventLike = {
  request?: { url?: string; query_string?: unknown }
  transaction?: string
  breadcrumbs?: Array<{ message?: string; data?: Record<string, unknown> }>
  spans?: Array<{ description?: string; data?: Record<string, unknown> }>
}

export function redactSentryUrl(value: string) {
  const absolute = /^[a-z][a-z\d+.-]*:\/\//i.test(value)
  const url = new URL(value, 'https://booktrx.invalid')
  url.pathname = url.pathname
    .replace(/(\/guest\/bookings\/)[^/]+/i, '$1[REDACTED]')
    .replace(/(\/invitations\/)[^/]+/i, '$1[REDACTED]')
  url.search = ''
  url.hash = ''
  return absolute ? url.toString() : url.pathname
}

function redactUrlText(value: string) {
  return value
    .replace(/[a-z][a-z\d+.-]*:\/\/[^\s"'<>]+/gi, (url) => redactSentryUrl(url))
    .replace(/\/(?:guest\/bookings|invitations)\/[^/?#\s"'<>]+(?:[?#][^\s"'<>]*)?/gi, (url) => redactSentryUrl(url))
    .replace(/\/[^\s"'<>]*[?#][^\s"'<>]*/g, (url) => redactSentryUrl(url))
}

function scrubUrlData(data?: Record<string, unknown>) {
  if (!data) return
  for (const [key, value] of Object.entries(data)) {
    if (/query(?:_string)?$|url\.query|fragment$/i.test(key)) data[key] = '[REDACTED]'
    else if (typeof value === 'string') data[key] = redactUrlText(value)
  }
}

export function scrubSentryEvent<T extends SentryEventLike>(event: T): T {
  if (event.request?.url) event.request.url = redactSentryUrl(event.request.url)
  if (event.request?.query_string !== undefined) event.request.query_string = '[REDACTED]'
  if (event.transaction) event.transaction = redactSentryUrl(event.transaction)
  for (const breadcrumb of event.breadcrumbs ?? []) {
    if (breadcrumb.message) breadcrumb.message = redactUrlText(breadcrumb.message)
    scrubUrlData(breadcrumb.data)
  }
  for (const span of event.spans ?? []) {
    if (span.description) span.description = redactUrlText(span.description)
    scrubUrlData(span.data)
  }
  return event
}

export function sentryOptions(environment: SentryEnvironment = process.env) {
  const dsn = environment.SENTRY_DSN || environment.NEXT_PUBLIC_SENTRY_DSN
  const enabled = environment.MONITORING_ENABLED === 'true' && Boolean(dsn)
  return {
    dsn,
    enabled,
    environment: environment.NODE_ENV || 'development',
    sendDefaultPii: false,
    debug: enabled && environment.NODE_ENV === 'development',
    tracesSampleRate: environment.NODE_ENV === 'production' ? 0.05 : 1,
    beforeSend: scrubSentryEvent,
    beforeSendTransaction: scrubSentryEvent,
  }
}
