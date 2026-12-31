# Appointment reminders

Deploy migrations and the matching application before enabling a schedule. Choose **one** runner.

1. The GitHub workflow runs at minute 17 of each hour on the default branch. It skips dispatch until you add a repository Actions secret named `REMINDER_CRON_SECRET`. Generate a new random secret of at least 32 characters in a password manager. Save the same value as a private environment variable on the Render web service and deploy that change first. Never use the database password, session secret or Resend key here. The workflow calls only `https://booktrx.com/api/operations/reminders` with a bearer header. No database or mail credentials belong in Actions.
2. Alternatively, leave the repository secret unset and run `npm run reminders:run` hourly in a private job with application database access and the email configuration. Install dev dependencies for `tsx`. Avoid overlapping workers and budget for the separate Prisma pool.

The POST endpoint is disabled without a strong secret. Its body cannot select recipients, change the clock or trigger data cleanup. Keep the daily retention and hold cleanup job separate.

## Behavior and verification

One reminder is due per confirmed booking start during the preceding 24 hours. A booking made inside that window can trigger a reminder on the next run. A new start time after rescheduling becomes eligible separately. Cancelled, already-started, legacy and walk-in visits are excluded. Times use the first confirmed segment’s location. No intake answers or guest tokens are sent.

Account holders can change each channel in **My account → Notifications**. Both default on. Email goes to the account address. Guests receive email only at the booking address. Booking confirmations are separate. Email requires `EMAIL_ENABLED=true`, `EMAIL_FROM` and `RESEND_API_KEY`. When email is disabled, in-app notifications can still run and mail stays eligible until the visit.

Test with an isolated database and sandbox mailbox. Create a confirmed appointment for tomorrow within 24 hours, run the job twice and check for one inbox item and one email. Repeat with each preference disabled and with a cancelled appointment. Logs contain aggregate in-app, emailed, disabled and failed counts. A failed run returns HTTP 503 or exits nonzero. Retry after checking database and provider health. Sent channels are checkpointed separately, and provider retries use the same idempotency key for the booking start.
