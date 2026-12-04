import { useEffect } from 'react'
import { config } from './config'
export function useSeo(title: string, description?: string) {
  useEffect(() => {
    document.title = title === 'ROQIOT' ? 'ROQIOT — Intelligent robotics by NAJAH AI' : `${title} · ROQIOT`
    if (description) document.querySelector('meta[name="description"]')?.setAttribute('content', description)
    let link = document.querySelector<HTMLLinkElement>('link[rel="canonical"]')
    if (!link) { link = document.createElement('link'); link.rel = 'canonical'; document.head.appendChild(link) }
    link.href = config.siteUrl + window.location.pathname.replace(/^\/RoQiot/, '')
  }, [title, description])
}
