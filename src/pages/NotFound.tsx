import { Link } from 'react-router-dom'
import { useSeo } from '../lib/seo'
export default function NotFound() { useSeo('Page not found'); return <div className="container section"><h1>Page not found</h1><p>The page you are looking for does not exist.</p><Link className="btn btn-primary" to="/">Back to home</Link></div> }
