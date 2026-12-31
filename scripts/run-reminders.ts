import { prisma } from '../lib/prisma'
import { runReminders } from '../modules/notifications/reminders'

runReminders()
  .then(result => {
    console.log(JSON.stringify(result))
    if (result.failed) process.exitCode = 1
  })
  .catch(() => {
    console.error('Booktrx reminder processing failed')
    process.exitCode = 1
  })
  .finally(() => prisma.$disconnect())
