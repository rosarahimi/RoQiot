import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useSeo } from '../lib/seo'
import { CATEGORIES, ROBOTS, STATUS_INFO, type RobotCategory, type RobotStatus } from '../content/catalog'
import { robotImg } from './Home'

export default function Robots() {
  useSeo('Robots', 'ROQIOT robot catalogue: desktop, educational, drones, robotic dogs, humanoid and custom robots.')
  const [sp, setSp] = useSearchParams()
  const [q, setQ] = useState(''); const [sort, setSort] = useState<'name' | 'updated'>('name')
  const cat = (sp.get('category') ?? 'all') as RobotCategory | 'all'; const status = (sp.get('status') ?? 'all') as RobotStatus | 'all'
  const set = (k: string, v: string) => { const n = new URLSearchParams(sp); v === 'all' ? n.delete(k) : n.set(k, v); setSp(n, { replace: true }) }
  const list = useMemo(() => ROBOTS.filter(r => (cat === 'all' || r.category === cat) && (status === 'all' || r.status === status) && `${r.name} ${r.summary}`.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => sort === 'name' ? a.name.localeCompare(b.name) : b.updated.localeCompare(a.updated)), [q, cat, status, sort])
  return (
    <div className="container section">
      <h1>Robots</h1><p className="lead">Every entry is labelled so you can tell research subjects, prototypes and concepts from products genuinely available for sale.</p>
      <div className="filters" role="search">
        <input type="search" placeholder="Search robots" aria-label="Search robots" value={q} onChange={e => setQ(e.target.value)} />
        <select aria-label="Category" value={cat} onChange={e => set('category', e.target.value)}><option value="all">All categories</option>{CATEGORIES.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        <select aria-label="Status" value={status} onChange={e => set('status', e.target.value)}><option value="all">All statuses</option>{Object.entries(STATUS_INFO).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select>
        <select aria-label="Sort" value={sort} onChange={e => setSort(e.target.value as 'name' | 'updated')}><option value="name">Sort: name</option><option value="updated">Sort: recently updated</option></select>
      </div>
      <p className="muted" aria-live="polite">{list.length} result{list.length === 1 ? '' : 's'}</p>
      <div className="cards">{list.map(r => (
        <Link key={r.id} to={`/robots/${r.id}`} className="card product">
          <div className="thumb">{robotImg(r.id) && <img src={robotImg(r.id)!} alt="" loading="lazy" onError={e => ((e.target as HTMLImageElement).style.display = 'none')} />}</div>
          <span className={`badge ${r.status}`}>{STATUS_INFO[r.status].label}</span><h3>{r.name}</h3><p>{r.summary}</p></Link>))}</div>
      {!list.length && <p className="notice">No robots match your filters.</p>}
    </div>)
}
