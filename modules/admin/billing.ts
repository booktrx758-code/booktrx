type Rates = { monthlyCents: number | null; commissionBps: number | null }
const limit = 2147483647

export function previousMonth(now = new Date()) {
  const local = new Date(now.getTime() - 4 * 3600000)
  return new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth() - 1, 1)).toISOString().slice(0, 7)
}

export function billingPeriod(month: string, now = new Date()) {
  if (!/^20\d{2}-(0[1-9]|1[0-2])$/.test(month) || month > previousMonth(now)) {
    throw new Error('Choose a completed month.')
  }
  const start = new Date(month + '-01T00:00:00-04:00')
  const end = new Date(start)
  end.setUTCMonth(end.getUTCMonth() + 1)
  return { start, end }
}

export function decimalUnits(input: string, max = limit) {
  if (!input.trim()) return null
  if (!/^\d{1,8}(\.\d{1,2})?$/.test(input.trim())) throw new Error('Use up to two decimal places.')
  const [whole, fraction = ''] = input.trim().split('.')
  const units = Number(whole) * 100 + Number(fraction.padEnd(2, '0'))
  if (units > max) throw new Error('Amount exceeds limit.')
  return units
}

export function ratesFor(defaults?: Rates | null, override?: Rates | null) {
  return {
    monthlyCents: override?.monthlyCents ?? defaults?.monthlyCents ?? 0,
    commissionBps: override?.commissionBps ?? defaults?.commissionBps ?? 0,
  }
}

export function feeQuote(rates: ReturnType<typeof ratesFor>, eligibleCents: number) {
  const commissionCents = Math.round(eligibleCents * rates.commissionBps / 10000)
  const totalCents = rates.monthlyCents + commissionCents
  if (rates.commissionBps > 10000 || [eligibleCents, totalCents, rates.monthlyCents, rates.commissionBps].some(n => !Number.isInteger(n) || n < 0 || n > limit)) {
    throw new Error('Invalid billing amount.')
  }
  return { ...rates, eligibleCents, commissionCents, totalCents }
}

export const currency = (cents: number) => 'EC$' + (cents / 100).toFixed(2)
type ExportRow = ReturnType<typeof feeQuote> & { id: string; businessName: string; month: string; paidCents: number }

function csvCell(value: string) {
  const text = /^[\s\uFEFF]*[=+@-]|^[\t\r\n]/.test(value) ? "'" + value : value
  return '"' + text.replaceAll('"', '""') + '"'
}

export function invoiceCsv(rows: ExportRow[]) {
  const header = 'Invoice,Business,Period,Subscription XCD,Commission %,Eligible XCD,Commission XCD,Total XCD,Paid XCD,Outstanding XCD'
  return [header, ...rows.map(row => [csvCell(row.id), csvCell(row.businessName), row.month,
    ...[row.monthlyCents, row.commissionBps, row.eligibleCents, row.commissionCents, row.totalCents, row.paidCents, row.totalCents - row.paidCents].map(amount => (amount / 100).toFixed(2)),
  ].join(','))].join('\r\n')
}
