import { AuthShell } from '../components/AuthShell'
import { RequestForm } from '../reset-password/ResetForm'

export default function ForgotPasswordPage() {
  return <AuthShell eyebrow="Account recovery" title="Forgot your password?" description="Enter the email address you use to sign in to Booktrx."
    asideTitle="Get back to your bookings." asideDescription="Your private reset link works once and expires in 30 minutes.">
    <RequestForm/>
  </AuthShell>
}
