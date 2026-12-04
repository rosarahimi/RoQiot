import { useCallback, useEffect, useState } from 'react'
import { Link, NavLink, Navigate, Route, Routes } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { useSeo } from '../lib/seo'
import { listCloud, listLocal, loadCloud } from '../studio/persistence'
import { useStudio } from '../studio/store'
import { backendConfigured } from '../lib/config'
import { STATUSES, StatusBadge } from './shared'

type Row = Record<string, any>
function useRows(table: string, cols = '*', order = 'created_at') {
  const [rows, setRows] = useState<Row[] | null>(null); const [err, setErr] = useState('')
  const load = useCallback(async () => { if (!supabase) return; const { data, error } = await supabase.from(table).select(cols).order(order, { ascending: false }).limit(100); error ? setErr(error.message) : setRows((data ?? []) as unknown as Row[]) }, [table, cols, order])
  useEffect(() => { void load() }, [load]); return { rows, err, reload: load }
}
const Empty = ({ what }: { what: string }) => <p className="muted">No {what} yet.</p>
const Err = ({ e }: { e: string }) => (e ? <p className="notice err" role="alert">{e}</p> : null)

export default function Dashboard() {
  useSeo('Dashboard')
  const { user, ready } = useAuth()
  if (!backendConfigured) return <div className="container section"><h1>Dashboard</h1><p className="notice warn">The dashboard needs the ROQIOT backend, which is not configured in this deployment.</p></div>
  if (!ready) return <div className="container section"><p className="muted">Loading…</p></div>
  if (!user) return <Navigate to="/auth?next=/dashboard" replace />
  const tabs = [['', 'Overview'], ['designs', 'Saved designs'], ['requests', 'Quotations & requests'], ['orders', 'Orders'], ['support', 'Support'], ['profile', 'Profile'], ['security', 'Security']]
  return (
    <div className="container section dash"><h1>Your dashboard</h1>
      <nav className="tabs scroll" aria-label="Dashboard">{tabs.map(([p, l]) => <NavLink key={p} end={p === ''} to={`/dashboard/${p}`.replace(/\/$/, '')} className={({ isActive }) => (isActive ? 'on' : '')}>{l}</NavLink>)}</nav>
      <Routes><Route index element={<Overview />} /><Route path="designs" element={<Designs />} /><Route path="requests" element={<Requests />} /><Route path="orders" element={<Orders />} /><Route path="support" element={<SupportReqs />} /><Route path="profile" element={<Profile />} /><Route path="security" element={<Security />} /></Routes>
    </div>)
}

function Overview() {
  const d = useRows('robot_designs', 'id,name,updated_at', 'updated_at'); const r = useRows('design_requests', 'reference,status,created_at')
  return (<div className="stack"><div className="cards"><div className="card"><h3>{d.rows?.length ?? '—'}</h3><p>Cloud designs</p></div><div className="card"><h3>{r.rows?.length ?? '—'}</h3><p>Requests submitted</p></div></div>
    <h2>Recent activity</h2><Err e={d.err || r.err} />
    <ul className="plain list">{[...(d.rows ?? []).map(x => ({ t: x.updated_at, s: `Design “${x.name}” updated` })), ...(r.rows ?? []).map(x => ({ t: x.created_at, s: `Request ${x.reference} · ${STATUSES[x.status] ?? x.status}` }))].sort((a, b) => b.t.localeCompare(a.t)).slice(0, 8).map((x, i) => <li key={i}>{x.s}<small>{new Date(x.t).toLocaleString()}</small></li>)}</ul>
    <Link className="btn btn-primary" to="/studio">Open Robot Studio</Link></div>)
}

