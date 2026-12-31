'use client'

import { useRef, useState, type PointerEvent } from 'react'
import { inkPrefix, inkStrokes, validAnswer } from '@/modules/intake/validate'

export function SignatureField({ label, required, value, onChange }: {
  label: string; required: boolean; value: string; onChange: (value: string) => void
}) {
  const [draw, setDraw] = useState(value.startsWith(inkPrefix))
  const [full, setFull] = useState(false)
  const pointer = useRef<number | null>(null)
  const [draft, setDraft] = useState(() => inkStrokes(value))
  const strokes = useRef(draft)
  function update(next: string[]) {
    const encoded = inkPrefix + next.join(';')
    if (encoded.length > 5000) {
      setFull(true)
      return
    }
    strokes.current = next
    setDraft(next)
    setFull(false)
    onChange(inkStrokes(encoded).length ? encoded : '')
  }
  function point(event: PointerEvent<SVGSVGElement>, start = false) {
    const rect = event.currentTarget.getBoundingClientRect()
    const x = Math.max(0, Math.min(400, Math.round((event.clientX - rect.left) * 400 / rect.width)))
    const y = Math.max(0, Math.min(160, Math.round((event.clientY - rect.top) * 160 / rect.height)))
    const next = [...strokes.current]
    if (start) next.push(x + ',' + y)
    else {
      const last = next.at(-1)
      if (!last) return
      const [px, py] = last.slice(last.lastIndexOf(' ') + 1).split(',').map(Number)
      if (Math.hypot(px - x, py - y) < 2) return
      next[next.length - 1] += ' ' + x + ',' + y
    }
    update(next)
  }
  return <fieldset className="min-w-0 space-y-3 text-sm text-cocoa-900">
    <legend className="font-semibold">{label}</legend>
    <p>Type your full name or draw your signature to sign electronically.</p>
    <div className="inline-flex rounded-full bg-sand-100 p-1">
      {['Type', 'Draw'].map((mode, index) => <button key={mode} type="button"
        aria-pressed={draw === Boolean(index)}
        className="rounded-full px-4 py-2 font-semibold aria-pressed:bg-cocoa-900 aria-pressed:text-white"
        onClick={() => { if (draw !== Boolean(index)) { update([]); setDraw(Boolean(index)) } }}>{mode}</button>)}
    </div>
    {draw ? <>
      <svg viewBox="0 0 400 160" preserveAspectRatio="none" aria-label={'Draw signature — ' + label}
        className="aspect-[5/2] w-full touch-none cursor-crosshair rounded-xl border border-sand-300 bg-white"
        onPointerDown={event => {
          if (!event.isPrimary || event.button !== 0) return
          event.currentTarget.setPointerCapture(event.pointerId)
          pointer.current = event.pointerId
          point(event, true)
        }}
        onPointerMove={event => { if (pointer.current === event.pointerId) point(event) }}
        onLostPointerCapture={() => { pointer.current = null }}>
        <line x1="12" x2="388" y1="130" y2="130" stroke="#e7d9ce" />
        {draft.map((stroke, i) => <polyline key={i} points={stroke} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />)}
      </svg>
      <div className="flex gap-5 font-semibold text-clay-700">
        <button type="button" disabled={!draft.length} onClick={() => update(draft.slice(0, -1))}>Undo stroke</button>
        <button type="button" disabled={!draft.length} onClick={() => update([])}>Clear signature</button>
      </div>
      {full && <p role="alert">Drawing limit reached. Undo a stroke, clear the signature or type your name.</p>}
    </> : <>
      <input aria-label={'Signature — ' + label} maxLength={191} required={required} autoComplete="off"
        className="block min-h-12 w-full rounded-xl border border-sand-300 px-3 font-display text-xl italic"
        value={value} onChange={event => onChange(event.target.value)} />
      {value && !validAnswer({ type: 'SIGNATURE', required, options: null }, value) && <span role="alert">Enter your name to sign.</span>}
    </>}
  </fieldset>
}
