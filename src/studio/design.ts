import * as THREE from 'three'
import { getPart, PARTS } from './registry'
import { jointRotation, MIRRORED_JOINT_AXES } from './articulation'
import { MAX_DESIGN_MESH_CHARS, validExteriorMesh } from './mesh-format'
import type { Design, PlacedPart, Vec3, DesignGlobal, Socket, JointAxis } from './types'

export const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36))
export const DEFAULT_GLOBAL: DesignGlobal = { bodyColor: '#F4EEFF', accentColor: '#9100EA', material: 'plastic', finish: 'satin', face: 'eyes', capabilities: [] }

export function newDesign(name = 'Untitled robot', family = 'modular'): Design {
  const now = new Date().toISOString()
  return { schema: 1, id: uid(), name, family, parts: [], global: { ...DEFAULT_GLOBAL }, meta: { createdAt: now, updatedAt: now, rev: 0, ownerId: null } }
}

export const children = (d: Design, parentUid: string | null) => d.parts.filter(p => p.parentUid === parentUid)
export const rootPart = (d: Design) => d.parts.find(p => p.parentUid === null)
export const findPart = (d: Design, id: string | null) => (id ? d.parts.find(p => p.uid === id) : undefined)
export const scaledSocketPos = (s: Socket, scale: Vec3): Vec3 => [s.pos[0] * scale[0], s.pos[1] * scale[1], s.pos[2] * scale[2]]

type JointRanges = Partial<Record<JointAxis, [min: number, max: number]>>
const HUMANOID_JOINTS: Partial<Record<Socket['type'], JointRanges>> = {
  neck: { pitch: [-30, 30], yaw: [-65, 65], roll: [-20, 20] },
  shoulder: { pitch: [-115, 75], yaw: [-55, 55], roll: [-80, 80] },
  elbow: { pitch: [-125, 0], yaw: [-45, 45] },
  wrist: { pitch: [-55, 55], yaw: [-75, 75], roll: [-35, 35] },
  hip: { pitch: [-70, 65], yaw: [-35, 35], roll: [-35, 35] },
  knee: { pitch: [0, 110] },
  ankle: { pitch: [-30, 30], roll: [-20, 20] },
}
const JOINT_AXES = ['pitch', 'yaw', 'roll'] as const

export function jointRanges(d: Design, part: PlacedPart): JointRanges {
  const parent = findPart(d, part.parentUid)
  if (!parent || !getPart(parent.defId).families.includes('humanoid')) return {}
  const type = getPart(parent.defId).sockets.find(s => s.id === part.socketId)?.type
  return (type && HUMANOID_JOINTS[type]) || {}
}

export function geometryScale(d: Design, part: PlacedPart): Vec3 {
  if (!getPart(part.defId).handed) return part.scale
  for (let node: PlacedPart | undefined = part; node; node = findPart(d, node.parentUid)) {
    if (node.socketId?.endsWith('-r')) return [-part.scale[0], part.scale[1], part.scale[2]]
    if (node.socketId?.endsWith('-l')) break
  }
  return part.scale
}

export function oppositePart(d: Design, part: PlacedPart): PlacedPart | undefined {
  if (!part.socketId) return
  if (/-(?:[fr])?[lr]$/.test(part.socketId)) {
    const socket = part.socketId.slice(0, -1) + (part.socketId.endsWith('l') ? 'r' : 'l')
    return children(d, part.parentUid).find(p => p.socketId === socket)
  }
  const parent = findPart(d, part.parentUid)
  const opposite = parent && oppositePart(d, parent)
  return opposite && children(d, opposite.uid).find(p => p.socketId === part.socketId)
}

export function occupiedSockets(d: Design, partUid: string): Set<string> {
  return new Set(d.parts.filter(p => p.parentUid === partUid && p.socketId).map(p => p.socketId!))
}

export interface SocketRef { partUid: string; socketId: string; world: THREE.Vector3; socket: Socket; free: boolean }

/** World transform of every placed part (matches PartMesh rendering: socket position/rotation, then part-local scale for its own geometry). */
export function worldMatrices(d: Design): Map<string, THREE.Matrix4> {
  const out = new Map<string, THREE.Matrix4>()
  const walk = (p: PlacedPart, parent: THREE.Matrix4) => {
    const m = parent.clone()
    if (p.parentUid && p.socketId) {
      const par = findPart(d, p.parentUid)!
      const sock = getPart(par.defId).sockets.find(s => s.id === p.socketId)
      if (sock) {
        const sp = scaledSocketPos(sock, par.scale)
        m.multiply(new THREE.Matrix4().compose(new THREE.Vector3(...sp), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(sock.rot ?? [0, 0, 0]))), new THREE.Vector3(1, 1, 1)))
      }
    }
    if (p.pitch || p.yaw || p.roll) m.multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...jointRotation(p))))
    out.set(p.uid, m)
    children(d, p.uid).forEach(c => walk(c, m))
  }
  const root = rootPart(d)
  if (root) walk(root, new THREE.Matrix4())
  return out
}

