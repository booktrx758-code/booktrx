# Booktrx control centre

Apply the four 20261231 migrations using the existing migration deployment process after verifying a recoverable backup. Verify transactional email first. Existing admins must sign out and sign back in after this update. New admin sign-ins require email verification. A code is valid for ten minutes and five attempts. Sending a new code replaces the previous challenge for that user. A verified session lasts up to eight hours.

## Initial superuser

Use a trusted operator console with the correct DATABASE_URL. Verify ownership of the intended existing ADMIN account independently. Run `npx tsx scripts/grant-super-admin.ts <user-id> <email>` with the matching identifier and email. This revokes previous sessions and records the grant. No user is elevated by the migration. Never enable this command at application startup.

Standard admins review applications only. Superadmins also manage users, storefronts, invoices, support, settings and activity. Use archive or suspend for linked records. Restoring a business returns it to private setup. An owner must publish it again.

## Billing

Set monthly XCD fees and commission percentages before issuing invoices. Effective defaults are zero. Preview a completed Saint Lucia calendar month and verify the current rates and any suspension periods before issuing. The first partial month has no subscription fee. Commission covers completed services outside trial dates, excluding legacy imports. The invoice stores the quote permanently. Receipts and corrections update the recorded balance only. Neither issuing nor recording a payment initiates a bank transaction. Approve access extensions separately in Applications. Owners can view invoices in Finance.
