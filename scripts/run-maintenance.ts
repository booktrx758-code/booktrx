import { prisma } from '../lib/prisma'
import { runMaintenance } from '../modules/operations/maintenance'

const retentionDays = Number.parseInt(process.env.SENSITIVE_INTAKE_RETENTION_DAYS ?? '365', 10)

runMaintenance({ retentionDays })
  .then((result) => console.log(JSON.stringify(result)))
  .catch((error) => {
    console.error('Booktrx maintenance failed:', error instanceof Error ? error.message : 'UNKNOWN_ERROR')
    process.exitCode = 1
  })
  .finally(() => prisma.$disconnect())
