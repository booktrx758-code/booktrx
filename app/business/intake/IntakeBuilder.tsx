'use client'

import { useRef, useState } from 'react'
import { createIntakeTemplateAction } from './actions'
import { PrintIntake } from '@/components/booking/PrintIntake'

type Offering = { id: string; name: string }
type Item = { label: string; type: string; required: boolean; sensitive: boolean; options: string[] }
type Template = { id: string; name: string; active: boolean; offerings: Offering[]; questions: Item[] }

const types = {
  SHORT_TEXT: 'Short text', LONG_TEXT: 'Long text', SINGLE_CHOICE: 'Single choice',
  MULTIPLE_CHOICE: 'Multiple choice', YES_NO: 'Yes / no', DATE: 'Date',
  CONSENT: 'Required consent', SIGNATURE: 'Signature (type or draw)',
}
const field = 'block mt-2 min-h-11 w-full min-w-0 rounded-xl border border-sand-300 bg-white px-3'
const secondary = 'rounded-full border border-sand-300 px-4 py-3 text-sm font-semibold'

function Question({ id, number, remove, initial }: { id: number; number: number; remove?: () => void; initial?: Item }) {
  const [type, setType] = useState(initial?.type ?? 'SHORT_TEXT')
  return <fieldset className="min-w-0 space-y-4 rounded-2xl border border-sand-200 bg-cream-50 p-4">
    <legend className="px-2 font-semibold">Question {number}</legend>
    <input type="hidden" name="row" value={id} />
    <label className="block">Question or statement
      <input required minLength={2} maxLength={191} name={id + '.label'} defaultValue={initial?.label} className={field} />
    </label>
    <label className="block">Answer type
      <select name={id + '.type'} className={field} value={type} onChange={event => setType(event.target.value)}>
        {Object.entries(types).map(([value, title]) => <option key={value} value={value}>{title}</option>)}
      </select>
    </label>
    {type.endsWith('_CHOICE') && <label className="block">Choices (comma separated)
      <input required name={id + '.options'} defaultValue={initial?.options.join(', ')} className={field} />
    </label>}
    <div className="flex flex-wrap gap-4">
      {type === 'CONSENT' ? <span>Consent is required</span> : <label><input type="checkbox" defaultChecked={initial?.required} name={id + '.required'} /> Required</label>}
      {type === 'SIGNATURE' ? <span>Signatures are encrypted</span> : <label><input type="checkbox" defaultChecked={initial?.sensitive} name={id + '.sensitive'} /> Sensitive information</label>}
    </div>
    {remove && <button type="button" className="font-semibold text-clay-700 underline" onClick={remove}>Remove question</button>}
  </fieldset>
}

type Draft = { source: Template; edit: boolean }

export function IntakeBuilder({ offerings, templates = [] }: { offerings: Offering[]; templates?: Template[] }) {
  const [draft, setDraft] = useState<Draft>()
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const editor = useRef<HTMLDivElement>(null)
  const dirty = useRef(false)
  function start(source: Template, edit: boolean) {
    if (busy || (dirty.current && !window.confirm('Discard your unsaved changes to start another form?'))) return
    dirty.current = false
    setDraft({ source, edit })
    setNotice('')
    requestAnimationFrame(() => {
      editor.current?.focus()
      editor.current?.scrollIntoView({ block: 'start' })
    })
  }
  function card(template: Template) {
    return <article key={template.id} className="min-w-0 break-words rounded-3xl border border-sand-200 bg-white p-5 text-cocoa-900">
      <p className="text-xs font-bold uppercase tracking-wider text-clay-600">{template.offerings.map(item => item.name).join(', ')}</p>
      <h2 className="mt-2 font-display text-2xl">{template.name}</h2>
      <details className="mt-3">
        <summary className="cursor-pointer text-sm font-semibold">{template.questions.length} {template.questions.length === 1 ? 'question' : 'questions'} · Preview</summary>
        {template.questions.map((q, i) => <div key={i} className="mt-3 rounded-xl bg-cream-50 p-3">
          <p className="font-semibold">{q.label}</p>
          <p className="text-xs text-cocoa-600">{types[q.type as keyof typeof types]}{q.required && ' · Required'}{q.sensitive && ' · Sensitive'}</p>
          {q.options.length > 0 && <p className="text-sm">{q.options.join(' · ')}</p>}
        </div>)}
      </details>
      <div className="mt-2 flex flex-wrap items-end gap-2">
        {!draft && template.active && template.offerings.length === 1 && <button className={secondary} onClick={() => start(template, true)}>Edit</button>}
        {!draft && <button className={secondary} onClick={() => start(template, false)}>Duplicate</button>}
        <PrintIntake blank>
          <h1 className="font-display text-3xl">{template.name}</h1>
          <p>{template.offerings.map(item => item.name).join(', ')}</p>
          <p className="my-6">Name _______________________ &nbsp; Date ______________</p>
          {template.questions.map((q, i) => <div className="mb-6 break-inside-avoid" key={i}>
            <p>{i + 1}. {q.label}{q.required && ' *'}</p>
            {q.options.length ? q.options.map(option => <span className="mr-4" key={option}>□ {option}</span>) :
              ['CONSENT', 'YES_NO'].includes(q.type) ? <p>□ Yes &nbsp; □ No</p> :
              <div className="min-h-16 border-b border-black">{q.type === 'SIGNATURE' && 'Signature'}</div>}
          </div>)}
          {template.questions.some(q => q.sensitive) && <p>□ I consent to the business securely using my sensitive intake answers to provide the booked service.</p>}
        </PrintIntake>
      </div>
    </article>
  }
  const archived = templates.filter(item => !item.active)
  return <>
    <section className="grid items-start gap-4 md:grid-cols-2">{templates.filter(item => item.active).map(card)}</section>
    {archived.length > 0 && <details><summary className="cursor-pointer font-semibold">Earlier versions ({archived.length})</summary>
      <div className="mt-4 grid items-start gap-4 md:grid-cols-2">{archived.map(card)}</div>
    </details>}
    <div ref={editor} tabIndex={-1} onChange={() => { dirty.current = true }}>
      {notice && <p role="status" className="mb-4 rounded-2xl bg-sand-100 p-4">{notice}</p>}
      <Editor key={draft?.source.id ?? 'new'} offerings={offerings} draft={draft}
        pending={busy} setPending={setBusy}
        finish={message => { dirty.current = false; setDraft(undefined); setNotice(message) }} />
    </div>
  </>
}

