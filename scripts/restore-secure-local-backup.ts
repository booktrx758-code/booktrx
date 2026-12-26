import { createHash } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { access, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { homedir, tmpdir } from 'node:os'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { loadEnvConfig } from '@next/env'

import { parseChecksumManifest } from '../modules/operations/mysql-tools'
import { decryptedBackupName, verifyBackupAuthentication } from '../modules/operations/secure-backup'

loadEnvConfig(process.cwd())

const KEYCHAIN_ACCOUNT = 'booktrx'
const KEYCHAIN_SERVICE = 'booktrx-backup-encryption'
const HOMEBREW_MYSQL = '/opt/homebrew/opt/mysql-client@8.4/bin/mysql'

async function run(command: string, args: string[], options: { env?: NodeJS.ProcessEnv; input?: string } = {}) {
  const child = spawn(command, args, { env: options.env ?? process.env, stdio: ['pipe', 'pipe', 'pipe'] })
  child.stdin.end(options.input ?? '')
  let stdout = ''
  let stderr = ''
  child.stdout.on('data', (chunk) => { stdout += chunk })
  child.stderr.on('data', (chunk) => { stderr += chunk })
  const code = await new Promise<number | null>((resolve, reject) => {
    child.once('error', reject)
    child.once('close', resolve)
  })
  if (code !== 0) throw new Error(`${path.basename(command).toUpperCase()}_FAILED: ${stderr.trim().slice(0, 300)}`)
  return stdout.trim()
}

async function sha256(file: string) {
  const hash = createHash('sha256')
  for await (const chunk of createReadStream(file)) hash.update(chunk)
  return hash.digest('hex')
}

async function main() {
  const encryptedBackup = process.argv[2]
  if (!encryptedBackup) throw new Error('ENCRYPTED_BACKUP_FILE_REQUIRED')
  await access(encryptedBackup)

  const key = await run('/usr/bin/security', ['find-generic-password', '-a', KEYCHAIN_ACCOUNT, '-s', KEYCHAIN_SERVICE, '-w'])
  const authenticationManifest = await readFile(`${encryptedBackup}.hmac-sha256`, 'utf8')
    .catch(() => { throw new Error('BACKUP_AUTHENTICATION_MANIFEST_REQUIRED') })
  const expectedAuthenticationTag = parseChecksumManifest(authenticationManifest, path.basename(encryptedBackup))
  await verifyBackupAuthentication(encryptedBackup, key, expectedAuthenticationTag)

  const encryptedManifest = await readFile(`${encryptedBackup}.sha256`, 'utf8')
    .catch(() => { throw new Error('BACKUP_CHECKSUM_MANIFEST_REQUIRED') })
  const expectedEncryptedChecksum = parseChecksumManifest(encryptedManifest, path.basename(encryptedBackup))
  if (await sha256(encryptedBackup) !== expectedEncryptedChecksum) throw new Error('BACKUP_CHECKSUM_MISMATCH')

  const temporaryDirectory = await mkdtemp(path.join(tmpdir(), 'booktrx-restore-'))
  try {
    const sqlPath = path.join(temporaryDirectory, decryptedBackupName(encryptedBackup))
    await run('/usr/bin/openssl', ['enc', '-d', '-aes-256-cbc', '-pbkdf2', '-in', encryptedBackup, '-out', sqlPath, '-pass', 'stdin'], { input: key })
    const plaintextChecksum = await sha256(sqlPath)
    await writeFile(`${sqlPath}.sha256`, `${plaintextChecksum}  ${path.basename(sqlPath)}\n`, { mode: 0o600, flag: 'wx' })
    await run(path.join(process.cwd(), 'node_modules', '.bin', 'tsx'), ['scripts/restore-mysql.ts', sqlPath], {
      env: { ...process.env, MYSQL_BINARY: process.env.MYSQL_BINARY || HOMEBREW_MYSQL },
    })
    console.log(`Secure restore completed from ${path.relative(homedir(), encryptedBackup)}.`)
  } finally {
    await rm(temporaryDirectory, { recursive: true, force: true })
  }
}

main().catch((error) => {
  console.error('Secure Booktrx restore failed:', error instanceof Error ? error.message : 'UNKNOWN_ERROR')
  process.exitCode = 1
})
