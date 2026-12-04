import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useSeo } from '../lib/seo'
import { CATEGORIES, ROBOTS, STATUS_INFO, type RobotCategory, type RobotStatus } from '../content/catalog'
import { robotImg } from './Home'
import { usePublishedRobots } from '../content/usePublishedRobots'

export default function Robots() {
  useSeo('Robots', 'ROQIOT robot catalogue: desktop, educational, drones, robotic dogs, humanoid and custom robots.')
  const { robots, loading, failed } = usePublishedRobots()
  const [sp, setSp] = useSearchParams()
  const [q, setQ] = useState(''); const [sort, setSort] = useState<'name' | 'updated'>('name')
  const cat = (sp.get('category') ?? 'all') as RobotCategory | 'all'; const status = (sp.get('status') ?? 'all') as RobotStatus | 'all'
  const set = (k: string, v: string) => { const n = new URLSearchParams(sp); v === 'all' ? n.delete(k) : n.set(k, v); setSp(n, { replace: true }) }
  const list = robots.filter(r => (cat === 'all' || r.category === cat) && (status === 'all' || r.status === status) && `${r.name} ${r.summary}`.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => sort === 'name' ? a.name.localeCompare(b.name) : b.updated.localeCompare(a.updated))
  return (
    <div className="container section">
      <h1>Robot catalogue</h1><p className="lead">Review robot platforms by category and availability, or contact ROQIOT about sourcing for your application.</p>
      <p><Link className="btn" to="/contact?topic=business">Discuss procurement</Link></p>
      <div className="filters" role="search">
        <input type="search" placeholder="Search robots" aria-label="Search robots" value={q} onChange={e => setQ(e.target.value)} />
        <select aria-label="Category" value={cat} onChange={e => set('category', e.target.value)}><option value="all">All categories</option>{CATEGORIES.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        <select aria-label="Status" value={status} onChange={e => set('status', e.target.value)}><option value="all">All statuses</option>{Object.entries(STATUS_INFO).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select>
        <select aria-label="Sort" value={sort} onChange={e => setSort(e.target.value as 'name' | 'updated')}><option value="name">Sort: name</option><option value="updated">Sort: recently updated</option></select>
      </div>
      <p className="muted" aria-live="polite">{loading ? 'Checking for current listings. ' : ''}{list.length} result{list.length === 1 ? '' : 's'}</p>
      <div className="cards">{list.map(r => {
        const image = r.image ?? (ROBOTS.some(entry => entry.id === r.id) ? robotImg(r.id) : null)
        return (
        <Link key={r.id} to={`/robots/${r.id}`} className="card product">
          <div className="thumb">{image && <img src={image} alt="" loading="lazy" onError={e => ((e.target as HTMLImageElement).style.display = 'none')} />}</div>
          <span className={`badge ${r.status}`}>{STATUS_INFO[r.status].label}</span><h3>{r.name}</h3><p>{r.summary}</p></Link>)})}</div>
      {failed && <p className="notice warn">The latest catalogue listings are temporarily unavailable. Research and concept entries are still visible.</p>}
      {!loading && !list.length && <p className="notice">No robots match your filters.</p>}
    </div>)
}
