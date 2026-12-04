import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import type { FaceKind, Finish, MaterialKind, Primitive } from './types'

export type Quality = 'high' | 'medium' | 'low'
export const QUALITY = {
  high: { dprMax: 2, shadow: 2048, seg: 32, contact: 1024 },
  medium: { dprMax: 1.5, shadow: 1024, seg: 20, contact: 512 },
  low: { dprMax: 1, shadow: 512, seg: 12, contact: 256 },
} as const

// ── Geometry cache: one BufferGeometry per (shape,size,lod) shared by all instances ──
const geoCache = new Map<string, THREE.BufferGeometry>()

/** Interpolate the shell profile without overshooting the radii of adjacent sections. */
function smoothSections(sections: number[], steps: number): number[][] {
  const rings = Array.from({ length: sections.length / 4 }, (_, i) => sections.slice(i * 4, i * 4 + 4))
  const slope = (i: number, axis: number) => (rings[i + 1][axis] - rings[i][axis]) / (rings[i + 1][0] - rings[i][0])
  const tangent = (i: number, axis: number) => {
    if (i === 0) return slope(i, axis)
    if (i === rings.length - 1) return slope(i - 1, axis)
    const left = slope(i - 1, axis)
    const right = slope(i, axis)
    return left * right > 0 ? 2 * left * right / (left + right) : 0
  }
  return rings.slice(0, -1).flatMap((start, i) => {
    const end = rings[i + 1]
    const span = end[0] - start[0]
    return Array.from({ length: steps }, (_, step) => {
      const t = step / steps
      const from = (1 + 2 * t) * (1 - t) ** 2
      const to = t * t * (3 - 2 * t)
      return [start[0] + t * span, ...[1, 2, 3].map(axis => (
        from * start[axis] + to * end[axis]
        + span * t * (1 - t) * ((1 - t) * tangent(i, axis) - t * tangent(i + 1, axis))
      ))]
    })
  }).concat([rings[rings.length - 1]])
}

