import * as Sentry from '@sentry/nextjs'

import { sentryOptions } from '@/lib/operations/sentry'

Sentry.init(sentryOptions())
