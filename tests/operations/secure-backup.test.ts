import { createHash } from 'node:crypto'
import { mkdtemp, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

import {
  backupAuthenticationTag,
  backupDestination,
  decryptedBackupName,
  encryptedBackupName,
  verifyBackupAuthentication,
} from '@/modules/operations/secure-backup'

describe('secure local backup paths', () => {
  it('derives an encrypted filename from a validated Booktrx dump', () => {
    expect(encryptedBackupName('/tmp/booktrx-2026-12-24T12-00-00-000Z.sql')).toBe('booktrx-2026-12-24T12-00-00-000Z.sql.enc')
    expect(backupDestination('/Users/example/Documents/Booktrx Backups', '/tmp/booktrx-2026-12-24T12-00-00-000Z.sql'))
      .toBe('/Users/example/Documents/Booktrx Backups/booktrx-2026-12-24T12-00-00-000Z.sql.enc')
  })

  it('rejects untrusted dump names', () => {
    expect(() => encryptedBackupName('/tmp/../database.sql')).toThrow('BACKUP_FILENAME_INVALID')
  })

  it('derives a validated plaintext dump name for secure restore', () => {
    expect(decryptedBackupName('/backups/booktrx-2026-12-24T12-00-00-000Z.sql.enc'))
      .toBe('booktrx-2026-12-24T12-00-00-000Z.sql')
    expect(() => decryptedBackupName('/backups/arbitrary.enc')).toThrow('BACKUP_FILENAME_INVALID')
  })

  it('rejects tampered ciphertext even when its ordinary checksum is replaced', async () => {
    const directory = await mkdtemp(path.join(tmpdir(), 'booktrx-auth-test-'))
    const backup = path.join(directory, 'booktrx-2026-12-24T12-00-00-000Z.sql.enc')
    const key = 'key-kept-outside-the-backup-directory'
    await writeFile(backup, 'original encrypted bytes')
    const authenticationTag = await backupAuthenticationTag(backup, key)

    await writeFile(backup, 'attacker-controlled encrypted bytes')
    const replacedChecksum = createHash('sha256').update('attacker-controlled encrypted bytes').digest('hex')
    await writeFile(`${backup}.sha256`, `${replacedChecksum}  ${path.basename(backup)}\n`)

    await expect(verifyBackupAuthentication(backup, key, authenticationTag))
      .rejects.toThrow('BACKUP_AUTHENTICATION_FAILED')
  })
})