function Designs() {
  const st = useStudio(); const [cloud, setCloud] = useState<Awaited<ReturnType<typeof listCloud>>>([]); const [local, setLocal] = useState<Awaited<ReturnType<typeof listLocal>>>([]); const [err, setErr] = useState('')
  useEffect(() => { listCloud().then(setCloud).catch(e => setErr(e.message)); void listLocal().then(setLocal) }, [])
  const del = async (id: string) => { if (!confirm('Delete this design from your account? This cannot be undone.')) return; const { error } = await supabase!.from('robot_designs').delete().eq('id', id); error ? setErr(error.message) : setCloud(c => c.filter(x => x.id !== id)) }
  return (<div className="stack"><h2>Saved robot designs</h2><Err e={err} />
    <ul className="plain list">{cloud.map(c => <li key={c.id}><Link to="/studio" onClick={async () => { const r = await loadCloud(c.id); if (r) st.loadDesign(r.design) }}>{c.name}</Link><small>Updated {new Date(c.updated_at).toLocaleString()} · rev {c.rev}</small><button className="btn btn-sm btn-danger" onClick={() => del(c.id)}>Delete</button></li>)}{!cloud.length && <li className="muted">No designs in your account yet.</li>}</ul>
    <h3>Drafts on this device</h3><ul className="plain list">{local.map(d => <li key={d.id}><Link to="/studio" onClick={() => st.loadDesign(d)}>{d.name}</Link><small>{d.meta.cloudRev ? 'Synced' : 'Not yet synced'} · {new Date(d.meta.updatedAt).toLocaleString()}</small></li>)}{!local.length && <li className="muted">No local drafts.</li>}</ul></div>)
}

