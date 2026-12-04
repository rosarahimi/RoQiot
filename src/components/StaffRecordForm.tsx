import { useEffect, useState, type FormEvent } from 'react'
import { CATEGORIES, STATUS_INFO } from '../content/catalog'
import { supabase } from '../lib/supabase'

export const STAFF_FORMS = ['products', 'media', 'quotations'] as const
type StaffForm = typeof STAFF_FORMS[number]
type RecordData = Record<string, unknown>
const MEDIA = { video:'Video', short:'Short', tutorial:'Tutorial', demo:'Demonstration', experiment:'Experiment', research:'Research report', announcement:'Announcement', live:'Live stream' }
const QUOTATION = { draft:'Draft', published:'Published', withdrawn:'Withdrawn' }

function fromForm(kind: StaffForm, form: FormData): RecordData {
  const value = (key: string) => String(form.get(key) ?? '').trim()
  if (kind === 'products') {
    const specs: Array<[string,string]> = []
    for (const line of value('specs').split('\n')) {
      if (!line.trim()) continue
      const separator = line.indexOf(':')
      const label = line.slice(0, separator).trim()
      const entry = line.slice(separator + 1).trim()
      if (separator <= 0 || !label || !entry || specs.some(([existing]) => existing === label)) {
        throw new Error('Enter one unique specification per line, in the format Label: value.')
      }
      specs.push([label, entry])
    }
    return { slug:value('slug'), name:value('name'), category:value('category'), status:value('status'),
      summary:value('summary'), specs:Object.fromEntries(specs), published:form.has('published') }
  }
  if (kind === 'media') {
    const url = new URL(value('url'))
    if (url.protocol !== 'https:' || url.username || url.password) throw new Error('Enter a public HTTPS link.')
    return { title:value('title'), kind:value('kind'), url:url.href, published:form.has('published') }
  }
  const amount = Number(value('amount'))
  if (!value('amount') || !Number.isFinite(amount) || amount < 0 || amount > 9999999999.99) throw new Error('Enter a valid quotation amount.')
  if (value('status') === 'published' && (!value('valid_until') || value('valid_until') < new Date().toISOString().slice(0,10))) {
    throw new Error('Set a current validity date before publishing.')
  }
  return { request_id:value('request_id'), amount, currency:value('currency').toUpperCase(),
    status:value('status'), valid_until:value('valid_until') || null, notes:value('notes') }
}

export default function StaffRecordForm({ kind, record, save, close }: {
  kind: StaffForm; record: RecordData; save: (record: RecordData) => Promise<void>; close: () => void
}) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [requests, setRequests] = useState<Array<{id:string; reference:string}>>([])
  const [requestsError, setRequestsError] = useState(false)
  useEffect(() => {
    if (kind !== 'quotations' || !supabase || record.request_id) return
    const controller = new AbortController()
    void (async () => {
      const { data, error } = await supabase.from('design_requests').select('id,reference')
        .order('created_at', { ascending: false }).limit(100).abortSignal(controller.signal)
      if (!controller.signal.aborted) { setRequests(data ?? []); setRequestsError(Boolean(error)) }
    })()
    return () => controller.abort()
  }, [kind, record.request_id])

  const initial = (key: string, fallback = '') => typeof record[key] === 'string' || typeof record[key] === 'number' ? String(record[key]) : fallback
  const specs = record.specs && typeof record.specs === 'object' && !Array.isArray(record.specs) ? Object.entries(record.specs) : []
  const options = (entries: Record<string,string>) => Object.entries(entries).map(([value,label]) => <option key={value} value={value}>{label}</option>)
  const lockedQuote = kind === 'quotations' && Boolean(record.customer_decision)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy || lockedQuote) return
    setError('')
    setBusy(true)
    try { await save(fromForm(kind, new FormData(event.currentTarget))) }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Could not save this record.') }
    finally { setBusy(false) }
  }

  return (
    <div className="modal-back" role="dialog" aria-modal="true" aria-labelledby="staff-record-title">
      <form className="modal stack" onSubmit={submit}>
        <h3 id="staff-record-title">{record.id ? 'Edit' : 'New'} {{ products:'product', media:'media item', quotations:'quotation' }[kind]}</h3>
        <fieldset className="stack" disabled={busy || lockedQuote} style={{ border:0, margin:0, padding:0, minWidth:0 }}>
          {kind === 'products' && <>
            <label className="field"><span>Name</span><input name="name" required maxLength={120} defaultValue={initial('name')} /></label>
            <label className="field"><span>URL slug</span><input name="slug" required pattern="[a-z0-9]+(-[a-z0-9]+)*" defaultValue={initial('slug')} placeholder="desktop-companion" /></label>
            <label className="field"><span>Category</span><select name="category" defaultValue={initial('category','custom')}>{CATEGORIES.map(category => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label>
            <label className="field"><span>Availability</span><select name="status" defaultValue={initial('status','concept')}>{options(Object.fromEntries(Object.entries(STATUS_INFO).map(([id,status]) => [id,status.label])))}</select></label>
            <label className="field"><span>Summary</span><textarea name="summary" required maxLength={1500} rows={3} defaultValue={initial('summary')} /></label>
            <label className="field"><span>Verified specifications, one per line</span><textarea name="specs" rows={4} defaultValue={specs.map(([label,entry]) => `${label}: ${String(entry)}`).join('\n')} /></label>
          </>}
          {kind === 'media' && <>
            <label className="field"><span>Title</span><input name="title" required maxLength={160} defaultValue={initial('title')} /></label>
            <label className="field"><span>Type</span><select name="kind" defaultValue={initial('kind','video')}>{options(MEDIA)}</select></label>
            <label className="field"><span>Public media URL</span><input name="url" type="url" required defaultValue={initial('url')} /></label>
          </>}
          {kind !== 'quotations' && <label className="check"><input name="published" type="checkbox" defaultChecked={Boolean(record.published)} /><span>Publish on the public site</span></label>}
          {kind === 'quotations' && <>
            {record.request_id ? <input type="hidden" name="request_id" value={initial('request_id')} /> :
              <label className="field"><span>Design request</span><select name="request_id" required defaultValue=""><option value="">Choose a request</option>{requests.map(request => <option key={request.id} value={request.id}>{request.reference}</option>)}</select></label>}
            {requestsError && <p className="notice err">Design requests could not be loaded.</p>}
            <div className="grid2">
              <label className="field"><span>Quoted amount</span><input type="number" min="0" max="9999999999.99" step="0.01" name="amount" required defaultValue={initial('amount')} /></label>
              <label className="field"><span>Currency</span><input name="currency" required pattern="[A-Za-z]{3}" defaultValue={initial('currency','AED')} /></label>
            </div>
            <label className="field"><span>Valid through</span><input type="date" name="valid_until" defaultValue={initial('valid_until')} /></label>
            <label className="field"><span>Status</span><select name="status" defaultValue={initial('status','draft')}>{options(QUOTATION)}</select></label>
            <label className="field"><span>Notes to customer</span><textarea rows={3} name="notes" maxLength={4000} defaultValue={initial('notes')} /></label>
          </>}
        </fieldset>
        {lockedQuote && <p className="notice">The customer has responded to this quotation.</p>}
        {error && <p className="notice err" role="alert">{error}</p>}
        <div className="row">
          {!lockedQuote && <button className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>}
          <button className="btn" type="button" disabled={busy} onClick={close}>{lockedQuote ? 'Close' : 'Cancel'}</button>
        </div>
      </form>
    </div>
  )
}
