'use client'

import { useRef, type ReactNode } from 'react'

export function PrintIntake({ children, blank = false }: { children: ReactNode; blank?: boolean }) {
  const target = useRef<HTMLDivElement>(null)
  function print() {
    const node = target.current
    if (!node) return
    node.setAttribute('data-print-intake', '')
    const clear = () => node.removeAttribute('data-print-intake')
    window.addEventListener('afterprint', clear, { once: true })
    window.print()
  }
  return <>
    <div ref={target} className={blank ? 'hidden' : ''}>{children}</div>
    <button type="button" onClick={print} className="mt-3 rounded-full border border-sand-300 px-4 py-2 text-sm font-semibold text-cocoa-800 print:hidden">
      {blank ? 'Print blank form' : 'Print responses'}
    </button>
    <style>{`@media print {
      body:has([data-print-intake]) *:not(:has([data-print-intake])):not([data-print-intake]):not([data-print-intake] *) { display: none !important }
      body *:has([data-print-intake]), [data-print-intake] { display: block !important; margin: 0 !important; padding: 0 !important; border: 0 !important; background: white !important }
    }`}</style>
  </>
}
