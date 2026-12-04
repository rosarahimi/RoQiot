import { create } from 'zustand'
import { addPart, duplicateDesign, newDesign, removePart, replaceParts, updatePart, updateParts, isValidDesign, type PartPatch } from './design'
import { loadCurrentLocal, saveLocal, syncCloud, forceOverwrite, type SyncResult } from './persistence'
import type { Design, DesignGlobal } from './types'

export type SaveState = 'idle' | 'saving' | 'saved' | 'local' | 'offline' | 'failed' | 'conflict'
export const SAVE_LABEL: Record<SaveState, string> = {
  idle: 'No changes yet', saving: 'Saving…', saved: 'All changes saved', local: 'Saved on this device', offline: 'Offline — changes will sync', failed: 'Sync failed — retry', conflict: 'Conflict — choose a version',
}

interface StudioState {
  design: Design
  selected: string | null
  armedDef: string | null
  past: Design[]; future: Design[]
  save: SaveState; savedAt: string | null; saveError: string | null
  conflict: { remote: Design; remoteRev: number } | null
  userId: string | null
  message: string | null
  hydrated: boolean
  // actions
  hydrate: () => Promise<void>
  setUser: (id: string | null) => void
  select: (id: string | null) => void
  arm: (defId: string | null) => void
  add: (defId: string, target?: { partUid: string; socketId: string }) => boolean
  remove: (id: string) => void
  replace: (id: string, defId: string) => boolean
  replaceGroup: (ids: string[], defId: string) => boolean
  patchPart: (id: string, patch: PartPatch, coalesce?: string, mirror?: boolean) => void
  patchParts: (edits: ReadonlyMap<string, PartPatch>, coalesce?: string) => void
  setGlobal: (patch: Partial<DesignGlobal>, coalesce?: string) => void
  rename: (name: string) => void
  setFamily: (f: string) => void
  undo: () => void; redo: () => void
  loadDesign: (d: Design) => void
  startTemplate: (d: Design) => Promise<void>
  newBlank: () => void
  duplicate: () => void
  clear: () => void
  retrySync: () => Promise<void>
  resolveConflict: (choice: 'mine' | 'cloud') => Promise<void>
  flash: (m: string | null) => void
}

let lastKey = ''; let lastAt = 0
let timer: ReturnType<typeof setTimeout> | undefined
let retryTimer: ReturnType<typeof setTimeout> | undefined
let retryDelay = 2000
const HISTORY_LIMIT = 100

