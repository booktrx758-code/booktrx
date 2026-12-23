import { runLaunchChecks } from '../modules/operations/launch-check'

const baseUrl = process.env.LAUNCH_BASE_URL ?? process.argv[2]
if (!baseUrl) {
  console.error('Usage: npm run launch:check -- https://booktrx.com')
  process.exit(1)
}

runLaunchChecks({ baseUrl })
  .then((result) => console.log(JSON.stringify(result)))
  .catch((error) => {
    console.error(error instanceof Error ? error.message : 'LAUNCH_CHECK_FAILED')
    process.exitCode = 1
  })
