import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useSeo } from '../lib/seo'
import { ARTICLES } from '../content/articles'

export default function Research() {
  useSeo('Research', 'Robotics articles, technology comparisons and educational resources from ROQIOT.')
  const [q, setQ] = useState(''); const [cat, setCat] = useState('all')
  const list = ARTICLES.filter(a => (cat === 'all' || a.category === cat) && `${a.title} ${a.summary}`.toLowerCase().includes(q.toLowerCase())).sort((a, b) => b.date.localeCompare(a.date))
  return (
    <div className="container section"><h1>Research center</h1><p className="lead">Articles, technology comparisons and educational resources about robotics.</p>
      <div className="filters"><input type="search" placeholder="Search articles" aria-label="Search articles" value={q} onChange={e => setQ(e.target.value)} />
        <select aria-label="Category" value={cat} onChange={e => setCat(e.target.value)}><option value="all">All categories</option>{['Education', 'Comparison', 'Technology', 'News'].map(c => <option key={c}>{c}</option>)}</select></div>
      <div className="cards">{list.map(a => <Link key={a.slug} to={`/research/${a.slug}`} className="card"><span className="badge">{a.category}</span><h3>{a.title}</h3><p>{a.summary}</p><small className="muted"><time dateTime={a.date}>{new Date(a.date).toLocaleDateString('en-GB', { dateStyle: 'long' })}</time></small></Link>)}</div>
      {!list.length && <p className="notice">No articles found.</p>}</div>)
}
