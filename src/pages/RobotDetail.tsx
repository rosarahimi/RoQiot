import { Link, useParams } from 'react-router-dom'
import { useSeo } from '../lib/seo'
import { CATEGORIES, ROBOTS, STATUS_INFO } from '../content/catalog'
import { robotImg } from './Home'
import NotFound from './NotFound'
import InquiryForm from '../components/InquiryForm'
import { usePublishedRobots } from '../content/usePublishedRobots'

export default function RobotDetail() {
  const { id } = useParams()
  const { robots, loading, failed } = usePublishedRobots()
  const r = robots.find(x => x.id === id)
  useSeo(r?.name ?? 'Robot', r?.summary)
  if (!r && loading) return <p className="container section" role="status">Loading robot details…</p>
  if (!r && failed) return <p className="container section notice warn">This listing is temporarily unavailable.</p>
  if (!r) return <NotFound />
  const image = ROBOTS.some(entry => entry.id === r.id) ? robotImg(r.id) : r.image
  const cat = CATEGORIES.find(c => c.id === r.category)!
  return (
    <div className="container section">
      <p><Link to="/robots">← Robots</Link></p>
      <div className="split">
        <div className="thumb big">{image && <img src={image} alt={`3D render of ${r.name}`} onError={e => ((e.target as HTMLImageElement).style.display = 'none')} />}</div>
        <div><span className={`badge ${r.status}`}>{STATUS_INFO[r.status].label}</span><h1>{r.name}</h1><p className="muted">{cat.name}</p><p>{r.summary}</p>
          <p className="notice small">{STATUS_INFO[r.status].help} Availability: {r.status === 'available' ? 'in stock status provided by NAJAH AI' : 'not currently for sale'}.</p>
          <div className="row">{r.template && <Link className="btn btn-primary" to={`/studio?template=${r.template}`}>Open in Robot Studio</Link>}<Link className="btn" to="/studio">Build your own</Link><Link className="btn" to={`/contact?topic=demo&robot=${encodeURIComponent(r.id)}`}>Request a demo</Link></div>
          <h2>Specifications</h2>{r.specs.length === 0 && <p className="muted">Specifications are pending verification.</p>}<dl className="specs">{r.specs.map(s => <div key={s.label}><dt>{s.label}</dt><dd>{s.value}</dd></div>)}</dl>
          <h2>Videos</h2>{r.videos.length ? null : <p className="muted">No videos published yet.</p>}</div>
      </div>
      <section className="section"><h2>Enquire about this robot</h2><InquiryForm key={r.id} topic="business" robot={r.name} /></section>
    </div>)
}
