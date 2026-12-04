import { Suspense, useEffect, useImperativeHandle, useMemo, useRef, useState, forwardRef } from 'react'
import { Canvas, useThree, type ThreeEvent } from '@react-three/fiber'
import { OrbitControls, OrthographicCamera, PerspectiveCamera, ContactShadows, Environment, Lightformer, PerformanceMonitor } from '@react-three/drei'
import * as THREE from 'three'
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js'
import { H1_NOMINAL_HEIGHT_MM, jointRotation, linkRotation } from './articulation'
import { getPart } from './registry'
import { children, compatibleSockets, descendants, geometryScale, rootPart, scaledSocketPos, worldMatrices } from './design'
import { fittedShell, isExterior } from './custom-shell'
import { isOptimusStudy } from './optimus-study'
import { darkMaterial, disposeResources, faceTexture, geometryFor, glassMaterial, materialFor, visorMaterial, QUALITY, type Highlight, type Quality } from './resources'
import type { Design, PartLink, PlacedPart, Primitive } from './types'

export type ViewName = 'iso' | 'front' | 'rear' | 'left' | 'right' | 'top'
export type EnvName = 'studio' | 'soft' | 'warm' | 'cool'
export interface ViewportApi { snapAt(clientX: number, clientY: number, defId: string): { partUid: string; socketId: string } | null; screenshot(): string | null; exportGLB(): Promise<ArrayBuffer> }
interface Props {
  design: Design; selected: string | null; armedDef: string | null; hovered: string | null
  view: { name: ViewName; nonce: number }; ortho: boolean; env: EnvName; xray: boolean; quality: Quality
  focusUid?: string
  onSelect(id: string | null): void; onHover(id: string | null): void; onSocket(partUid: string, socketId: string): void; onQuality(q: Quality): void
}
const TARGET = new THREE.Vector3(0, 1, 0)
const VIEW_POS: Record<ViewName, [number, number, number]> = { iso: [4.6, 3.4, 6.2], front: [0, 1.2, 8], rear: [0, 1.2, -8], left: [-8, 1.2, 0], right: [8, 1.2, 0], top: [0, 10, 0.001] }

type MeshAppearance = { part: PlacedPart; design: Design; hl: Highlight; xray: boolean; q: Quality }

function PrimMesh({ prim, part, design, hl, xray, q, geometry }: MeshAppearance & { prim: Primitive; geometry?: THREE.BufferGeometry }) {
  const g = design.global
  const geo = geometry ?? geometryFor(prim, q)
  const mat = useMemo(() => {
    if (prim.role === 'dark') return darkMaterial(false, hl)
    if (prim.role === 'glass') return glassMaterial()
    if (prim.role === 'visor') return visorMaterial(hl)
    if (prim.role === 'emissive') return null
    const color = prim.role === 'accent' ? g.accentColor : (part.color ?? g.bodyColor)
    return materialFor({ color, material: part.material ?? g.material, finish: part.finish ?? g.finish, highlight: hl, xray: xray && !prim.internal && (getPart(part.defId).category === 'body') })
  }, [prim.role, prim.internal, g.accentColor, g.bodyColor, g.material, g.finish, part.color, part.material, part.finish, hl, xray, part.defId])
  const tex = prim.role === 'emissive' ? faceTexture(g.face, g.accentColor) : null
  return (
    <mesh geometry={geo} material={mat ?? undefined} position={prim.pos} rotation={prim.rot} castShadow={prim.role !== 'emissive'} receiveShadow>
      {prim.role === 'emissive' && <meshBasicMaterial map={tex} toneMapped={false} />}
    </mesh>
  )
}

function Mechanism({ link, ...appearance }: MeshAppearance & { link: PartLink }) {
  return <group name={link.name} position={link.pos} rotation={linkRotation(link, appearance.part)}>
    {link.prims.map((prim, i) => <PrimMesh key={i} prim={prim} {...appearance} />)}
    {link.links?.map(child => <Mechanism key={child.name} link={child} {...appearance} />)}
  </group>
}

const importedAppearance: Primitive = { shape: 'box', size: [1, 1, 1], role: 'body' }

