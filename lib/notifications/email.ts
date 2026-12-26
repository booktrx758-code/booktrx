type EmailMessage = { to: string; subject: string; text: string; html?: string; idempotencyKey?: string }
type EmailEnvironment = { EMAIL_ENABLED?: string; RESEND_API_KEY?: string; EMAIL_FROM?: string }

export async function sendTransactionalEmail(
  message: EmailMessage,
  input: { environment?: EmailEnvironment; fetchImpl?: typeof fetch } = {},
) {
  const environment = input.environment ?? process.env
  if (environment.EMAIL_ENABLED !== 'true' || !environment.RESEND_API_KEY || !environment.EMAIL_FROM) return { status: 'disabled' } as const
  try {
    const response = await (input.fetchImpl ?? fetch)('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${environment.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
        ...(message.idempotencyKey ? { 'Idempotency-Key': message.idempotencyKey } : {}),
      },
      body: JSON.stringify({
        from: environment.EMAIL_FROM, to: message.to, subject: message.subject, text: message.text, html: message.html,
      }),
      signal: AbortSignal.timeout(8_000),
    })
    if (!response.ok) return { status: 'failed', code: 'EMAIL_PROVIDER_ERROR' } as const
    const result = await response.json() as { id?: string }
    return { status: 'sent', id: result.id ?? 'accepted' } as const
  } catch {
    return { status: 'failed', code: 'EMAIL_DELIVERY_FAILED' } as const
  }
}

const appointmentFormatter = new Intl.DateTimeFormat('en-LC', {
  dateStyle: 'full',
  timeStyle: 'short',
  timeZone: 'America/St_Lucia',
})

export function buildBookingConfirmationEmail(input: {
  customerName: string
  orderId: string
  status: string
  startsAt: Date
  baseUrl: string
  guestAccessToken?: string | null
}) {
  const confirmed = input.status === 'CONFIRMED'
  const state = confirmed ? 'confirmed' : 'received'
  const url = input.guestAccessToken
    ? `${input.baseUrl}/guest/bookings/${encodeURIComponent(input.guestAccessToken)}`
    : `${input.baseUrl}/profile/bookings/${encodeURIComponent(input.orderId)}`
  const appointment = appointmentFormatter.format(input.startsAt)
  const text = `Hello ${input.customerName}, your Booktrx booking is ${state} for ${appointment}. View your booking: ${url}`
  return {
    subject: `Your Booktrx booking is ${state}`,
    text,
    html: `<p>Hello,</p><p>Your Booktrx booking is <strong>${state}</strong> for ${appointment}.</p><p><a href="${url}">View your booking</a></p>`,
    idempotencyKey: `booking-${input.orderId}-${state}`,
  }
}
