import { Link, useParams } from 'react-router-dom'
import { useSeo } from '../lib/seo'
import { PROJECTS } from '../content/projects'
import NotFound from './NotFound'
export default function ProjectPage() {
  const { slug } = useParams(); const p = PROJECTS.find(x => x.slug === slug); useSeo(p?.name ?? 'Project', p?.summary)
  if (!p) return <NotFound />
  return (<div className="container prose section"><p><Link to="/projects">← Projects</Link></p><span className="badge">{p.status}</span><h1>{p.name}</h1><p className="lead">{p.summary}</p>
    <h2>Development timeline</h2><ol className="timeline">{p.timeline.map(t => <li key={t.date}><strong>{t.date}</strong><span>{t.event}</span></li>)}</ol>
    <h2>Documentation</h2>{p.docs.length ? <ul>{p.docs.map(d => <li key={d}>{d}</li>)}</ul> : <p className="muted">No documentation published yet.</p>}
    <h2>Photos & videos</h2><p className="muted">None published yet.</p></div>)
}