export const useStudio = create<StudioState>((set, get) => {
  /** Apply an edit: push history (coalescing rapid edits with the same key) and schedule autosave. */
  const commit = (next: Design, key = '') => {
    const { design, past } = get()
    const now = Date.now()
    const coalesce = key && key === lastKey && now - lastAt < 800
    lastKey = key; lastAt = now
    set({ design: next, past: coalesce ? past : [...past, design].slice(-HISTORY_LIMIT), future: [], save: 'saving' })
    schedule()
  }
  const schedule = () => { clearTimeout(timer); timer = setTimeout(() => void persist(), 800) }

  const applyResult = (r: SyncResult) => {
    const { design } = get()
    switch (r.kind) {
      case 'synced': {
        const next = { ...design, meta: { ...design.meta, cloudRev: r.cloudRev, ownerId: get().userId } }
        set({ design: next, save: 'saved', savedAt: new Date().toISOString(), saveError: null, conflict: null }); retryDelay = 2000
        void saveLocal(next); break
      }
      case 'local-only': set({ save: 'local', savedAt: new Date().toISOString() }); break
      case 'offline': set({ save: 'offline' }); break
      case 'conflict': set({ save: 'conflict', conflict: { remote: r.remote, remoteRev: r.remoteRev } }); break
      case 'failed': {
        set({ save: 'failed', saveError: r.message })
        clearTimeout(retryTimer); retryTimer = setTimeout(() => void get().retrySync(), retryDelay); retryDelay = Math.min(retryDelay * 2, 60_000)
      }
    }
  }

  const persist = async () => {
    const d = get().design
    if (d.parts.length === 0 && d.meta.rev === 0) return
    try { await saveLocal(d) } catch (e) { set({ save: 'failed', saveError: `Could not save on this device: ${String(e)}` }); return }
    set({ save: 'local', savedAt: new Date().toISOString() })
    const result = await syncCloud(d, get().userId)
    if (get().design.id === d.id) applyResult(result)
  }

  if (typeof window !== 'undefined') {
    window.addEventListener('online', () => { if (get().design.parts.length) void persist() })
    window.addEventListener('offline', () => set({ save: 'offline' }))
    window.addEventListener('beforeunload', () => { clearTimeout(timer); void saveLocal(get().design) })
  }

  return {
    design: newDesign(), selected: null, armedDef: null, past: [], future: [], save: 'idle', savedAt: null, saveError: null, conflict: null, userId: null, message: null, hydrated: false,
    hydrate: async () => {
      if (get().hydrated) return
      const d = await loadCurrentLocal().catch(() => null)
      set(d && isValidDesign(d) ? { design: d, hydrated: true, save: 'local', savedAt: d.meta.updatedAt, message: d.parts.length ? 'Recovered your last design.' : null } : { hydrated: true })
    },
    setUser: id => { if (get().userId !== id) { set({ userId: id }); if (get().hydrated && get().design.parts.length) schedule() } },
    select: id => set({ selected: id }),
    arm: defId => set({ armedDef: defId }),
    add: (defId, target) => {
      const r = addPart(get().design, defId, target, get().selected)
      if (!r.ok) { set({ message: r.error }); return false }
      commit(r.design); set({ selected: r.uid, armedDef: null, message: null }); return true
    },
    remove: id => { commit(removePart(get().design, id)); set({ selected: null }) },
    replace: (id, defId) => get().replaceGroup([id], defId),
    replaceGroup: (ids, defId) => {
      const r = replaceParts(get().design, ids, defId)
      if (!r.ok) { set({ message: r.error }); return false }
      commit(r.design); set({ message: null }); return true
    },
    patchPart: (id, patch, coalesce, mirror) => commit(updatePart(get().design, id, patch, mirror), coalesce ? `p:${id}:${coalesce}:${mirror}` : ''),
    patchParts: (edits, coalesce) => { if (edits.size) commit(updateParts(get().design, edits), coalesce ?? '') },
    setGlobal: (patch, coalesce) => { const d = get().design; commit({ ...d, global: { ...d.global, ...patch }, meta: { ...d.meta, rev: d.meta.rev + 1, updatedAt: new Date().toISOString() } }, coalesce ? `g:${coalesce}` : '') },
    rename: name => { const d = get().design; commit({ ...d, name, meta: { ...d.meta, rev: d.meta.rev + 1, updatedAt: new Date().toISOString() } }, 'rename') },
    setFamily: f => { const d = get().design; commit({ ...d, family: f, meta: { ...d.meta, rev: d.meta.rev + 1 } }) },
    undo: () => { const { past, design, future } = get(); if (!past.length) return; lastKey = ''; set({ design: past[past.length - 1], past: past.slice(0, -1), future: [design, ...future], save: 'saving', selected: null }); schedule() },
    redo: () => { const { future, design, past } = get(); if (!future.length) return; lastKey = ''; set({ design: future[0], future: future.slice(1), past: [...past, design], save: 'saving', selected: null }); schedule() },
    loadDesign: d => { set({ design: d, past: [], future: [], selected: null, save: 'local', conflict: null }); void saveLocal(d) },
    startTemplate: async design => {
      const current = get().design
      if (current.parts.length || current.meta.rev) await saveLocal(current)
      await saveLocal(design)
      lastKey = ''
      set({ design, past: [], future: [], selected: null, armedDef: null, conflict: null, message: null, save: 'local' })
      schedule()
    },
    newBlank: () => { get().loadDesign({ ...newDesign(), meta: { ...newDesign().meta, ownerId: get().userId } }); set({ save: 'idle' }) },
    duplicate: () => { const c = duplicateDesign(get().design); get().loadDesign(c); schedule(); set({ message: 'Duplicated. You are now editing the copy.' }) },
    clear: () => commit({ ...get().design, parts: [], meta: { ...get().design.meta, rev: get().design.meta.rev + 1 } }),
    retrySync: async () => { clearTimeout(retryTimer); set({ save: 'saving' }); applyResult(await syncCloud(get().design, get().userId)) },
    resolveConflict: async choice => {
      const c = get().conflict; const uidv = get().userId; if (!c || !uidv) return
      if (choice === 'cloud') { get().loadDesign({ ...c.remote, meta: { ...c.remote.meta, cloudRev: c.remoteRev } }); set({ save: 'saved' }); return }
      set({ save: 'saving' }); applyResult(await forceOverwrite(get().design, uidv, c.remoteRev))
    },
    flash: m => set({ message: m }),
  }
})
