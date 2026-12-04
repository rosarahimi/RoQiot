import { useCallback, useEffect, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { useSeo } from '../lib/seo'
import { STATUSES } from './shared'
import StaffRecordForm, { STAFF_FORMS } from '../components/StaffRecordForm'

type Row = Record<string, any>
const INQUIRY_STATUSES = { new: 'New', in_review: 'In review', replied: 'Replied', closed: 'Closed' }
interface Section { id: string; label: string; table: string; cols: string; status?: boolean; editable?: boolean; adminOnly?: boolean; order?: string; template?: Row }
const SECTIONS: Section[] = [
  { id: 'requests', label: 'Design requests', table: 'design_requests', cols: 'id,reference,status,quantity,country,intended_use,requirements,created_at', status: true, order: 'created_at' },
  { id: 'quotations', label: 'Quotations', table: 'quotations', cols: 'id,request_id,amount,currency,valid_until,status,customer_decision,notes,created_at', editable: true, template: { request_id: '', amount: 0, currency: 'AED', status: 'draft', notes: '' } },
  { id: 'orders', label: 'Orders', table: 'orders', cols: 'id,reference,status,owner_id,created_at', status: true },
  { id: 'support', label: 'Support requests', table: 'support_requests', cols: 'id,subject,body,status,created_at' },
  { id: 'inquiries', label: 'Contact inquiries', table: 'contact_inquiries', cols: 'id,kind,name,email,phone,topic,message,status,created_at', status: true },
  { id: 'products', label: 'Products', table: 'products', cols: 'id,slug,name,category,status,summary,specs,published', editable: true, template: { slug: '', name: '', category: 'custom', status: 'concept', summary: '', published: false } },
  { id: 'categories', label: 'Categories', table: 'robot_categories', cols: 'id,slug,name,description', editable: true, template: { slug: '', name: '', description: '' }, order: 'name' },
  { id: 'components', label: 'Robot components', table: 'robot_components', cols: 'id,def_id,name,category,verified,spec', editable: true, template: { def_id: '', name: '', category: '', verified: false, spec: {} }, order: 'name' },
  { id: 'compat', label: 'Compatibility rules', table: 'compatibility_rules', cols: 'id,rule_key,severity,description,config', editable: true, template: { rule_key: '', severity: 'error', description: '', config: {} }, order: 'rule_key' },
  { id: 'articles', label: 'Articles', table: 'articles', cols: 'id,slug,title,category,summary,body,published,published_at', editable: true, template: { slug: '', title: '', category: 'Education', summary: '', body: '', published: false } },
  { id: 'media', label: 'Media', table: 'media_items', cols: 'id,kind,title,url,published', editable: true, template: { kind: 'video', title: '', url: '', published: false } },
  { id: 'settings', label: 'Website content & settings', table: 'site_settings', cols: 'key,value,updated_at', editable: true, adminOnly: true, template: { key: '', value: {} }, order: 'key' },
  { id: 'users', label: 'Users & roles', table: 'profiles', cols: 'id,full_name,phone,created_at', adminOnly: true },
  { id: 'audit', label: 'Audit log', table: 'audit_logs', cols: 'id,actor_id,action,table_name,row_id,created_at', adminOnly: true },
]

export default function Admin() {
  useSeo('Administration')
  const { user, ready, isStaff, roles } = useAuth()
  const [sec, setSec] = useState(SECTIONS[0])
  if (!supabase) return <div className="container section"><h1>Administration</h1><p className="notice warn">The backend is not configured.</p></div>
  if (!ready) return <div className="container section"><p className="muted">Loading…</p></div>
  if (!user) return <Navigate to="/auth?next=/admin" replace />
  if (!isStaff) return <div className="container section"><h1>Not authorised</h1><p>Your account does not have administrative access. Access is granted by NAJAH AI administrators and is enforced on the server.</p></div>
  const isAdmin = roles.includes('admin')
  return (
    <div className="container section admin"><h1>Administration</h1><p className="muted small">Signed in as {user.email ?? user.phone} · roles: {roles.join(', ')}. All changes are audit-logged on the server.</p>
      <div className="admin-grid"><nav aria-label="Admin sections" className="stack">{SECTIONS.filter(s => !s.adminOnly || isAdmin).map(s => <button key={s.id} className={`tree-item ${sec.id === s.id ? 'on' : ''}`} onClick={() => setSec(s)}>{s.label}</button>)}</nav>
        <SectionView key={sec.id} sec={sec} isAdmin={isAdmin} /></div></div>)
}

function SectionView({ sec, isAdmin }: { sec: Section; isAdmin: boolean }) {
  const inquiries = sec.id === 'inquiries'
  const formKind = STAFF_FORMS.find(kind => kind === sec.id)
  const [detail, setDetail] = useState<Row | null>(null)
  const [pendingStatus, setPendingStatus] = useState<string | null>(null)
  const [rows, setRows] = useState<Row[] | null>(null); const [err, setErr] = useState(''); const [edit, setEdit] = useState<{ row: Row | null; text: string } | null>(null); const [page, setPage] = useState(0)
  const PAGE = 25
  const load = useCallback(async () => {
    const { data, error } = await supabase!.from(sec.table).select(sec.cols).order(sec.order ?? 'created_at', { ascending: false }).range(page * PAGE, page * PAGE + PAGE - 1)
    error ? setErr(error.message) : (setErr(''), setRows((data ?? []) as unknown as Row[]))
  }, [sec, page])
  useEffect(() => { void load() }, [load])
  const pk = sec.table === 'site_settings' ? 'key' : 'id'
  const setStatus = async (row: Row, status: string) => {
    setPendingStatus(row.id)
    const { data, error } = await supabase!.from(sec.table).update({ status }).eq('id', row.id).select('id,status').maybeSingle()
    setPendingStatus(null)
    if (error || !data) { setErr(error?.message ?? 'Status could not be updated.'); return }
    if (detail?.id === row.id) setDetail({ ...detail, status })
    await load()
  }
  const saveJson = async () => {
    try {
      const obj = JSON.parse(edit!.text); const { error } = edit!.row ? await supabase!.from(sec.table).update(obj).eq(pk, edit!.row[pk]) : await supabase!.from(sec.table).insert(obj)
      if (error) return setErr(error.message); setEdit(null); setErr(''); void load()
    } catch { setErr('Invalid JSON.') }
  }
  const remove = async (row: Row) => { if (!isAdmin || !confirm('Delete this record?')) return; const { error } = await supabase!.from(sec.table).delete().eq(pk, row[pk]); error ? setErr(error.message) : void load() }
  const cols = sec.cols.split(',').filter(column => column !== 'specs').filter(column => !inquiries || !['message', 'phone', 'id'].includes(column))
  const statusOptions = inquiries ? INQUIRY_STATUSES : STATUSES
  return (
    <section aria-label={sec.label}><div className="row between"><h2>{sec.label}</h2>{sec.editable && <button className="btn btn-primary btn-sm" onClick={() => setEdit({ row: null, text: JSON.stringify(sec.template ?? {}, null, 2) })}>New</button>}</div>
      {err && <p className="notice err" role="alert">{err}</p>}
      {!rows ? <p className="muted">Loading…</p> : !rows.length ? <p className="muted">No records.</p> : (
        <div className="table-wrap"><table className="table"><thead><tr>{cols.map(c => <th key={c}>{c}</th>)}<th /></tr></thead>
          <tbody>{rows.map((r, i) => <tr key={r[pk] ?? i}>{cols.map(c => <td key={c}>{c === 'status' && sec.status ? <select value={r.status} aria-label="Status" disabled={pendingStatus === r.id} onChange={e => setStatus(r, e.target.value)}>{Object.entries(statusOptions).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select> : typeof r[c] === 'object' && r[c] !== null ? <code>{JSON.stringify(r[c]).slice(0, 60)}</code> : String(r[c] ?? '').slice(0, 80)}</td>)}
            <td className="row nowrap">{inquiries && <button className="btn btn-sm" onClick={() => setDetail(r)}>Read inquiry</button>}{sec.editable && <button className="btn btn-sm" onClick={() => setEdit({ row: r, text: JSON.stringify(r, null, 2) })}>Edit</button>}{sec.editable && isAdmin && <button className="btn btn-sm btn-danger" onClick={() => remove(r)}>Delete</button>}</td></tr>)}</tbody></table></div>)}
      <div className="row"><button className="btn btn-sm" disabled={page === 0} onClick={() => setPage(page - 1)}>Previous</button><span className="muted">Page {page + 1}</span><button className="btn btn-sm" disabled={(rows?.length ?? 0) < PAGE} onClick={() => setPage(page + 1)}>Next</button></div>
      {detail && <section className="card stack" aria-label="Inquiry details">
        <div className="row between"><h3>{detail.topic} inquiry</h3><button className="btn btn-sm" onClick={() => setDetail(null)}>Close details</button></div>
        <p>From <strong>{detail.name}</strong> · {detail.email}{detail.phone && ` · ${detail.phone}`}</p>
        <p className="muted">Reference: <code>{detail.id}</code></p>
        <p style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{detail.message}</p>
      </section>}
      {edit && formKind && <StaffRecordForm kind={formKind} record={edit.row ?? sec.template ?? {}} close={() => setEdit(null)} save={async values => {
        let query = edit.row
          ? supabase!.from(sec.table).update(values).eq(pk, edit.row[pk])
          : supabase!.from(sec.table).insert(values)
        if (formKind === 'quotations' && edit.row) query = query.is('customer_decision', null)
        const { data, error } = await query.select(pk).maybeSingle()
        if (error || !data) throw new Error(error?.message ?? 'This record could not be saved.')
        setEdit(null)
        await load()
      }} />}
      {edit && !formKind && <div className="modal-back" role="dialog" aria-modal="true"><div className="modal"><h3>{edit.row ? 'Edit record' : 'New record'}</h3><textarea className="code" rows={16} value={edit.text} onChange={e => setEdit({ ...edit, text: e.target.value })} aria-label="Record JSON" /><div className="row"><button className="btn btn-primary" onClick={saveJson}>Save</button><button className="btn" onClick={() => setEdit(null)}>Cancel</button></div></div></div>}
    </section>)
}
