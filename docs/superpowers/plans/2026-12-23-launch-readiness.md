# Booktrx Launch Readiness Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add the code, tests, and deployment guidance required for a controlled Booktrx public cash-payment pilot.

**Architecture:** Add focused modules for operational maintenance, request protection, external notifications, and privacy. Keep vendor integrations optional and make every state-changing workflow authenticated, auditable, idempotent, and testable.

**Tech Stack:** Next.js 14 App Router, TypeScript, Prisma/MySQL, NextAuth, Vitest, Tailwind CSS, Node.js operational scripts

**Spec:** `docs/superpowers/specs/2026-12-23-launch-readiness-design.md`

## Global Constraints

- Production remains cash-only.
- Optional integrations cannot break booking when unconfigured.
- Never log or return secrets, database URLs, intake answers, or passwords.
- Maintenance commands are sequential and idempotent.
- Permanent erasure requires operational review; the application records reversible deletion requests.
- Every implementation change follows RED -> GREEN.

## Review Focus

- Authentication and authorization on privacy endpoints.
- Proxy spoofing and bypass behavior in rate limiting.
- Command injection, overwrite, and production acknowledgement in backup/restore scripts.
- PII or secret leakage in exports, logs, monitoring events, and email errors.
- Idempotency and boundary timestamps in maintenance jobs.

## Task 1: Operational maintenance and database recovery tooling

**Files:** `modules/operations/maintenance.ts`, `scripts/run-maintenance.ts`, `scripts/backup-mysql.ts`, `scripts/restore-mysql.ts`, `tests/operations/maintenance.test.ts`, `tests/operations/database-tools.test.ts`, `package.json`, `.env.example`

- [ ] Write failing tests for expiry boundaries, idempotent deletion counts, command argument construction, safe filenames, checksum manifests, overwrite refusal, and restore acknowledgement.
- [ ] Run the focused tests and confirm they fail for missing modules.
- [ ] Implement maintenance orchestration and safe backup/restore helpers.
- [ ] Add package scripts and documented environment values.
- [ ] Run the focused tests and confirm they pass.

## Task 2: Rate limiting and request security

**Files:** `lib/security/rate-limit.ts`, `middleware.ts`, `tests/security/rate-limit.test.ts`, `tests/hosting/security-headers.test.ts`

- [ ] Write failing tests for route policies, client-key selection, limit exhaustion, reset behavior, and response headers.
- [ ] Run the focused tests and confirm they fail.
- [ ] Implement the rate-limit policy and middleware enforcement.
- [ ] Run focused middleware/security tests and confirm they pass.

## Task 3: Optional email and monitoring adapters

**Files:** `lib/operations/monitoring.ts`, `lib/notifications/email.ts`, `tests/operations/monitoring.test.ts`, `tests/notifications/email.test.ts`, `scripts/validate-production-env.js`, `.env.example`

- [ ] Write failing tests for disabled adapters, payload redaction, timeouts, non-2xx responses, and conditional environment validation.
- [ ] Run the focused tests and confirm they fail.
- [ ] Implement fetch-based adapters with redacted error handling and explicit timeouts.
- [ ] Extend environment validation only when integrations are enabled.
- [ ] Run focused tests and confirm they pass.

## Task 4: Customer privacy controls and legal pages

**Files:** `prisma/schema.prisma`, `prisma/migrations/*_account_privacy_requests/migration.sql`, `modules/profile/privacy.ts`, `app/api/profile/export/route.ts`, `app/profile/privacy/actions.ts`, `app/profile/privacy/page.tsx`, `app/legal/*/page.tsx`, `components/legal/LegalDocument.tsx`, `tests/profile/privacy.test.ts`, `tests/ui/legal-pages.test.tsx`

- [ ] Write failing tests for export allowlisting, ownership, request/cancel transitions, and legal-page content.
- [ ] Run the focused tests and confirm they fail.
- [ ] Add the migration and privacy repository/service.
- [ ] Implement the authenticated export route and privacy page actions.
- [ ] Implement Booktrx-styled legal draft pages and footer navigation.
- [ ] Run focused tests and confirm they pass.

## Task 5: Render deployment contract and launch verification

**Files:** `render.yaml`, `DEPLOYMENT.md`, `scripts/launch-check.ts`, `tests/hosting/render-config.test.ts`, `tests/hosting/launch-check.test.ts`, `package.json`

- [ ] Write failing tests for required Render health/start settings and launch-check behavior.
- [ ] Run the focused tests and confirm they fail.
- [ ] Add the Render blueprint/runbook and a non-secret launch verification command.
- [ ] Update the release gate with owner-required external actions.
- [ ] Run focused tests, full unit tests, typecheck, Prisma validation, build, and diff checks.