export function allSockets(d: Design): SocketRef[] {
  const mats = worldMatrices(d)
  const refs: SocketRef[] = []
  for (const p of d.parts) {
    const occ = occupiedSockets(d, p.uid); const m = mats.get(p.uid); if (!m) continue
    for (const s of getPart(p.defId).sockets) {
      const world = new THREE.Vector3(...scaledSocketPos(s, p.scale)).applyMatrix4(m)
      refs.push({ partUid: p.uid, socketId: s.id, world, socket: s, free: !occ.has(s.id) })
    }
  }
  return refs
}

/** Free sockets on the current design that accept the given part definition. */
export function compatibleSockets(d: Design, defId: string): SocketRef[] {
  const def = getPart(defId)
  if (def.attach.length === 0) return []
  return allSockets(d).filter(r => r.free && def.attach.includes(r.socket.type))
}

export type EditResult = { ok: true; design: Design; uid: string } | { ok: false; error: string }

const touch = (d: Design): Design => ({ ...d, meta: { ...d.meta, updatedAt: new Date().toISOString(), rev: d.meta.rev + 1 } })

export function addPart(d: Design, defId: string, target?: { partUid: string; socketId: string }, preferParent?: string | null): EditResult {
  const def = getPart(defId)
  if (def.attach.length === 0) {
    // Root part: starting a new robot body replaces nothing silently — require empty design or explicit replace.
    if (rootPart(d)) return { ok: false, error: 'This robot already has a body. Select it and use Replace to swap the body.' }
    const part: PlacedPart = { uid: uid(), defId, parentUid: null, socketId: null, scale: [1, 1, 1] }
    return { ok: true, design: touch({ ...d, parts: [part] }), uid: part.uid }
  }
  if (!rootPart(d)) return { ok: false, error: 'Start with a body or chassis first.' }
  let t = target
  if (t) {
    const ref = allSockets(d).find(r => r.partUid === t!.partUid && r.socketId === t!.socketId)
    if (!ref || !ref.free) return { ok: false, error: 'That attachment point is already occupied.' }
    if (!def.attach.includes(ref.socket.type)) return { ok: false, error: `${def.name} cannot attach to a “${ref.socket.type}” point.` }
  } else {
    const cands = compatibleSockets(d, defId)
    if (!cands.length) return { ok: false, error: `No free compatible attachment point for ${def.name}.` }
    const pref = cands.find(c => c.partUid === preferParent) ?? cands[0]
    t = { partUid: pref.partUid, socketId: pref.socketId }
  }
  const part: PlacedPart = { uid: uid(), defId, parentUid: t.partUid, socketId: t.socketId, scale: [1, 1, 1] }
  return { ok: true, design: touch({ ...d, parts: [...d.parts, part] }), uid: part.uid }
}

export function descendants(d: Design, id: string): string[] {
  const out: string[] = []; const stack = [id]
  while (stack.length) { const cur = stack.pop()!; for (const c of children(d, cur)) { out.push(c.uid); stack.push(c.uid) } }
  return out
}

export function removePart(d: Design, id: string): Design {
  const gone = new Set([id, ...descendants(d, id)])
  return touch({ ...d, parts: d.parts.filter(p => !gone.has(p.uid)) })
}

/** Replace a part's definition in place. Children stay only if the new part has the same socket id with a compatible type. */
export function replacePart(d: Design, id: string, newDefId: string): EditResult {
  const old = findPart(d, id); if (!old) return { ok: false, error: 'Part not found.' }
  const nd = getPart(newDefId); const od = getPart(old.defId)
  if (od.category !== nd.category && !(od.attach.length === 0 && nd.attach.length === 0)) return { ok: false, error: 'Replacement must be in the same category.' }
  if (old.parentUid) {
    const par = findPart(d, old.parentUid)!
    const sock = getPart(par.defId).sockets.find(s => s.id === old.socketId)
    if (sock && !nd.attach.includes(sock.type)) return { ok: false, error: `${nd.name} cannot attach to this point.` }
  }
  const affected = new Set(descendants(d, id))
  const keep = new Set<string>([id]); const stack = [id]
  while (stack.length) {
    const cur = stack.pop()!
    const curPart = cur === id ? { ...old, defId: newDefId } : findPart(d, cur)!
    const sockets = getPart(curPart.defId).sockets
    for (const c of children(d, cur)) {
      const s = sockets.find(x => x.id === c.socketId)
      if (s && getPart(c.defId).attach.includes(s.type)) { keep.add(c.uid); stack.push(c.uid) }
    }
  }
  const parts = d.parts.filter(p => !affected.has(p.uid) || keep.has(p.uid)).map(p =>
    p.uid === id ? { ...p, defId: newDefId, scale: clampScale(nd, p.scale), controls: undefined, exteriorMesh: undefined } : p,
  )
  return { ok: true, design: touch({ ...d, parts }), uid: id }
}