function PartNode({ part, parent, design, sel, hov, xray, q, onSelect, onHover }: { part: PlacedPart; parent: PlacedPart | null; design: Design; sel: string | null; hov: string | null; xray: boolean; q: Quality; onSelect: Props['onSelect']; onHover: Props['onHover'] }) {
  const def = getPart(part.defId)
  const imported = useMemo(() => part.exteriorMesh ? fittedShell(part.exteriorMesh, def) : null, [part.exteriorMesh, def])
  useEffect(() => () => imported?.dispose(), [imported])
  let pos: [number, number, number] = [0, 0, 0]; let rot: [number, number, number] = [0, 0, 0]
  if (parent) {
    const s = getPart(parent.defId).sockets.find(x => x.id === part.socketId)
    if (s) { pos = scaledSocketPos(s, parent.scale); rot = s.rot ?? [0, 0, 0] }
  }
  const hl: Highlight = sel === part.uid ? 'selected' : hov === part.uid ? 'hover' : 'none'
  const appearance = { part, design, hl, xray, q }
  const name = part.socketId ? `${def.name} · ${part.socketId}` : def.name
  return (
    <group name={name} position={pos} rotation={rot}>
      <group name={`${name} / joint`} rotation={jointRotation(part)}>
        <group name={`${def.name} / geometry`} scale={geometryScale(design, part)}
          onClick={(e: ThreeEvent<MouseEvent>) => { e.stopPropagation(); onSelect(part.uid) }}
          onPointerOver={(e: ThreeEvent<PointerEvent>) => { e.stopPropagation(); onHover(part.uid); document.body.style.cursor = 'pointer' }}
          onPointerOut={() => { onHover(null); document.body.style.cursor = '' }}>
          {def.prims.map((p, i) => imported && isExterior(p) ? null : <PrimMesh key={i} prim={p} {...appearance} />)}
          {imported && <PrimMesh prim={importedAppearance} geometry={imported} {...appearance} />}
          {def.links?.map(link => <Mechanism key={link.name} link={link} {...appearance} />)}
        </group>
        {children(design, part.uid).map(c => <PartNode key={c.uid} part={c} parent={part} design={design} sel={sel} hov={hov} xray={xray} q={q} onSelect={onSelect} onHover={onHover} />)}
      </group>
    </group>
  )
}

function SocketMarkers({ design, defId, onSocket }: { design: Design; defId: string; onSocket: Props['onSocket'] }) {
  const refs = useMemo(() => compatibleSockets(design, defId), [design, defId])
  return <>{refs.map(r => (
    <mesh key={r.partUid + r.socketId} position={r.world} onClick={e => { e.stopPropagation(); onSocket(r.partUid, r.socketId) }}
      onPointerOver={() => (document.body.style.cursor = 'pointer')} onPointerOut={() => (document.body.style.cursor = '')}>
      <sphereGeometry args={[0.13, 16, 16]} />
      <meshBasicMaterial color="#9100EA" transparent opacity={0.85} depthTest={false} />
    </mesh>
  ))}</>
}

export function modelBounds(design: Design, focusUid?: string) {
  const matrices = worldMatrices(design)
  const bounds = new THREE.Box3()
  const focus = focusUid ? new Set([focusUid, ...descendants(design, focusUid)]) : null
  for (const part of design.parts) {
    if (focus && !focus.has(part.uid)) continue
    const world = matrices.get(part.uid)
    if (!world) continue
    const scaled = world.clone().scale(new THREE.Vector3(...geometryScale(design, part)))
    const addGeometry = (primitives: Primitive[], matrix: THREE.Matrix4) => {
      for (const primitive of primitives) {
        const geometry = geometryFor(primitive, 'high')
        if (!geometry.boundingBox) geometry.computeBoundingBox()
        const rotation = new THREE.Euler(...(primitive.rot ?? [0, 0, 0]))
        const transform = new THREE.Matrix4().makeRotationFromEuler(rotation)
          .setPosition(new THREE.Vector3(...(primitive.pos ?? [0, 0, 0])))
        bounds.union(geometry.boundingBox!.clone().applyMatrix4(matrix.clone().multiply(transform)))
      }
    }
    const addLink = (link: PartLink, matrix: THREE.Matrix4) => {
      const transform = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...linkRotation(link, part)))
        .setPosition(new THREE.Vector3(...link.pos))
      const next = matrix.clone().multiply(transform)
      addGeometry(link.prims, next)
      link.links?.forEach(child => addLink(child, next))
    }
    const def = getPart(part.defId)
    addGeometry(def.prims, scaled)
    def.links?.forEach(link => addLink(link, scaled))
  }
  return bounds
}

