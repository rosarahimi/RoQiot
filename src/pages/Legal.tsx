import { Link, useParams } from 'react-router-dom'
import { useSeo } from '../lib/seo'
import { LEGAL } from '../content/faq'
import NotFound from './NotFound'
export default function Legal() {
  const { slug } = useParams(); const p = LEGAL.find(l => l.slug === slug); useSeo(p?.title ?? 'Legal')
  if (!p) return <NotFound />
  return (<div className="container prose section"><h1>{p.title}</h1>
    <p className="notice warn"><strong>Pending company approval.</strong> This document has not been published by NAJAH AI. No legal terms apply from this placeholder page.</p>
    <p>The final text will be supplied by NAJAH AI’s authorised personnel. Legal pages are content-managed (site settings in the admin area) so they can be published without a code change.</p>
    <p className="small muted">Other policies: {LEGAL.filter(l => l.slug !== slug).map(l => <span key={l.slug}><Link to={`/legal/${l.slug}`}>{l.title}</Link>{' · '}</span>)}</p></div>)
}