/** Replace compatible parts as one operation, so a two-sided option is one undo step. */
export function replaceParts(d: Design, ids: string[], defId: string): EditResult {
  if (!ids.length) return { ok: false, error: 'No matching components in this design.' }
  let next = d
  for (const id of ids) {
    const result = replacePart(next, id, defId)
    if (!result.ok) return result
    next = result.design
  }
  return { ok: true, design: next, uid: ids[0] }
}

export const clampScale = (def: { scaleRange: [number, number] }, s: Vec3): Vec3 =>
  s.map(v => Math.min(def.scaleRange[1], Math.max(def.scaleRange[0], v))) as Vec3

export type PartPatch = Partial<Pick<PlacedPart, 'scale' | 'pitch' | 'color' | 'material' | 'finish'>>
  & Partial<Pick<PlacedPart, 'yaw' | 'roll' | 'controls' | 'exteriorMesh'>>

export function updateParts(d: Design, edits: ReadonlyMap<string, PartPatch>): Design {
  if (!edits.size) return d
  return touch({ ...d, parts: d.parts.map(part => {
    const patch = edits.get(part.uid)
    if (!patch) return part
    const def = getPart(part.defId)
    const next = { ...part, ...patch, scale: patch.scale ? clampScale(def, patch.scale) : part.scale }
    const ranges = jointRanges(d, part)
    for (const axis of JOINT_AXES) {
      const value = patch[axis]
      const range = ranges[axis]
      if (value !== undefined) next[axis] = range ? THREE.MathUtils.clamp(value, ...range) : undefined
    }
    if (patch.controls) {
      next.controls = Object.fromEntries((def.controls ?? []).map(control => [
        control.id, THREE.MathUtils.clamp(patch.controls?.[control.id] ?? part.controls?.[control.id] ?? 0, 0, control.max),
      ]))
    }
    return next
  }) })
}

export function updatePart(d: Design, id: string, patch: PartPatch, mirror = false): Design {
  const part = findPart(d, id)
  if (!part) return d
  const edits = new Map([[id, patch]])
  const opposite = mirror ? oppositePart(d, part) : undefined
  if (opposite) {
    const reflected = { ...patch }
    for (const axis of MIRRORED_JOINT_AXES) {
      if (patch[axis] !== undefined) reflected[axis] = -patch[axis]
    }
    edits.set(opposite.uid, reflected)
  }
  return updateParts(d, edits)
}

export function duplicateDesign(d: Design, name?: string): Design {
  const map = new Map(d.parts.map(p => [p.uid, uid()]))
  const now = new Date().toISOString()
  return { ...d, id: uid(), name: name ?? `${d.name} (copy)`, parts: d.parts.map(p => ({ ...p, uid: map.get(p.uid)!, parentUid: p.parentUid ? map.get(p.parentUid)! : null })), meta: { createdAt: now, updatedAt: now, rev: 0, ownerId: d.meta.ownerId } }
}

export function mobilityOf(d: Design): 'Wheeled' | 'Tracked' | 'Legged' | 'Stationary' | 'Mixed (unsupported)' {
  const cats = new Set(d.parts.map(p => getPart(p.defId).category))
  const kinds = ['wheel', 'track', 'leg'].filter(k => cats.has(k as never))
  if (kinds.length > 1) return 'Mixed (unsupported)'
  return kinds[0] === 'wheel' ? 'Wheeled' : kinds[0] === 'track' ? 'Tracked' : kinds[0] === 'leg' ? 'Legged' : 'Stationary'
}

/** Runtime guard for designs loaded from storage / cloud (never trust persisted JSON). */
export function isValidDesign(x: unknown): x is Design {
  const d = x as Design
  if (!d || d.schema !== 1 || typeof d.id !== 'string' || !Array.isArray(d.parts) || !d.global || !d.meta) return false
  const ids = new Set(d.parts.map(p => p.uid))
  if (d.global.nominalHeightMm !== undefined && (!Number.isFinite(d.global.nominalHeightMm) || d.global.nominalHeightMm <= 0)) return false
  if (d.parts.reduce((sum, p) => sum + (p.exteriorMesh?.length ?? 0), 0) > MAX_DESIGN_MESH_CHARS) return false
  return d.parts.every(p => typeof p.uid === 'string' && PARTS.some(def => def.id === p.defId) && (p.parentUid === null || ids.has(p.parentUid))
    && Array.isArray(p.scale) && p.scale.length === 3 && p.scale.every(v => Number.isFinite(v) && v > 0)
    && JOINT_AXES.every(axis => p[axis] === undefined || Number.isFinite(p[axis]))
    && (p.exteriorMesh === undefined || validExteriorMesh(p.exteriorMesh))
    && (p.controls === undefined || (p.controls && typeof p.controls === 'object' && Object.values(p.controls).every(Number.isFinite))))
}

export function exportComponentList(d: Design): string {
  const rows = ['uid,definition,name,category,parent,socket']
  for (const p of d.parts) { const g = getPart(p.defId); rows.push([p.uid, p.defId, `"${g.name}"`, g.category, p.parentUid ?? '', p.socketId ?? ''].join(',')) }
  return rows.join('\n')
}
