function requireValue(environment, name) {
  if (!environment[name]?.trim()) throw new Error(`${name} is required in production`)
}

function validateProductionEnvironment(environment) {
  if (environment.NODE_ENV !== 'production') return

  requireValue(environment, 'DATABASE_URL')
  requireValue(environment, 'NEXTAUTH_URL')
  requireValue(environment, 'NEXTAUTH_SECRET')
  requireValue(environment, 'GUEST_ACCESS_SECRET')
  requireValue(environment, 'INTAKE_ENCRYPTION_SECRET')

  let databaseUrl
  try {
    databaseUrl = new URL(environment.DATABASE_URL)
  } catch {
    throw new Error('DATABASE_URL must be a valid MySQL URL in production')
  }
  if (databaseUrl.protocol !== 'mysql:' || !databaseUrl.hostname || !databaseUrl.username || databaseUrl.pathname === '/' || !databaseUrl.pathname) {
    throw new Error('DATABASE_URL must use mysql:// and include credentials, host, and database in production')
  }
  const databaseName = decodeURIComponent(databaseUrl.pathname.slice(1)).toUpperCase()
  if (databaseUrl.username.toUpperCase() === 'USER' && databaseUrl.password.toUpperCase() === 'PASSWORD' && databaseUrl.hostname.toUpperCase() === 'HOST' && databaseName === 'DATABASE') {
    throw new Error('DATABASE_URL must not contain sample placeholder values in production')
  }

  let authUrl
  try {
    authUrl = new URL(environment.NEXTAUTH_URL)
  } catch {
    throw new Error('NEXTAUTH_URL must be a valid HTTPS URL in production')
  }
  if (authUrl.protocol !== 'https:') throw new Error('NEXTAUTH_URL must use HTTPS in production')
  if (authUrl.username || authUrl.password || authUrl.search || authUrl.hash || authUrl.pathname !== '/') {
    throw new Error('NEXTAUTH_URL must be a canonical HTTPS origin in production')
  }
  if (environment.NEXTAUTH_SECRET.length < 32) throw new Error('NEXTAUTH_SECRET must be at least 32 characters in production')
  if (environment.NEXTAUTH_SECRET === 'replace-with-at-least-32-random-characters' || new Set(environment.NEXTAUTH_SECRET).size < 12) {
    throw new Error('NEXTAUTH_SECRET must be a unique high-entropy secret in production')
  }
  for (const name of ['GUEST_ACCESS_SECRET', 'INTAKE_ENCRYPTION_SECRET']) {
    const value = environment[name]
    if (value.length < 32 || new Set(value).size < 12) throw new Error(`${name} must be a unique high-entropy secret of at least 32 characters in production`)
    if (value === environment.NEXTAUTH_SECRET) throw new Error(`${name} must be different from NEXTAUTH_SECRET in production`)
  }

  if (environment.EMAIL_ENABLED === 'true') {
    requireValue(environment, 'RESEND_API_KEY')
    requireValue(environment, 'EMAIL_FROM')
    if (!/^[^<>]*(<)?[^\s<>@]+@[^\s<>@]+(>)?$/.test(environment.EMAIL_FROM)) {
      throw new Error('EMAIL_FROM must contain a valid sender address when email is enabled')
    }
  }
  if (environment.MONITORING_ENABLED === 'true') {
    const webhook = environment.OPERATIONS_WEBHOOK_URL?.trim()
    const sentryDsn = environment.SENTRY_DSN?.trim()
    if (!webhook && !sentryDsn) throw new Error('Monitoring requires SENTRY_DSN or OPERATIONS_WEBHOOK_URL in production')
    if (webhook) {
      let monitoringUrl
      try {
        monitoringUrl = new URL(webhook)
      } catch {
        throw new Error('OPERATIONS_WEBHOOK_URL must be a valid HTTPS URL when monitoring is enabled')
      }
      if (monitoringUrl.protocol !== 'https:') throw new Error('OPERATIONS_WEBHOOK_URL must use HTTPS when monitoring is enabled')
    }
    if (sentryDsn) {
      let sentryUrl
      try {
        sentryUrl = new URL(sentryDsn)
      } catch {
        throw new Error('SENTRY_DSN must be a valid HTTPS Sentry DSN when monitoring is enabled')
      }
      if (sentryUrl.protocol !== 'https:' || !sentryUrl.username || sentryUrl.pathname === '/') {
        throw new Error('SENTRY_DSN must be a valid HTTPS Sentry DSN when monitoring is enabled')
      }
    }
  }
}

module.exports = { validateProductionEnvironment }
