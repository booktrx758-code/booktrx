type Visit = {
  status: string
  priceCents: number
  orderId: string
  offering: { name: string }
  membership: { user: { name: string | null } } | null
  order: { customerId: string | null; status: string }
}

export function summarizeVisits(visits: Visit[]) {
  const services = new Map<string, number>()
  const staff = new Map<string, number>()
  const customers = new Map<string, Set<string>>()
  let completed = 0, cancelled = 0, missed = 0, value = 0
  for (const visit of visits) {
    if (visit.order.status === 'CANCELLED' || visit.status === 'CANCELLED') { cancelled++; continue }
    if (visit.status === 'NO_SHOW') { missed++; continue }
    if (visit.status !== 'COMPLETED') continue
    completed++
    value += visit.priceCents
    const name = visit.membership?.user.name ?? 'Unassigned'
    staff.set(name, (staff.get(name) ?? 0) + 1)
    services.set(visit.offering.name, (services.get(visit.offering.name) ?? 0) + 1)
    const customer = visit.order.customerId
    if (customer) {
      if (!customers.has(customer)) customers.set(customer, new Set())
      customers.get(customer)!.add(visit.orderId)
    }
  }
  const rank = (items: Map<string, number>) => [...items].sort((a,b) => b[1] - a[1]).slice(0, 6)
  return { completed, cancelled, missed, value, customers: customers.size,
    repeat: [...customers.values()].filter(orders => orders.size > 1).length,
    staff: rank(staff), services: rank(services) }
}
