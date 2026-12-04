import { Link, useParams } from 'react-router-dom'
import { useSeo } from '../lib/seo'
import { ARTICLES } from '../content/articles'
import NotFound from './NotFound'

export default function ArticlePage() {
  const { slug } = useParams(); const a = ARTICLES.find(x => x.slug === slug)
  useSeo(a?.title ?? 'Article', a?.summary)
  if (!a) return <NotFound />
  return (
    <article className="container prose section"><p><Link to="/research">← Research</Link></p><span className="badge">{a.category}</span><h1>{a.title}</h1>
      <p className="muted"><time dateTime={a.date}>{new Date(a.date).toLocaleDateString('en-GB', { dateStyle: 'long' })}</time> · ROQIOT editorial</p>
      {a.body.map((p, i) => <p key={i}>{p}</p>)}
      <h2>References</h2>{a.references.length ? <ul>{a.references.map(r => <li key={r.url}><a href={r.url} rel="noopener noreferrer" target="_blank">{r.label}</a></li>)}</ul> : <p className="muted">No external references for this article.</p>}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({ '@context': 'https://schema.org', '@type': 'Article', headline: a.title, datePublished: a.date, publisher: { '@type': 'Organization', name: 'ROQIOT' } }) }} />
    </article>)
}
