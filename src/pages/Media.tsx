import { useSeo } from '../lib/seo'
import { config } from '../lib/config'
const TYPES = ['YouTube videos', 'YouTube Shorts', 'Robotics tutorials', 'Product demonstrations', 'Experiments', 'Research reports', 'Announcements', 'Live streams']
export default function Media() {
  useSeo('Media', 'ROQIOT videos, shorts, tutorials, experiments and announcements.')
  const links = Object.entries(config.social).filter(([, v]) => v)
  return (<div className="container section"><h1>Media hub</h1><p className="lead">Videos, tutorials, experiments and announcements. Nothing has been published yet; this page will list items as soon as they exist.</p>
    <div className="cards">{TYPES.map(t => <div key={t} className="card"><h3>{t}</h3><p className="muted">No content published yet.</p></div>)}</div>
    <h2>Follow ROQIOT</h2>{links.length ? <p className="row">{links.map(([k, v]) => <a key={k} className="btn" href={v} target="_blank" rel="noopener noreferrer">{k}</a>)}</p> : <p className="notice">Social channel links are not configured yet. They are set through environment variables (VITE_YOUTUBE_URL, etc.) once the official channels are confirmed.</p>}
    <p className="muted small">Live-stream content is shown only when authorised and available.</p></div>)
}
