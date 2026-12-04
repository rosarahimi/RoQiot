import { get, set, del, keys } from 'idb-keyval'
import { supabase } from '../lib/supabase'
import { isValidDesign } from './design'
import type { Design } from './types'

const K = (id: string) => `roqiot:design:${id}`
export const CURRENT_KEY = 'roqiot:current'

export async function saveLocal(d: Design) { await set(K(d.id), d); await set(CURRENT_KEY, d.id) }
export async function loadLocal(id: string): Promise<Design | null> {
  const v = await get(K(id)); return isValidDesign(v) ? v : null
}
export async function loadCurrentLocal(): Promise<Design | null> {
  const id = await get<string>(CURRENT_KEY); return id ? loadLocal(id) : null
}
export async function listLocal(): Promise<Design[]> {
  const ks = (await keys()).filter(k => typeof k === 'string' && (k as string).startsWith('roqiot:design:'))
  const all = await Promise.all(ks.map(k => get(k)))
  return all.filter(isValidDesign).sort((a, b) => b.meta.updatedAt.localeCompare(a.meta.updatedAt))
}
export async function deleteLocal(id: string) { await del(K(id)) }

export type SyncResult =
  | { kind: 'synced'; cloudRev: number }
  | { kind: 'local-only'; reason: 'no-backend' | 'signed-out' }
  | { kind: 'offline' }
  | { kind: 'conflict'; remote: Design; remoteRev: number }
  | { kind: 'failed'; message: string }

const VERSION_INTERVAL_MS = 5 * 60 * 1000

export async function syncCloud(d: Design, userId: string | null, forceVersion = false): Promise<SyncResult> {
  if (!supabase) return { kind: 'local-only', reason: 'no-backend' }
  if (!userId) return { kind: 'local-only', reason: 'signed-out' }
  if (typeof navigator !== 'undefined' && !navigator.onLine) return { kind: 'offline' }
  try {
    const payload = { ...d, meta: { ...d.meta, ownerId: userId } }
    let rev: number
    if (d.meta.cloudRev === undefined) {
      const { error } = await supabase.from('robot_designs').insert({ id: d.id, owner_id: userId, name: d.name, family: d.family, data: payload, rev: 1 })
      if (error) {
        if (error.code === '23505') return await conflictOf(d.id)
        throw error
      }
      rev = 1
    } else {
      rev = d.meta.cloudRev + 1
      const { data, error } = await supabase.from('robot_designs').update({ name: d.name, family: d.family, data: payload, rev })
        .eq('id', d.id).eq('rev', d.meta.cloudRev).select('rev')
      if (error) throw error
      if (!data || data.length === 0) return await conflictOf(d.id)
    }
    await maybeVersion(payload, rev, userId, forceVersion)
    return { kind: 'synced', cloudRev: rev }
  } catch (e) {
    return { kind: 'failed', message: e instanceof Error ? e.message : String(e) }
  }
}

async function conflictOf(id: string): Promise<SyncResult> {
  const { data, error } = await supabase!.from('robot_designs').select('data, rev').eq('id', id).maybeSingle()
  if (error || !data) return { kind: 'failed', message: error?.message ?? 'Design not found in cloud (it may belong to another account).' }
  return isValidDesign(data.data) ? { kind: 'conflict', remote: data.data, remoteRev: data.rev } : { kind: 'failed', message: 'Cloud copy is not a valid design.' }
}

async function maybeVersion(d: Design, rev: number, userId: string, force: boolean) {
  const { data } = await supabase!.from('design_versions').select('created_at').eq('design_id', d.id).order('version', { ascending: false }).limit(1)
  const last = data?.[0]?.created_at ? Date.parse(data[0].created_at) : 0
  if (force || Date.now() - last > VERSION_INTERVAL_MS) await supabase!.from('design_versions').insert({ design_id: d.id, owner_id: userId, version: rev, data: d })
}

/** Overwrite remote with local (user chose "keep mine") using the remote's current revision as base. */
export async function forceOverwrite(d: Design, userId: string, remoteRev: number): Promise<SyncResult> {
  return syncCloud({ ...d, meta: { ...d.meta, cloudRev: remoteRev } }, userId, true)
}

export async function listCloud(): Promise<{ id: string; name: string; family: string; updated_at: string; rev: number }[]> {
  if (!supabase) return []
  const { data, error } = await supabase.from('robot_designs').select('id,name,family,updated_at,rev').order('updated_at', { ascending: false }).limit(100)
  if (error) throw error
  return data ?? []
}
export async function loadCloud(id: string): Promise<{ design: Design; rev: number } | null> {
  if (!supabase) return null
  const { data, error } = await supabase.from('robot_designs').select('data,rev').eq('id', id).maybeSingle()
  if (error) throw error
  return data && isValidDesign(data.data) ? { design: { ...data.data, meta: { ...data.data.meta, cloudRev: data.rev } }, rev: data.rev } : null
}
export async function listVersions(designId: string) {
  if (!supabase) return []
  const { data } = await supabase.from('design_versions').select('id,version,created_at').eq('design_id', designId).order('version', { ascending: false }).limit(50)
  return data ?? []
}
export async function loadVersion(id: string): Promise<Design | null> {
  if (!supabase) return null
  const { data } = await supabase.from('design_versions').select('data').eq('id', id).maybeSingle()
  return data && isValidDesign(data.data) ? data.data : null
}

/** After sign-in: push guest drafts (ownerId null) into the user's private cloud account. */
export async function migrateLocalToCloud(userId: string): Promise<number> {
  let n = 0
  for (const d of await listLocal()) {
    if (d.meta.ownerId && d.meta.ownerId !== userId) continue // belongs to another account on this device
    if (d.parts.length === 0) continue
    const r = await syncCloud(d, userId)
    if (r.kind === 'synced') { await saveLocal({ ...d, meta: { ...d.meta, ownerId: userId, cloudRev: r.cloudRev } }); n++ }
  }
  return n
}
