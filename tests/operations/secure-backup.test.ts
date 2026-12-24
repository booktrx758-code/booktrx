import { describe, expect, it } from 'vitest'

import { backupDestination, encryptedBackupName } from '@/modules/operations/secure-backup'

describe('secure local backup paths', () => {
  it('derives an encrypted filename from a validated Booktrx dump', () => {
    expect(encryptedBackupName('/tmp/booktrx-2026-12-24T12-00-00-000Z.sql')).toBe('booktrx-2026-12-24T12-00-00-000Z.sql.enc')
    expect(backupDestination('/Users/example/Documents/Booktrx Backups', '/tmp/booktrx-2026-12-24T12-00-00-000Z.sql'))
      .toBe('/Users/example/Documents/Booktrx Backups/booktrx-2026-12-24T12-00-00-000Z.sql.enc')
  })

  it('rejects untrusted dump names', () => {
    expect(() => encryptedBackupName('/tmp/../database.sql')).toThrow('BACKUP_FILENAME_INVALID')
  })
})
