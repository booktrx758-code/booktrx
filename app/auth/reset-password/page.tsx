import { AuthShell } from '../components/AuthShell'
import { ResetForm } from '../reset-password/ResetForm'

export default function ResetPasswordPage() {
  return <AuthShell eyebrow="Account recovery" title="Choose a new password" description="Use 12–72 characters. Changing your password signs you out on all devices."
    asideTitle="Get back to your bookings." asideDescription="Your private reset link works once and expires in 30 minutes.">
    <ResetForm/>
  </AuthShell>
}
