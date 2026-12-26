import path from 'node:path'

export function mysqlConnectionArgs(databaseUrl: string) {
  const parsed = new URL(databaseUrl)
  if (parsed.protocol !== 'mysql:' || !parsed.hostname || !parsed.username || !parsed.pathname.slice(1)) {
    throw new Error('DATABASE_URL_INVALID')
  }
  const database = decodeURIComponent(parsed.pathname.slice(1))
  return {
    args: [
      `--host=${parsed.hostname}`,
      `--port=${parsed.port || '3306'}`,
      `--user=${decodeURIComponent(parsed.username)}`,
      '--protocol=TCP',
      database,
    ],
    password: decodeURIComponent(parsed.password),
  }
}

export function backupFileName(now: Date) {
  return `booktrx-${now.toISOString().replace(/[.:]/g, '-')}.sql`
}

export function safeBackupPath(directory: string, filename: string) {
  if (!/^booktrx-\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}-\d{3}Z\.sql$/.test(filename)) {
    throw new Error('BACKUP_FILENAME_INVALID')
  }
  const root = path.resolve(directory)
  const target = path.resolve(root, filename)
  if (path.dirname(target) !== root) throw new Error('BACKUP_FILENAME_INVALID')
  return target
}

export function requireRestoreAcknowledgement(database: string, acknowledgement: string | undefined) {
  if (acknowledgement !== `RESTORE ${database}`) throw new Error('RESTORE_ACKNOWLEDGEMENT_REQUIRED')
}

export function parseChecksumManifest(manifest: string, expectedFilename: string) {
  const match = manifest.match(/^([a-f0-9]{64})  ([^\r\n]+)\r?\n?$/)
  if (!match || match[2] !== expectedFilename) throw new Error('BACKUP_CHECKSUM_MANIFEST_INVALID')
  return match[1]
}
