'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
export function SiteFooter() { const pathname = usePathname(); if (pathname.startsWith('/business') || pathname.startsWith('/admin')) return null; return <footer className="border-t border-sand-200 bg-cocoa-950 px-5 py-8 text-cream-100"><div className="mx-auto flex max-w-6xl flex-col gap-4 text-sm sm:flex-row sm:items-center sm:justify-between"><p>© 2026 Booktrx. Service-based businesses, beautifully booked.</p><nav className="flex flex-wrap gap-4"><Link href="/legal/privacy">Privacy</Link><Link href="/legal/terms">Terms</Link><Link href="/legal/cancellation">Cancellations</Link><Link href="/legal/refunds">Refunds</Link></nav></div></footer> }
