import { Link } from 'react-router-dom'
import { useSeo } from '../lib/seo'
import { FAQ } from '../content/faq'
import { useAuth } from '../lib/auth'
const SECTIONS = [['Setup guides', 'Published together with the first available product.'], ['Documentation', 'Robot Studio help is below; product manuals will follow.'], ['Troubleshooting', 'See Robot Studio tips below.'], ['Warranty', 'Pending company approval.'], ['Maintenance', 'Published together with the first available product.']]
export default function Support() {
  useSeo('Support', 'ROQIOT support: FAQ, guides, troubleshooting, warranty and support requests.')
  const { user } = useAuth()
  return (<div className="container section prose"><h1>Support</h1>
    <div className="cards wide">{SECTIONS.map(([t, d]) => <div className="card" key={t}><h3>{t}</h3><p>{d}</p></div>)}</div>
    <h2>Frequently asked questions</h2>{FAQ.map(f => <details key={f.q}><summary>{f.q}</summary><p>{f.a}</p></details>)}
    <h2>Robot Studio troubleshooting</h2><ul><li><strong>The 3D view is blank or says WebGL is unavailable:</strong> enable hardware acceleration in your browser and update it.</li><li><strong>A part will not attach:</strong> purple points show where it fits; each part only fits specific attachment points.</li><li><strong>“Offline — changes will sync”:</strong> your work is safe on this device and uploads automatically when you reconnect.</li><li><strong>The scene feels slow:</strong> ROQIOT lowers render quality automatically; closing other tabs also helps.</li></ul>
    <h2>Contact support</h2>{user ? <p>Open a request from your <Link to="/dashboard/support">dashboard</Link> to track it.</p> : <p><Link to="/auth?next=/dashboard/support">Sign in</Link> to open a tracked support request, or <Link to="/contact">use the contact form</Link>.</p>}</div>)
}
