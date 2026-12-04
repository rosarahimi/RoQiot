import { Link } from 'react-router-dom'
import { useSeo } from '../lib/seo'
import { CATEGORIES, ROBOTS, STATUS_INFO } from '../content/catalog'
import { PROJECTS } from '../content/projects'
import { ARTICLES } from '../content/articles'
import { config } from '../lib/config'

const base = import.meta.env.BASE_URL
export const robotImg = (id?: string) => id ? `${base}renders/${id}.png` : null

export default function Home() {
  useSeo('ROQIOT', 'Robot sourcing, demonstrations and custom development enquiries from ROQIOT, the robotics brand of NAJAH AI.')
  return (
    <>
      <section className="hero">
        <div className="container hero-grid">
          <div>
            <p className="eyebrow">Robotics by NAJAH AI · United Arab Emirates</p>
            <h1>Robotics sourcing <span className="grad">and custom development.</span></h1>
            <p className="lead">Explore robots for your application, discuss sourcing and demonstrations with ROQIOT, or configure a platform for engineering review.</p>
            <div className="row"><Link className="btn btn-primary btn-lg" to="/robots">Explore the catalogue</Link><Link className="btn btn-lg" to="/contact?topic=business">Discuss procurement</Link><Link className="btn btn-lg" to="/studio">Open Robot Studio</Link></div>
          </div>
          <div className="orbit" aria-hidden="true">
            <span className="ring r1" /><span className="ring r2" /><span className="ring r3" />
            <img src={`${base}brand/roqiot-saturn.png`} alt="" className="orbit-logo" />
            <span className="dot d1" /><span className="dot d2" />
          </div>
        </div>
      </section>

      <section className="section container">
        <header className="section-head"><h2>Robot categories</h2><Link to="/robots">All robots →</Link></header>
        <div className="cards">{CATEGORIES.map(c => <Link key={c.id} to={`/robots?category=${c.id}`} className="card"><h3>{c.name}</h3><p>{c.blurb}</p></Link>)}</div>
        <p className="muted small">The catalogue identifies concepts, research platforms and any products verified for sale by NAJAH AI.</p>
      </section>

      <section className="section alt">
        <div className="container split">
          <div><h2>Configure a robot in 3D</h2>
            <p>Start with a platform, compare finishes and end effectors, then refine your assembly. Submit the saved configuration with your application and delivery requirements for engineering review.</p>
            <Link className="btn btn-primary" to="/studio?template=humanoid">Configure the H1 humanoid</Link></div>
          <div className="feature-shot">{ROBOTS.filter(r => r.template).slice(0, 4).map(r => <Link key={r.id} to={`/studio?template=${r.template}`} className="shot"><img src={robotImg(r.id)!} alt={`3D render of ${r.name}`} loading="lazy" onError={e => ((e.target as HTMLImageElement).style.display = 'none')} /><span>{r.name}</span></Link>)}</div>
        </div>
      </section>

      <section className="section container">
        <header className="section-head"><h2>Featured projects</h2><Link to="/projects">All projects →</Link></header>
        <div className="cards">{PROJECTS.map(p => <Link key={p.slug} to={`/projects/${p.slug}`} className="card"><span className="badge">{p.status}</span><h3>{p.name}</h3><p>{p.summary}</p></Link>)}</div>
      </section>

      <section className="section container">
        <header className="section-head"><h2>Research & learning</h2><Link to="/research">All articles →</Link></header>
        <div className="cards">{ARTICLES.map(a => <Link key={a.slug} to={`/research/${a.slug}`} className="card"><span className="badge">{a.category}</span><h3>{a.title}</h3><p>{a.summary}</p></Link>)}</div>
      </section>

      <section className="section alt"><div className="container split">
        <div><h2>Videos & media</h2><p>Tutorials, experiments and announcements will appear here as they are published.</p>
          {config.social.youtube ? <a className="btn" href={config.social.youtube} target="_blank" rel="noopener noreferrer">Visit our YouTube channel</a> : <Link className="btn" to="/media">Media hub</Link>}</div>
        <div><h2>Partnerships</h2><p>We are open to conversations with manufacturers, technology partners and distributors. Relationships are announced only after NAJAH AI verifies and approves them.</p><Link className="btn" to="/partners">Partner with ROQIOT</Link></div>
      </div></section>
      <p className="container muted small" style={{ paddingBlock: 24 }}>Status labels: {Object.values(STATUS_INFO).map(s => s.label).join(' · ')}.</p>
    </>
  )
}
