import { createHash, randomBytes } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { chmod, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { homedir, tmpdir } from 'node:os'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { loadEnvConfig } from '@next/env'

import { backupAuthenticationTag, backupDestination } from '../modules/operations/secure-backup'

loadEnvConfig(process.cwd())

const KEYCHAIN_ACCOUNT = 'booktrx'
const KEYCHAIN_SERVICE = 'booktrx-backup-encryption'
const HOMEBREW_MYSQLDUMP = '/opt/homebrew/opt/mysql-client@8.4/bin/mysqldump'

async function run(command: string, args: string[], options: { env?: NodeJS.ProcessEnv; input?: string } = {}) {
  const child = spawn(command, args, { env: options.env ?? process.env, stdio: ['pipe', 'pipe', 'pipe'] })
  if (options.input) child.stdin.end(options.input)
  else child.stdin.end()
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

async function encryptionKey() {
  try {
    return await run('/usr/bin/security', ['find-generic-password', '-a', KEYCHAIN_ACCOUNT, '-s', KEYCHAIN_SERVICE, '-w'])
  } catch {
    const key = randomBytes(32).toString('base64url')
    await run('/usr/bin/security', ['add-generic-password', '-U', '-a', KEYCHAIN_ACCOUNT, '-s', KEYCHAIN_SERVICE, '-w', key])
    return key
  }
}

async function sha256(file: string) {
  const hash = createHash('sha256')
  for await (const chunk of createReadStream(file)) hash.update(chunk)
  return hash.digest('hex')
}

async function main() {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL_REQUIRED')
  const destinationDirectory = process.env.BACKUP_DIRECTORY || path.join(homedir(), 'Documents', 'Booktrx Backups')
  const temporaryDirectory = await mkdtemp(path.join(tmpdir(), 'booktrx-backup-'))
  try {
    const output = await run(path.join(process.cwd(), 'node_modules', '.bin', 'tsx'), ['scripts/backup-mysql.ts'], {
      env: {
        ...process.env,
        BACKUP_DIRECTORY: temporaryDirectory,
        MYSQLDUMP_BINARY: process.env.MYSQLDUMP_BINARY || HOMEBREW_MYSQLDUMP,
      },
    })
    const result = JSON.parse(output.split('\n').at(-1)!) as { backup: string; checksum: string }
    const key = await encryptionKey()
    await mkdir(destinationDirectory, { recursive: true, mode: 0o700 })
    const encryptedPath = backupDestination(destinationDirectory, result.backup)
    await run('/usr/bin/openssl', ['enc', '-aes-256-cbc', '-pbkdf2', '-salt', '-in', result.backup, '-out', encryptedPath, '-pass', 'stdin'], { input: key })
    await chmod(encryptedPath, 0o600)

    const verificationPath = path.join(temporaryDirectory, 'verification.sql')
    await run('/usr/bin/openssl', ['enc', '-d', '-aes-256-cbc', '-pbkdf2', '-in', encryptedPath, '-out', verificationPath, '-pass', 'stdin'], { input: key })
    if (await sha256(verificationPath) !== result.checksum) throw new Error('BACKUP_VERIFICATION_FAILED')

    const encryptedChecksum = await sha256(encryptedPath)
    await writeFile(`${encryptedPath}.sha256`, `${encryptedChecksum}  ${path.basename(encryptedPath)}\n`, { flag: 'wx', mode: 0o600 })
    const authenticationTag = await backupAuthenticationTag(encryptedPath, key)
    await writeFile(`${encryptedPath}.hmac-sha256`, `${authenticationTag}  ${path.basename(encryptedPath)}\n`, { flag: 'wx', mode: 0o600 })
    console.log(JSON.stringify({ backup: encryptedPath, checksum: encryptedChecksum, encryptionKey: 'macOS Keychain' }))
  } finally {
    await rm(temporaryDirectory, { recursive: true, force: true })
  }
}

main().catch((error) => {
  console.error('Secure Booktrx backup failed:', error instanceof Error ? error.message : 'UNKNOWN_ERROR')
  process.exitCode = 1
})
