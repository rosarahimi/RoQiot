import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { CATEGORIES, ROBOTS, STATUS_INFO, type RobotEntry } from './catalog'

function mapProduct(row: Record<string, unknown>): RobotEntry | null {
  if (typeof row.slug !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(row.slug) || typeof row.name !== 'string' || !row.name.trim()) return null
  const category = CATEGORIES.find(item => item.id === row.category)?.id
  if (!category || typeof row.status !== 'string' || !Object.hasOwn(STATUS_INFO, row.status)) return null
  const specs = row.specs && typeof row.specs === 'object' && !Array.isArray(row.specs)
    ? Object.entries(row.specs).flatMap(([label, value]) => typeof value === 'string' && value.trim() ? [{ label, value }] : [])
    : []
  const original = ROBOTS.find(item => item.id === row.slug)
  return {
    id: row.slug, name: row.name, category, status: row.status as RobotEntry['status'],
    summary: typeof row.summary === 'string' ? row.summary : '',
    updated: typeof row.updated_at === 'string' ? row.updated_at : '',
    specs, videos: original?.videos ?? [], template: original?.template,
  }
}

export function usePublishedRobots() {
  const [remote, setRemote] = useState<RobotEntry[]>([])
  const [loading, setLoading] = useState(Boolean(supabase))
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    if (!supabase) return
    const controller = new AbortController()
    void (async () => {
      const { data, error } = await supabase.from('products')
        .select('slug,name,category,status,summary,specs,updated_at')
        .eq('published', true).order('name').limit(200).abortSignal(controller.signal)
      if (controller.signal.aborted) return
      setFailed(Boolean(error))
      setRemote((data ?? []).flatMap(row => {
        const robot = mapProduct(row)
        return robot ? [robot] : []
      }))
      setLoading(false)
    })()
    return () => controller.abort()
  }, [])
  const overridden = new Set(remote.map(robot => robot.id))
  return { robots: [...remote, ...ROBOTS.filter(robot => !overridden.has(robot.id))], loading, failed }
}
