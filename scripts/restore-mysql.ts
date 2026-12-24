import { createReadStream } from 'node:fs'
import { access } from 'node:fs/promises'
import { spawn } from 'node:child_process'
import { loadEnvConfig } from '@next/env'

import { mysqlConnectionArgs, requireRestoreAcknowledgement } from '../modules/operations/mysql-tools'

loadEnvConfig(process.cwd())

async function main() {
  const databaseUrl = process.env.DATABASE_URL
  const backupFile = process.argv[2]
  if (!databaseUrl || !backupFile) throw new Error('DATABASE_URL_AND_BACKUP_FILE_REQUIRED')
  await access(backupFile)
  const { args, password } = mysqlConnectionArgs(databaseUrl)
  const database = args.at(-1)!
  requireRestoreAcknowledgement(database, process.env.RESTORE_ACKNOWLEDGEMENT)

  const mysqlBinary = process.env.MYSQL_BINARY || 'mysql'
  const child = spawn(mysqlBinary, args, {
    env: { ...process.env, MYSQL_PWD: password },
    stdio: ['pipe', 'inherit', 'inherit'],
  })
  createReadStream(backupFile).pipe(child.stdin)
  const exitCode = await new Promise<number | null>((resolve, reject) => {
    child.once('error', reject)
    child.once('close', resolve)
  })
  if (exitCode !== 0) throw new Error(`MYSQL_RESTORE_FAILED_${exitCode ?? 'UNKNOWN'}`)
  console.log(`Restore completed for ${database}.`)
}

main().catch((error) => {
  console.error('Booktrx restore failed:', error instanceof Error ? error.message : 'UNKNOWN_ERROR')
  process.exitCode = 1
})
