import path from 'node:path'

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