/** Elliptical sections described bottom to top as [height, half-width, half-depth, depth offset]. */
function shellGeometry(sections: number[], segments: number): THREE.BufferGeometry {
  const positions: number[] = []
  const indices: number[] = []
  const rings = smoothSections(sections, segments >= 32 ? 4 : 2)
  for (const [y, xRadius, zRadius, zOffset] of rings) {
    for (let i = 0; i < segments; i++) {
      const angle = i / segments * Math.PI * 2
      positions.push(xRadius * Math.cos(angle), y, zOffset + zRadius * Math.sin(angle))
    }
  }
  for (let ring = 0; ring < rings.length - 1; ring++) {
    for (let i = 0; i < segments; i++) {
      const a = ring * segments + i
      const b = ring * segments + (i + 1) % segments
      indices.push(a, a + segments, b, b, a + segments, b + segments)
    }
  }
  const bottom = positions.length / 3
  const last = sections.length - 4
  positions.push(0, sections[0], sections[3], 0, sections[last], sections[last + 3])
  for (let i = 0; i < segments; i++) {
    const next = (i + 1) % segments
    const top = (rings.length - 1) * segments
    indices.push(bottom, i, next, bottom + 1, top + next, top + i)
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

export function geometryFor(p: Primitive, q: Quality): THREE.BufferGeometry {
  const seg = QUALITY[q].seg
  const key = `${p.shape}:${p.size.join(',')}:${seg}`
  let g = geoCache.get(key)
  if (!g) {
    const s = p.size
    switch (p.shape) {
      case 'box': g = new THREE.BoxGeometry(s[0], s[1], s[2]); break
      case 'rounded': g = new RoundedBoxGeometry(s[0], s[1], s[2], Math.max(1, Math.floor(seg / 9)), s[3]); break
      case 'shell': g = shellGeometry(s, seg >= 32 ? 48 : seg); break
      case 'cylinder': g = new THREE.CylinderGeometry(s[0], s[1], s[2], seg); break
      case 'sphere': g = new THREE.SphereGeometry(s[0], seg, Math.max(8, seg / 2)); break
      case 'capsule': g = new THREE.CapsuleGeometry(s[0], s[1], Math.max(4, seg / 4), seg); break
      case 'cone': g = new THREE.ConeGeometry(s[0], s[1], s[2] ?? seg); break
      case 'torus': g = new THREE.TorusGeometry(s[0], s[1], Math.max(8, seg / 2), seg * 2); break
      case 'plane': g = new THREE.PlaneGeometry(s[0], s[1]); break
    }
    geoCache.set(key, g!)
  }
  return g!
}

// ── Material cache ──
const matCache = new Map<string, THREE.Material>()
const BASE: Record<MaterialKind, { metalness: number; roughness: number; clearcoat?: number }> = {
  plastic: { metalness: 0, roughness: 0.5 }, aluminium: { metalness: 0.95, roughness: 0.32 }, carbon: { metalness: 0.4, roughness: 0.38, clearcoat: 0.6 },
  rubber: { metalness: 0, roughness: 0.95 }, ceramic: { metalness: 0.05, roughness: 0.18, clearcoat: 1 },
}
const FINISH: Record<Finish, { r: number; m: number; c: number }> = { matte: { r: 0.3, m: 0, c: 0 }, satin: { r: 0, m: 0, c: 0 }, gloss: { r: -0.28, m: 0, c: 0.8 }, brushed: { r: -0.05, m: 0.3, c: 0 } }
export type Highlight = 'none' | 'hover' | 'selected'

export function materialFor(o: { color: string; material: MaterialKind; finish: Finish; highlight: Highlight; xray: boolean; fixedRough?: number }): THREE.Material {
  const key = JSON.stringify(o)
  let m = matCache.get(key)
  if (!m) {
    const b = BASE[o.material]; const f = FINISH[o.finish]
    const mat = new THREE.MeshPhysicalMaterial({
      color: o.color, metalness: Math.min(1, b.metalness + f.m), roughness: Math.min(1, Math.max(0.05, o.fixedRough ?? b.roughness + f.r)), clearcoat: Math.min(1, (b.clearcoat ?? 0) + f.c), clearcoatRoughness: 0.2,
      transparent: o.xray, opacity: o.xray ? 0.22 : 1, depthWrite: !o.xray,
    })
    if (o.highlight !== 'none') { mat.emissive = new THREE.Color('#6935E5'); mat.emissiveIntensity = o.highlight === 'selected' ? 0.55 : 0.22 }
    m = mat; matCache.set(key, m)
  }
  return m
}
export const darkMaterial = (xray: boolean, hl: Highlight) => materialFor({ color: '#1B2036', material: 'plastic', finish: 'satin', highlight: hl, xray })
export const glassMaterial = () => materialFor({ color: '#6FA0FF', material: 'ceramic', finish: 'gloss', highlight: 'none', xray: false })
export const visorMaterial = (highlight: Highlight) => materialFor({ color: '#111323', material: 'ceramic', finish: 'gloss', highlight, xray: false, fixedRough: 0.2 })

// ── Face textures ──
const faceCache = new Map<string, THREE.CanvasTexture>()
export function faceTexture(kind: FaceKind, color: string): THREE.CanvasTexture {
  const key = `${kind}:${color}`
  let t = faceCache.get(key)
  if (!t) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 144
    const x = c.getContext('2d')!
    x.fillStyle = '#0C1228'; x.fillRect(0, 0, 256, 144)
    x.fillStyle = color; x.strokeStyle = color; x.lineWidth = 9; x.lineCap = 'round'; x.shadowColor = color; x.shadowBlur = 14
    const ell = (cx: number, cy: number, rx: number, ry: number) => { x.beginPath(); x.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); x.fill() }
    if (kind === 'eyes') { ell(88, 62, 20, 28); ell(168, 62, 20, 28) }
    if (kind === 'visor') { x.beginPath(); x.roundRect(36, 48, 184, 34, 17); x.fill() }
    if (kind === 'dots') { [60, 100, 140, 180].forEach(cx => ell(cx, 72, 9, 9)) }
    if (kind === 'smile') { ell(90, 54, 14, 14); ell(166, 54, 14, 14); x.beginPath(); x.arc(128, 78, 36, 0.2 * Math.PI, 0.8 * Math.PI); x.stroke() }
    if (kind === 'wave') { x.beginPath(); for (let i = 0; i <= 200; i += 4) { const px = 28 + i; const py = 72 + Math.sin(i / 14) * 22; i === 0 ? x.moveTo(px, py) : x.lineTo(px, py) } x.stroke() }
    t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; faceCache.set(key, t)
  }
  return t
}

export function disposeResources() {
  geoCache.forEach(g => g.dispose()); geoCache.clear()
  matCache.forEach(m => m.dispose()); matCache.clear()
  faceCache.forEach(t => t.dispose()); faceCache.clear()
}

export function detectWebGL(): { ok: boolean; reason?: string } {
  try {
    const c = document.createElement('canvas')
    const gl = c.getContext('webgl2') || c.getContext('webgl')
    if (!gl) return { ok: false, reason: 'WebGL is not available in this browser or device.' }
    return { ok: true }
  } catch { return { ok: false, reason: 'WebGL initialisation failed.' } }
}
export function initialQuality(): Quality {
  const coarse = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches
  const cores = navigator.hardwareConcurrency ?? 4
  return coarse || cores <= 4 ? 'medium' : 'high'
}
