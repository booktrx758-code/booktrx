import type { ReactNode } from 'react'

export function LegalDocument({ title, children }: { title: string; children: ReactNode }) {
  return <main className="min-h-screen bg-cream-100 px-5 py-12"><article className="mx-auto max-w-3xl rounded-[2rem] border border-sand-200 bg-white p-7 shadow-soft sm:p-10"><p className="text-xs font-bold uppercase tracking-[.18em] text-clay-600">Booktrx legal</p><h1 className="mt-3 font-display text-5xl text-cocoa-950">{title}</h1><p className="mt-3 text-sm text-cocoa-500">Last updated: December 23, 2026</p><div className="mt-8 rounded-2xl bg-sand-100 p-4 text-sm text-cocoa-700"><strong>Draft pending legal review.</strong> This policy is provided for launch preparation and should be reviewed by Saint Lucian counsel before broad public release.</div><div className="prose prose-stone mt-8 max-w-none space-y-6 text-cocoa-700">{children}</div></article></main>
}
