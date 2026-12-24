import { createHash } from 'node:crypto'
import { createReadStream, createWriteStream } from 'node:fs'
import { mkdir, open, unlink, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { finished } from 'node:stream/promises'
import { loadEnvConfig } from '@next/env'

import { backupFileName, mysqlConnectionArgs, safeBackupPath } from '../modules/operations/mysql-tools'

loadEnvConfig(process.cwd())

async function sha256(file: string) {
  const hash = createHash('sha256')
  for await (const chunk of createReadStream(file)) hash.update(chunk)
  return hash.digest('hex')
}

async function main() {
  const databaseUrl = process.env.DATABASE_URL
  const directory = process.env.BACKUP_DIRECTORY
  if (!databaseUrl || !directory) throw new Error('DATABASE_URL_AND_BACKUP_DIRECTORY_REQUIRED')

  await mkdir(directory, { recursive: true, mode: 0o700 })
  const filename = backupFileName(new Date())
  const target = safeBackupPath(directory, filename)
  const handle = await open(target, 'wx', 0o600)
  await handle.close()
  const { args, password } = mysqlConnectionArgs(databaseUrl)
  const dumpBinary = process.env.MYSQLDUMP_BINARY || 'mysqldump'
  const child = spawn(dumpBinary, ['--single-transaction', '--quick', '--routines', '--events', '--set-gtid-purged=OFF', ...args], {
    env: { ...process.env, MYSQL_PWD: password },
    stdio: ['ignore', 'pipe', 'inherit'],
  })
  const output = createWriteStream(target, { flags: 'w', mode: 0o600 })
  child.stdout.pipe(output)
  const close = new Promise<number | null>((resolve, reject) => {
    child.once('error', reject)
    child.once('close', resolve)
  })
  const [exitCode] = await Promise.all([close, finished(output)])
  if (exitCode !== 0) {
    await unlink(target).catch(() => undefined)
    throw new Error(`MYSQLDUMP_FAILED_${exitCode ?? 'UNKNOWN'}`)
  }
  const checksum = await sha256(target)
  await writeFile(`${target}.sha256`, `${checksum}  ${path.basename(target)}\n`, { mode: 0o600, flag: 'wx' })
  console.log(JSON.stringify({ backup: target, checksum }))
}

main().catch((error) => {
  console.error('Booktrx backup failed:', error instanceof Error ? error.message : 'UNKNOWN_ERROR')
  process.exitCode = 1
})
