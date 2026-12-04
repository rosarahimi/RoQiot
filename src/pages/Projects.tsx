import { Link } from 'react-router-dom'
import { useSeo } from '../lib/seo'
import { PROJECTS } from '../content/projects'
export default function Projects() {
  useSeo('Projects', 'ROQIOT original robotics projects, development progress and prototypes.')
  return (<div className="container section"><h1>Projects</h1><p className="lead">Our original work and its honest status. Photos, videos and documentation are added as milestones are reached.</p>
    <div className="cards">{PROJECTS.map(p => <Link key={p.slug} to={`/projects/${p.slug}`} className="card"><span className="badge">{p.status}</span><h3>{p.name}</h3><p>{p.summary}</p></Link>)}</div></div>)
}