function Editor({ offerings, draft, finish, pending, setPending }: {
  offerings: Offering[]; draft?: Draft; finish: (message: string) => void
  pending: boolean; setPending: (value: boolean) => void
}) {
  const source = draft?.source
  const next = useRef(source?.questions.length || 1)
  const [rows, setRows] = useState(() => source?.questions.map((_, i) => i) ?? [0])
  const [message, setMessage] = useState('')
  return <form className="space-y-5 rounded-3xl border border-sand-200 bg-white p-4 text-sm text-cocoa-900 sm:p-6"
    onSubmit={async event => {
      event.preventDefault()
      if (pending) return
      const form = event.currentTarget
      const data = new FormData(form)
      setPending(true)
      setMessage('')
      try {
        const error = await createIntakeTemplateAction(data)
        if (error) return setMessage(error)
        form.reset()
        setRows([next.current++])
        finish(draft?.edit ? 'New version saved. Existing bookings retain their original answers.' : 'Intake form created.')
      } catch {
        setMessage('Could not save this form. Please try again.')
      } finally { setPending(false) }
    }}>
    <h2 className="font-display text-3xl">{draft?.edit ? 'Edit intake form' : draft ? 'Duplicate intake form' : 'Create an intake form'}</h2>
    <fieldset disabled={pending} className="min-w-0 space-y-5">
      <label className="block">Template name<input className={field} name="name" minLength={2} maxLength={191} required
        defaultValue={draft?.edit ? source?.name : source ? source.name.slice(0, 184) + ' (copy)' : ''} /></label>
      {draft?.edit ? <>
        <input type="hidden" name="revisionOf" value={draft.source.id} />
        <input type="hidden" name="offeringId" value={draft.source.offerings[0].id} />
        <p>Changes apply to future bookings for {draft.source.offerings[0].name}. Completed forms stay unchanged.</p>
      </> : <label className="block">Service<select className={field} name="offeringId" required>
        <option value="">Choose service</option>
        {offerings.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
      </select></label>}
      {rows.map((id, index) => <Question key={id} id={id} number={index + 1} initial={source?.questions[id]}
        remove={rows.length > 1 ? () => setRows(rows.filter(row => row !== id)) : undefined} />)}
      <div className="flex flex-wrap gap-3">
        <button type="button" disabled={rows.length >= 30} className={secondary} onClick={() => setRows([...rows, next.current++])}>Add question</button>
        <button className="rounded-full bg-cocoa-900 px-5 py-3 font-semibold text-white">{pending ? 'Saving…' : draft?.edit ? 'Save new version' : 'Create intake template'}</button>
        {draft && <button type="button" className={secondary} onClick={() => finish('')}>Cancel</button>}
      </div>
    </fieldset>
    <p role="status">{message}</p>
  </form>
}
