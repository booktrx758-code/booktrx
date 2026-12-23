# Booktrx Launch Readiness Design

## Intent

Prepare Booktrx for a controlled public cash-payment pilot without making production depend on vendor accounts that do not exist yet. The work must improve recoverability, abuse resistance, operational visibility, customer privacy controls, and launch documentation while preserving the existing booking and role workflows.

## Goals

- Provide safe, verifiable database backup and restore commands.
- Purge expired booking holds, scheduling locks, and retained sensitive intake data through one idempotent maintenance command.
- Rate-limit authentication and public write endpoints with proxy-aware client identification.
- Add optional production email and error-monitoring adapters that remain disabled until credentials are configured.
- Give signed-in customers a machine-readable export and a reversible account-deletion request flow.
- Publish Booktrx-styled Privacy, Terms, Cancellation, and Refund pages.
- Make deployment configuration and launch checks explicit for Render.

## Non-goals

- Selecting or enabling an online marketplace payment provider.
- Purchasing Render, email, monitoring, database, or storage plans.
- Creating vendor accounts or credentials.
- Permanently deleting customer records automatically. Deletion requests are recorded for verified operational review because financial, fraud, audit, and booking records can have competing retention requirements.
- Replacing managed database backups with application scripts. The script is a second recovery layer and a restore-test tool.

## Constraints

- Production remains cash-only.
- Existing Next.js 14, Prisma, MySQL, NextAuth, Tailwind, Vitest, and Playwright patterns stay in place.
- The current database permits only five simultaneous connections; maintenance work is sequential.
- Optional integrations must never leak secrets or prevent normal booking when unconfigured.
- New public-write protection must not block health checks, static pages, or ordinary authenticated navigation.

## Approaches considered

### Vendor-first platform integration

Install Sentry, Resend, managed backup storage, and a distributed rate limiter immediately. This is operationally strong, but it requires accounts, credentials, billing choices, and additional vendor lock-in before the user can review the result.

### Self-contained launch foundation (selected)

Implement small internal interfaces for email, monitoring, maintenance, rate limiting, privacy, and backups. Use production-safe no-op behavior until explicit environment values are supplied. This makes the code and deployment contract ready now, limits dependencies, and leaves vendor choices reversible.

### Documentation-only launch checklist

Fastest, but it leaves important protections and customer-facing requirements unenforced. It does not meet the request to implement everything that can be done directly.

## Design

Operational maintenance is a single idempotent command that purges expired holds and locks and calls the existing sensitive-intake purge. Database backup and restore commands validate their targets, invoke MySQL-native tools without shell interpolation, compute checksums, and require an explicit production acknowledgement for restore.

Request protection is a small rate-limit policy module plus middleware enforcement. Authentication and public mutation routes receive stricter limits than read routes. Render's trusted forwarding chain is handled conservatively and responses include retry information without exposing implementation details.

Email and monitoring use provider-neutral interfaces. The first email transport targets Resend's HTTPS API because it needs no extra runtime dependency; errors are reported safely and booking never succeeds or fails based solely on email delivery. Monitoring accepts a generic webhook endpoint with redacted structured events until a vendor account is selected.

Privacy controls add an authenticated JSON export of the customer's account, memberships, booking orders, and audit-visible personal records. A deletion request is reversible by the customer and auditable; final erasure remains an operational action after retention review. Legal pages use neutral draft language and clearly identify the business details that still require owner/legal approval.

## Safety and rollout

All behavior is covered by unit or route tests. Production environment validation gains conditional checks only when an integration is enabled. No production data migration runs automatically during development. Deployment documentation separates code-complete work from actions that require the owner, billing, credentials, or legal review.