function Rig({ view, ortho, apiRef, design, controlsRef, bounds, modelRef, focusUid }: {
  view: Props['view']; ortho: boolean; apiRef: React.Ref<ViewportApi>; design: Design
  controlsRef: React.MutableRefObject<any>; bounds: THREE.Box3; modelRef: React.RefObject<THREE.Group | null>; focusUid?: string
}) {
  const { camera, gl, scene, invalidate, size } = useThree()
  const boundsRef = useRef(bounds)
  boundsRef.current = bounds
  const hasModel = design.parts.length > 0
  useEffect(() => {
    if (size.width === 0 || size.height === 0) return
    const box = boundsRef.current
    const center = box.isEmpty() ? TARGET : box.getCenter(new THREE.Vector3())
    const radius = box.isEmpty() ? 1.4 : box.getSize(new THREE.Vector3()).length() / 2
    const axis = new THREE.Vector3(...VIEW_POS[view.name]).sub(TARGET).normalize()
    const aspect = Math.min(1, size.width / size.height)
    const halfFov = Math.atan(Math.tan(THREE.MathUtils.degToRad(19)) * aspect)
    const distance = Math.max(focusUid ? 0.14 : 2.5, radius * 1.1 / Math.sin(halfFov))
    camera.position.copy(center).addScaledVector(axis, distance)
    camera.up.set(0, 1, 0)
    camera.lookAt(center)
    if (camera instanceof THREE.OrthographicCamera) {
      camera.zoom = Math.max(10, Math.min(1200, Math.min(size.width, size.height) / (2.2 * radius)))
      camera.updateProjectionMatrix()
    }
    if (controlsRef.current) { controlsRef.current.target.copy(center); controlsRef.current.update() }
    invalidate()
  }, [view.name, view.nonce, ortho, camera, invalidate, controlsRef, design.id, hasModel, size.width, size.height, focusUid])
  const designRef = useRef(design); designRef.current = design
  useImperativeHandle(apiRef, () => ({
    snapAt(cx, cy, defId) {
      const rect = gl.domElement.getBoundingClientRect()
      const refs = compatibleSockets(designRef.current, defId); if (!refs.length) return null
      let best: { partUid: string; socketId: string } | null = null; let bd = Infinity
      for (const r of refs) {
        const p = r.world.clone().project(camera)
        const px = rect.left + ((p.x + 1) / 2) * rect.width; const py = rect.top + ((1 - p.y) / 2) * rect.height
        const d = Math.hypot(px - cx, py - cy)
        if (d < bd) { bd = d; best = { partUid: r.partUid, socketId: r.socketId } }
      }
      return bd <= 48 ? best : null
    },
    exportGLB() {
      const model = modelRef.current
      if (!model?.children.length) return Promise.reject(new Error('Add a body before exporting.'))
      const design = designRef.current
      const output = new THREE.Group()
      output.name = design.name
      const assembly = model.clone(true)
      const posedBounds = new THREE.Box3().setFromObject(assembly, true)
      assembly.position.y = posedBounds.isEmpty() ? 0 : -posedBounds.min.y
      const rootId = rootPart(design)?.defId
      const height = design.global.nominalHeightMm ?? (rootId === 'h1-torso' || isOptimusStudy(rootId) ? H1_NOMINAL_HEIGHT_MM : undefined)
      if (height) {
        const neutral = { ...design, parts: design.parts.map(part => ({ ...part, pitch: 0, yaw: 0, roll: 0, controls: undefined })) }
        const neutralHeight = modelBounds(neutral).getSize(new THREE.Vector3()).y
        if (neutralHeight > 0) output.scale.setScalar(height / (1000 * neutralHeight))
      }
      output.add(assembly)
      return new Promise<ArrayBuffer>((resolve, reject) => {
        new GLTFExporter().parse(output, r => resolve(r as ArrayBuffer), reject, { binary: true, onlyVisible: true, trs: true })
      })
    },
    screenshot() { try { gl.render(scene, camera); return gl.domElement.toDataURL('image/png') } catch { return null } },
  }), [gl, scene, camera, modelRef])
  return null
}