function Requests() {
  const r = useRows('design_requests', 'id,reference,status,quantity,intended_use,created_at,updated_at'); const q = useRows('quotations', 'id,request_id,amount,currency,valid_until,status,notes,created_at')
  const act = async (id: string, status: 'approved' | 'declined') => { const { error } = await supabase!.rpc('respond_to_quotation', { q: id, decision: status }); if (!error) q.reload() }
  return (<div className="stack"><h2>Customization requests</h2><Err e={r.err} />
    {r.rows?.length ? <table className="table"><thead><tr><th>Reference</th><th>Status</th><th>Qty</th><th>Submitted</th></tr></thead><tbody>{r.rows.map(x => <tr key={x.id}><td>{x.reference}</td><td><StatusBadge s={x.status} /></td><td>{x.quantity}</td><td>{new Date(x.created_at).toLocaleDateString()}</td></tr>)}</tbody></table> : <Empty what="requests" />}
    <h2>Quotations</h2><Err e={q.err} />
    {q.rows?.length ? <ul className="plain list">{q.rows.map(x => <li key={x.id}><span><strong>{x.amount} {x.currency}</strong> · valid until {x.valid_until ?? '—'}</span><small>{x.notes}</small>{x.status === 'published' ? <span className="row"><button className="btn btn-sm btn-primary" onClick={() => act(x.id, 'approved')}>Accept</button><button className="btn btn-sm" onClick={() => act(x.id, 'declined')}>Decline</button></span> : <small>{x.status}</small>}</li>)}</ul> : <p className="muted">Quotations appear here once ROQIOT has reviewed a request and NAJAH AI approves a price.</p>}</div>)
}
function Orders() {
  const o = useRows('orders', 'id,reference,status,created_at'); const ev = useRows('order_events', 'id,order_id,status,note,created_at')
  return (<div className="stack"><h2>Order history & status</h2><Err e={o.err} />{o.rows?.length ? o.rows.map(x => <div key={x.id} className="card"><h3>{x.reference} <StatusBadge s={x.status} /></h3><ol className="timeline">{(ev.rows ?? []).filter(e => e.order_id === x.id).map(e => <li key={e.id}><strong>{STATUSES[e.status] ?? e.status}</strong><span>{e.note ?? ''} <small>{new Date(e.created_at).toLocaleString()}</small></span></li>)}</ol></div>) : <Empty what="orders" />}</div>)
}
function SupportReqs() {
  const s = useRows('support_requests', 'id,subject,status,created_at'); const [subject, setSubject] = useState(''); const [body, setBody] = useState(''); const [err, setErr] = useState(''); const { user } = useAuth()
  const create = async (e: React.FormEvent) => { e.preventDefault(); if (subject.trim().length < 4 || body.trim().length < 10) return setErr('Please add a subject and a description.'); const { error } = await supabase!.from('support_requests').insert({ owner_id: user!.id, subject: subject.trim(), body: body.trim() }); if (error) return setErr(error.message); setSubject(''); setBody(''); setErr(''); s.reload() }
  return (<div className="stack"><h2>Support requests</h2><Err e={s.err} />{s.rows?.length ? <ul className="plain list">{s.rows.map(x => <li key={x.id}>{x.subject}<small>{x.status} · {new Date(x.created_at).toLocaleDateString()}</small></li>)}</ul> : <Empty what="support requests" />}
    <form onSubmit={create} className="stack form"><h3>New request</h3><label className="field"><span>Subject</span><input value={subject} onChange={e => setSubject(e.target.value)} maxLength={140} /></label><label className="field"><span>Description</span><textarea rows={4} value={body} onChange={e => setBody(e.target.value)} maxLength={4000} /></label><Err e={err} /><button className="btn btn-primary">Submit</button></form></div>)
}
function Profile() {
  const { user } = useAuth(); const [name, setName] = useState(''); const [phone, setPhone] = useState(''); const [msg, setMsg] = useState('')
  useEffect(() => { void supabase!.from('profiles').select('full_name,phone').eq('id', user!.id).maybeSingle().then(({ data }) => { setName(data?.full_name ?? ''); setPhone(data?.phone ?? '') }) }, [])
  const save = async (e: React.FormEvent) => { e.preventDefault(); const { error } = await supabase!.from('profiles').update({ full_name: name.trim(), phone: phone.trim() || null }).eq('id', user!.id); setMsg(error ? error.message : 'Saved.') }
  return (<form onSubmit={save} className="stack form narrow"><h2>Profile settings</h2><p className="muted">Signed in as {user!.email ?? user!.phone}</p><label className="field"><span>Full name</span><input value={name} onChange={e => setName(e.target.value)} maxLength={120} /></label><label className="field"><span>Phone</span><input value={phone} onChange={e => setPhone(e.target.value)} placeholder="+971…" /></label><button className="btn btn-primary">Save</button>{msg && <p role="status">{msg}</p>}</form>)
}
function Security() {
  const { user } = useAuth(); const dev = useRows('user_devices', 'id,label,last_seen_at', 'last_seen_at'); const [msg, setMsg] = useState(''); const [pw, setPw] = useState('')
  const thisDev = localStorage.getItem('roqiot.deviceId')
  const others = async () => { const { error } = await supabase!.auth.signOut({ scope: 'others' }); if (!error) await supabase!.from('user_devices').delete().neq('id', thisDev ?? ''); setMsg(error ? error.message : 'Signed out of all other devices.'); dev.reload() }
  const change = async (e: React.FormEvent) => { e.preventDefault(); const { error } = await supabase!.auth.updateUser({ password: pw }); setMsg(error ? error.message : 'Password updated.'); setPw('') }
  const del = async () => { if (!confirm('Request deletion of your account and all data? ROQIOT will process it and confirm.')) return; const { error } = await supabase!.from('deletion_requests').insert({ user_id: user!.id }); setMsg(error ? error.message : 'Deletion requested. We will confirm once it is complete.') }
  const exp = async () => { const [d, r] = await Promise.all([supabase!.from('robot_designs').select('*'), supabase!.from('design_requests').select('*')]); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify({ designs: d.data, requests: r.data }, null, 2)], { type: 'application/json' })); a.download = 'roqiot-my-data.json'; a.click() }
  return (<div className="stack"><h2>Security</h2>{msg && <p className="notice" role="status">{msg}</p>}
    <form onSubmit={change} className="stack form narrow"><label className="field"><span>Change password</span><input type="password" autoComplete="new-password" value={pw} onChange={e => setPw(e.target.value)} /></label><button className="btn" disabled={pw.length < 10}>Update password</button></form>
    <h3>Connected devices</h3><ul className="plain list">{dev.rows?.map(d => <li key={d.id}>{d.id === thisDev ? 'This device — ' : ''}{String(d.label).slice(0, 90)}<small>Last active {new Date(d.last_seen_at).toLocaleString()}</small></li>)}</ul>
    <div className="row"><button className="btn" onClick={others}>Sign out of other devices</button><button className="btn" onClick={() => supabase!.auth.signOut()}>Sign out</button></div>
    <p className="small muted">Passkeys are not available yet.</p><h3>Your data</h3><div className="row"><button className="btn" onClick={exp}>Download my data</button><button className="btn btn-danger" onClick={del}>Request account deletion</button></div></div>)
}
