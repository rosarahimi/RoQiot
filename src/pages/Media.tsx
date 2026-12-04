import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useSeo } from '../lib/seo'
import { config } from '../lib/config'
import { supabase } from '../lib/supabase'

interface MediaItem { id: string; kind: string; title: string; url: string }
const LABELS: Record<string,string> = { video:'Video', short:'Short', tutorial:'Tutorial', demo:'Demonstration', experiment:'Experiment', research:'Research report', announcement:'Announcement', live:'Live stream' }

function safeMediaUrl(value: string) {
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : null
  } catch { return null }
}

export default function Media() {
  useSeo('Media', 'Watch published ROQIOT demonstrations, tutorials and project updates.')
  const [items, setItems] = useState<MediaItem[]>([])
  const [state, setState] = useState<'loading' | 'ready' | 'error'>(supabase ? 'loading' : 'ready')
  useEffect(() => {
    if (!supabase) return
    const controller = new AbortController()
    void (async () => {
      const { data, error } = await supabase.from('media_items')
        .select('id,kind,title,url').eq('published', true)
        .order('created_at', { ascending: false }).limit(60).abortSignal(controller.signal)
      if (controller.signal.aborted) return
      setItems((data ?? []).flatMap(item => {
        const url = safeMediaUrl(item.url)
        return url ? [{ ...item, url }] : []
      }))
      setState(error ? 'error' : 'ready')
    })()
    return () => controller.abort()
  }, [])
  const socialLinks = Object.entries(config.social).flatMap(([name, url]) => {
    const safe = safeMediaUrl(url)
    return safe ? [{ name, url: safe }] : []
  })
  return (
    <div className="container section">
      <h1>Media</h1><p className="lead">Demonstrations, tutorials and updates from ROQIOT.</p>
      {state === 'loading' && <p role="status">Loading media…</p>}
      {state === 'error' && <p className="notice warn" role="status">Media is temporarily unavailable.</p>}
      {state === 'ready' && !items.length && <p className="muted">There are no published videos yet. <Link to="/projects">Explore ROQIOT projects</Link>.</p>}
      {items.length > 0 && <div className="cards">{items.map(item => <article className="card" key={item.id}>
        <span className="badge">{Object.hasOwn(LABELS,item.kind) ? LABELS[item.kind] : 'Media'}</span>
        <h2>{item.title}</h2><a href={item.url} target="_blank" rel="noopener noreferrer">Open media</a>
      </article>)}</div>}
      {socialLinks.length > 0 && <><h2>Follow ROQIOT</h2><p className="row">{socialLinks.map(link => (
        <a key={link.name} className="btn" href={link.url} target="_blank" rel="noopener noreferrer">{link.name}</a>
      ))}</p></>}
    </div>
  )
}
