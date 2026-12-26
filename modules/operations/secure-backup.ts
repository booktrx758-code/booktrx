import { createHmac, timingSafeEqual } from 'node:crypto'
import { createReadStream } from 'node:fs'
import path from 'node:path'

const AUTHENTICATION_CONTEXT = 'booktrx-backup-authentication-v1\0'

export async function backupAuthenticationTag(file: string, key: string) {
  const hmac = createHmac('sha256', key)
  hmac.update(AUTHENTICATION_CONTEXT)
  for await (const chunk of createReadStream(file)) hmac.update(chunk)
  return hmac.digest('hex')
}

export async function verifyBackupAuthentication(file: string, key: string, expectedTag: string) {
  if (!/^[a-f0-9]{64}$/.test(expectedTag)) throw new Error('BACKUP_AUTHENTICATION_FAILED')
  const actualTag = await backupAuthenticationTag(file, key)
  const actual = Buffer.from(actualTag, 'hex')
  const expected = Buffer.from(expectedTag, 'hex')
  if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) {
    throw new Error('BACKUP_AUTHENTICATION_FAILED')
  }
}

export function encryptedBackupName(sqlBackupPath: string) {
  const name = path.basename(sqlBackupPath)
  if (!/^booktrx-\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}-\d{3}Z\.sql$/.test(name)) {
    throw new Error('BACKUP_FILENAME_INVALID')
  }
  return `${name}.enc`
}

export function backupDestination(directory: string, sqlBackupPath: string) {
  return path.join(path.resolve(directory), encryptedBackupName(sqlBackupPath))
}

export function decryptedBackupName(encryptedBackupPath: string) {
  const name = path.basename(encryptedBackupPath)
  if (!/^booktrx-\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}-\d{3}Z\.sql\.enc$/.test(name)) {
    throw new Error('BACKUP_FILENAME_INVALID')
  }
  return name.slice(0, -4)
}
