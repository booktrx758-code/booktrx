import { describe, expect, it } from 'vitest'

import { backupFileName, mysqlConnectionArgs, parseChecksumManifest, requireRestoreAcknowledgement, safeBackupPath } from '@/modules/operations/mysql-tools'

describe('database recovery tools', () => {
  const url = 'mysql://booktrx_user:p%40ss@db.example.com:3307/booktrx_prod?sslaccept=strict'

  it('builds native mysql arguments without putting the password in argv', () => {
    expect(mysqlConnectionArgs(url)).toEqual({
      args: ['--host=db.example.com', '--port=3307', '--user=booktrx_user', '--protocol=TCP', 'booktrx_prod'],
      password: 'p@ss',
    })
  })

  it('creates stable safe backup names and refuses traversal', () => {
    expect(backupFileName(new Date('2026-12-23T15:04:05.000Z'))).toBe('booktrx-2026-12-23T15-04-05-000Z.sql')
    expect(safeBackupPath('/var/backups/booktrx', 'booktrx-2026-12-23T15-04-05-000Z.sql')).toBe('/var/backups/booktrx/booktrx-2026-12-23T15-04-05-000Z.sql')
    expect(() => safeBackupPath('/var/backups/booktrx', '../stolen.sql')).toThrow('BACKUP_FILENAME_INVALID')
  })

  it('requires the exact production restore acknowledgement', () => {
    expect(() => requireRestoreAcknowledgement('booktrx_prod', '')).toThrow('RESTORE_ACKNOWLEDGEMENT_REQUIRED')
    expect(() => requireRestoreAcknowledgement('booktrx_prod', 'RESTORE wrong')).toThrow('RESTORE_ACKNOWLEDGEMENT_REQUIRED')
    expect(requireRestoreAcknowledgement('booktrx_prod', 'RESTORE booktrx_prod')).toBeUndefined()
  })

  it('accepts only a sha256 manifest for the exact dump being restored', () => {
    const checksum = 'a'.repeat(64)
    expect(parseChecksumManifest(`${checksum}  booktrx-2026-12-23T15-04-05-000Z.sql\n`, 'booktrx-2026-12-23T15-04-05-000Z.sql')).toBe(checksum)
    expect(() => parseChecksumManifest(`${checksum}  another.sql\n`, 'booktrx-2026-12-23T15-04-05-000Z.sql')).toThrow('BACKUP_CHECKSUM_MANIFEST_INVALID')
    expect(() => parseChecksumManifest('not-a-checksum', 'booktrx.sql')).toThrow('BACKUP_CHECKSUM_MANIFEST_INVALID')
  })
})
