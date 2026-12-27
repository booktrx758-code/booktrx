import * as Sentry from '@sentry/nextjs'

import { sentryOptions } from '@/lib/operations/sentry'

Sentry.init(sentryOptions({
  MONITORING_ENABLED: process.env.NEXT_PUBLIC_MONITORING_ENABLED,
  NEXT_PUBLIC_SENTRY_DSN: process.env.NEXT_PUBLIC_SENTRY_DSN,
  NODE_ENV: process.env.NODE_ENV,
}))