function EnvLights({ env }: { env: EnvName }) {
  const cfg = { studio: ['#ffffff', '#ffffff', '#EADBFF'], soft: ['#F4EEFF', '#F4EEFF', '#FFFFFF'], warm: ['#FFE9CC', '#FFF3E0', '#FFD9B0'], cool: ['#DDE6FF', '#EEF1FF', '#C9D4FF'] }[env]
  const k = env === 'soft' ? 1.4 : 3
  return (
    <Environment resolution={128} frames={1} key={env}>
      <Lightformer form="rect" intensity={k * 2} position={[0, 5, 0]} rotation-x={Math.PI / 2} scale={[10, 10, 1]} color={cfg[0]} />
      <Lightformer form="rect" intensity={k * 1.5} position={[-5, 2, 2]} rotation-y={Math.PI / 2} scale={[6, 4, 1]} color={cfg[1]} />
      <Lightformer form="rect" intensity={k} position={[5, 1, -2]} rotation-y={-Math.PI / 2} scale={[6, 4, 1]} color={cfg[2]} />
      <Lightformer form="ring" intensity={k * 0.8} position={[0, 2, -6]} scale={5} color="#9100EA" />
    </Environment>
  )
}

export const Viewport = forwardRef<ViewportApi, Props>(function Viewport(p, apiRef) {
  const root = rootPart(p.design)
  const modelRef = useRef<THREE.Group>(null)
  const controlsRef = useRef<any>(null)
  const bounds = useMemo(() => modelBounds(p.design), [p.design.parts])
  const framed = useMemo(() => p.focusUid ? modelBounds(p.design, p.focusUid) : bounds, [bounds, p.design.parts, p.focusUid])
  const floor = bounds.isEmpty() ? 0 : bounds.min.y
  const Q = QUALITY[p.quality]
  const [dpr] = useState(() => Math.min(window.devicePixelRatio || 1, 2))
  useEffect(() => () => disposeResources(), [])
  const order: Quality[] = ['high', 'medium', 'low']
  return (
    <Canvas frameloop="demand" shadows dpr={[1, Math.min(dpr, Q.dprMax)]} gl={{ antialias: true, powerPreference: 'high-performance', alpha: true }}
      onPointerMissed={() => p.onSelect(null)} style={{ touchAction: 'none' }} aria-label="3D robot viewport">
      <PerformanceMonitor onDecline={() => p.onQuality(order[Math.min(2, order.indexOf(p.quality) + 1)])} flipflops={3} />
      {p.ortho ? <OrthographicCamera makeDefault zoom={78} near={-50} far={100} position={VIEW_POS.iso} /> : <PerspectiveCamera makeDefault fov={38} near={0.025} far={100} position={VIEW_POS.iso} />}
      <OrbitControls ref={controlsRef} makeDefault target={TARGET} enablePan enableZoom enableRotate minDistance={p.focusUid ? 0.12 : 2.5} maxDistance={90} minZoom={10} maxZoom={1200} maxPolarAngle={Math.PI * 0.98} />
      <Rig view={p.view} ortho={p.ortho} apiRef={apiRef} design={p.design} controlsRef={controlsRef} bounds={framed} modelRef={modelRef} focusUid={p.focusUid} />
      <ambientLight intensity={0.35} />
      <directionalLight position={[4, 8, 5]} intensity={1.6} castShadow shadow-mapSize={[Q.shadow, Q.shadow]} shadow-camera-left={-6} shadow-camera-right={6} shadow-camera-top={6} shadow-camera-bottom={-6} shadow-bias={-0.0004} />
      <Suspense fallback={null}><EnvLights env={p.env} /></Suspense>
      <group ref={modelRef}>
        {root && <PartNode part={root} parent={null} design={p.design} sel={p.selected} hov={p.hovered} xray={p.xray} q={p.quality} onSelect={p.onSelect} onHover={p.onHover} />}
      </group>
      {p.armedDef && <SocketMarkers design={p.design} defId={p.armedDef} onSocket={p.onSocket} />}
      <group position-y={floor}>
        <mesh rotation-x={-Math.PI / 2} position={[0, -0.002, 0]} receiveShadow>
          <circleGeometry args={[9, 64]} /><shadowMaterial opacity={0.16} />
        </mesh>
        <mesh rotation-x={-Math.PI / 2} position={[0, 0.001, 0]}><ringGeometry args={[1.48, 1.49, 96]} /><meshBasicMaterial color="#BB9BFA" transparent opacity={0.31} /></mesh>
        <ContactShadows position={[0, 0.003, 0]} opacity={0.5} scale={14} blur={2.4} far={5} resolution={Q.contact} color="#2a1058" />
      </group>
    </Canvas>
  )
})
