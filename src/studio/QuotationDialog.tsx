import { useState } from 'react'
import { useStudio } from './store'
import { validateDesign, hasBlockingErrors, ENGINEERING_NOTICE } from './compat'
import { syncCloud } from './persistence'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { quotationSchema } from '../lib/validation'
import { Link } from 'react-router-dom'
import { getPart } from './registry'

export function QuotationDialog({ onClose }: { onClose: () => void }) {
  const { user } = useAuth()
  const design = useStudio(s => s.design)
  const [f, setF] = useState({ intendedUse: '', requirements: '', quantity: '1', country: 'United Arab Emirates' })
  const [err, setErr] = useState<Record<string, string>>({})
  const [state, setState] = useState<'idle' | 'sending' | 'done' | 'error'>('idle')
  const [ref, setRef] = useState(''); const [msg, setMsg] = useState('')
  const issues = validateDesign(design); const blocked = hasBlockingErrors(issues) || design.parts.length === 0

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    const parsed = quotationSchema.safeParse(f)
    if (!parsed.success) { setErr(Object.fromEntries(parsed.error.issues.map(i => [String(i.path[0]), i.message]))); return }
    setErr({}); setState('sending'); setMsg('')
    if (!supabase || !user) return
    // Ensure the design exists in the private cloud account before referencing it.
    const sync = await syncCloud(design, user.id, true)
    if (sync.kind === 'conflict') { setState('error'); setMsg('Your cloud copy changed on another device. Resolve the save conflict in the Studio first.'); return }
    if (sync.kind !== 'synced') { setState('error'); setMsg(sync.kind === 'failed' ? sync.message : 'Could not save the design to your account. Check your connection and retry.'); return }
    useStudio.setState(s => ({ design: { ...s.design, meta: { ...s.design.meta, cloudRev: sync.cloudRev, ownerId: user.id } }, save: 'saved' }))
    const { data, error } = await supabase.from('design_requests').insert({
      design_id: design.id, owner_id: user.id, snapshot: design, intended_use: parsed.data.intendedUse, requirements: parsed.data.requirements || null,
      quantity: parsed.data.quantity, country: parsed.data.country, status: 'submitted',
    }).select('reference').single()
    if (error || !data) { setState('error'); setMsg(error?.message ?? 'Submission failed.'); return }
    setRef(data.reference); setState('done')
  }

  const counts = design.parts.reduce<Record<string, number>>((a, p) => { const n = getPart(p.defId).name; a[n] = (a[n] ?? 0) + 1; return a }, {})
  return (
    <div className="modal-back" role="dialog" aria-modal="true" aria-labelledby="qd-title">
      <div className="modal">
        <div className="row between"><h2 id="qd-title">Request a quotation</h2><button className="btn btn-ghost" onClick={onClose} aria-label="Close">✕</button></div>
        {!supabase ? <p className="notice warn">The ROQIOT backend is not configured in this deployment, so quotation requests cannot be submitted yet. Your design is saved on this device.</p>
          : !user ? <p className="notice">Please <Link to="/auth?next=/studio">sign in or create an account</Link> to submit. Your current design will be kept and moved to your account.</p>
          : state === 'done' ? (<div><p className="notice ok">Request submitted. Your reference is <strong>{ref}</strong>. It now appears in your dashboard and is queued for engineering review. This is not an order and no price is committed.</p><div className="row"><Link className="btn btn-primary" to="/dashboard/requests">View in dashboard</Link><button className="btn" onClick={onClose}>Close</button></div></div>)
          : (<form onSubmit={submit} noValidate>
            <h3>1 · Review components</h3>
            <ul className="plain small">{Object.entries(counts).map(([n, c]) => <li key={n}>{c}× {n}</li>)}{design.parts.length === 0 && <li>No components yet.</li>}</ul>
            <h3>2 · Compatibility</h3>
            {issues.filter(i => i.severity !== 'info').length === 0 ? <p className="small">No compatibility issues detected.</p> : <ul className="plain small">{issues.map((i, k) => <li key={k} className={`issue ${i.severity}`}>{i.message}</li>)}</ul>}
            {blocked && <p className="notice warn">Resolve the errors above before submitting.</p>}
            <h3>3 · Details</h3>
            <label className="field"><span>Intended use *</span><textarea value={f.intendedUse} onChange={e => setF({ ...f, intendedUse: e.target.value })} rows={3} aria-invalid={!!err.intendedUse} />{err.intendedUse && <em className="err">{err.intendedUse}</em>}</label>
            <label className="field"><span>Additional requirements (optional)</span><textarea value={f.requirements} onChange={e => setF({ ...f, requirements: e.target.value })} rows={3} /></label>
            <div className="grid2">
              <label className="field"><span>Quantity *</span><input inputMode="numeric" value={f.quantity} onChange={e => setF({ ...f, quantity: e.target.value })} />{err.quantity && <em className="err">{err.quantity}</em>}</label>
              <label className="field"><span>Delivery country *</span><input value={f.country} onChange={e => setF({ ...f, country: e.target.value })} />{err.country && <em className="err">{err.country}</em>}</label>
            </div>
            <p className="small muted">{ENGINEERING_NOTICE} Pricing, production, payment, shipping and warranty are decided by NAJAH AI after review.</p>
            {state === 'error' && <p className="notice err" role="alert">{msg}</p>}
            <button className="btn btn-primary" disabled={blocked || state === 'sending'}>{state === 'sending' ? 'Submitting…' : 'Submit quotation request'}</button>
          </form>)}
      </div>
    </div>
  )
}
