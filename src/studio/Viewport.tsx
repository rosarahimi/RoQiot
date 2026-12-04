import { Suspense, useEffect, useImperativeHandle, useMemo, useRef, useState, forwardRef } from 'react'
import { Canvas, useThree, type ThreeEvent } from '@react-three/fiber'
import { OrbitControls, OrthographicCamera, PerspectiveCamera, ContactShadows, Environment, Lightformer, PerformanceMonitor } from '@react-three/drei'
import * as THREE from 'three'
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js'
import { getPart } from './registry'
import { allSockets, children, compatibleSockets, rootPart, scaledSocketPos } from './design'
import { darkMaterial, disposeResources, faceTexture, geometryFor, glassMaterial, materialFor, QUALITY, type Highlight, type Quality } from './resources'
import type { Design, PlacedPart, Primitive } from './types'

export type ViewName = 'iso' | 'front' | 'rear' | 'left' | 'right' | 'top'
export type EnvName = 'studio' | 'soft' | 'warm' | 'cool'
export interface ViewportApi { snapAt(clientX: number, clientY: number, defId: string): { partUid: string; socketId: string } | null; screenshot(): string | null; exportGLB(): Promise<ArrayBuffer> }
interface Props {
  design: Design; selected: string | null; armedDef: string | null; hovered: string | null
  view: { name: ViewName; nonce: number }; ortho: boolean; env: EnvName; xray: boolean; quality: Quality
  onSelect(id: string | null): void; onHover(id: string | null): void; onSocket(partUid: string, socketId: string): void; onQuality(q: Quality): void
}
const TARGET = new THREE.Vector3(0, 1, 0)
const VIEW_POS: Record<ViewName, [number, number, number]> = { iso: [4.6, 3.4, 6.2], front: [0, 1.2, 8], rear: [0, 1.2, -8], left: [-8, 1.2, 0], right: [8, 1.2, 0], top: [0, 10, 0.001] }

function PrimMesh({ prim, part, design, hl, xray, q }: { prim: Primitive; part: PlacedPart; design: Design; hl: Highlight; xray: boolean; q: Quality }) {
  const g = design.global
  const geo = geometryFor(prim, q)
  const mat = useMemo(() => {
    if (prim.role === 'dark') return darkMaterial(false, hl)
    if (prim.role === 'glass') return glassMaterial()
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

function PartNode({ part, parent, design, sel, hov, xray, q, onSelect, onHover }: { part: PlacedPart; parent: PlacedPart | null; design: Design; sel: string | null; hov: string | null; xray: boolean; q: Quality; onSelect: Props['onSelect']; onHover: Props['onHover'] }) {
  const def = getPart(part.defId)
  let pos: [number, number, number] = [0, 0, 0]; let rot: [number, number, number] = [0, 0, 0]
  if (parent) {
    const s = getPart(parent.defId).sockets.find(x => x.id === part.socketId)
    if (s) { pos = scaledSocketPos(s, parent.scale); rot = s.rot ?? [0, 0, 0] }
  }
  const hl: Highlight = sel === part.uid ? 'selected' : hov === part.uid ? 'hover' : 'none'
  return (
    <group position={pos} rotation={rot}>
      <group scale={part.scale}
        onClick={(e: ThreeEvent<MouseEvent>) => { e.stopPropagation(); onSelect(part.uid) }}
        onPointerOver={(e: ThreeEvent<PointerEvent>) => { e.stopPropagation(); onHover(part.uid); document.body.style.cursor = 'pointer' }}
        onPointerOut={() => { onHover(null); document.body.style.cursor = '' }}>
        {def.prims.map((p, i) => <PrimMesh key={i} prim={p} part={part} design={design} hl={hl} xray={xray} q={q} />)}
      </group>
      {children(design, part.uid).map(c => <PartNode key={c.uid} part={c} parent={part} design={design} sel={sel} hov={hov} xray={xray} q={q} onSelect={onSelect} onHover={onHover} />)}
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

function Rig({ view, ortho, apiRef, design, controlsRef }: { view: Props['view']; ortho: boolean; apiRef: React.Ref<ViewportApi>; design: Design; controlsRef: React.MutableRefObject<any> }) {
  const { camera, gl, scene, invalidate, size } = useThree()
  useEffect(() => {
    const [x, y, z] = VIEW_POS[view.name]
    camera.position.set(x, y, z); camera.up.set(0, 1, 0); camera.lookAt(TARGET)
    if (controlsRef.current) { controlsRef.current.target.copy(TARGET); controlsRef.current.update() }
    invalidate()
  }, [view.name, view.nonce, ortho, camera, invalidate, controlsRef])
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
      return best
    },
    exportGLB() {
      const hidden: THREE.Object3D[] = []
      scene.traverse(o => { if (o.userData.noExport && o.visible) { o.visible = false; hidden.push(o) } })
      return new Promise<ArrayBuffer>((resolve, reject) => {
        new GLTFExporter().parse(scene, r => { hidden.forEach(o => (o.visible = true)); resolve(r as ArrayBuffer) }, e => { hidden.forEach(o => (o.visible = true)); reject(e) }, { binary: true, onlyVisible: true })
      })
    },
    screenshot() { try { gl.render(scene, camera); return gl.domElement.toDataURL('image/png') } catch { return null } },
  }), [gl, scene, camera, size])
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
  const controlsRef = useRef<any>(null)
  const Q = QUALITY[p.quality]
  const [dpr] = useState(() => Math.min(window.devicePixelRatio || 1, 2))
  useEffect(() => () => disposeResources(), [])
  const order: Quality[] = ['high', 'medium', 'low']
  return (
    <Canvas frameloop="demand" shadows dpr={[1, Math.min(dpr, Q.dprMax)]} gl={{ antialias: true, powerPreference: 'high-performance', alpha: true }}
      onPointerMissed={() => p.onSelect(null)} style={{ touchAction: 'none' }} aria-label="3D robot viewport">
      <PerformanceMonitor onDecline={() => p.onQuality(order[Math.min(2, order.indexOf(p.quality) + 1)])} flipflops={3} />
      {p.ortho ? <OrthographicCamera makeDefault zoom={78} near={-50} far={100} position={VIEW_POS.iso} /> : <PerspectiveCamera makeDefault fov={38} near={0.1} far={100} position={VIEW_POS.iso} />}
      <OrbitControls ref={controlsRef} makeDefault target={TARGET} enablePan enableZoom enableRotate minDistance={2.5} maxDistance={22} minZoom={25} maxZoom={260} maxPolarAngle={Math.PI * 0.98} />
      <Rig view={p.view} ortho={p.ortho} apiRef={apiRef} design={p.design} controlsRef={controlsRef} />
      <ambientLight intensity={0.35} />
      <directionalLight position={[4, 8, 5]} intensity={1.6} castShadow shadow-mapSize={[Q.shadow, Q.shadow]} shadow-camera-left={-6} shadow-camera-right={6} shadow-camera-top={6} shadow-camera-bottom={-6} shadow-bias={-0.0004} />
      <Suspense fallback={null}><EnvLights env={p.env} /></Suspense>
      <group position={[0, 0, 0]}>
        {root && <PartNode part={root} parent={null} design={p.design} sel={p.selected} hov={p.hovered} xray={p.xray} q={p.quality} onSelect={p.onSelect} onHover={p.onHover} />}
        {p.armedDef && <group userData={{ noExport: true }}><SocketMarkers design={p.design} defId={p.armedDef} onSocket={p.onSocket} /></group>}
      </group>
      <mesh userData={{ noExport: true }} rotation-x={-Math.PI / 2} position={[0, -0.002, 0]} receiveShadow>
        <circleGeometry args={[9, 64]} /><shadowMaterial opacity={0.16} />
      </mesh>
      <mesh userData={{ noExport: true }} rotation-x={-Math.PI / 2} position={[0, 0.001, 0]}><ringGeometry args={[2.95, 3, 128]} /><meshBasicMaterial color="#9100EA" transparent opacity={0.25} /></mesh>
      <mesh userData={{ noExport: true }} rotation-x={-Math.PI / 2} position={[0, 0.001, 0]}><ringGeometry args={[4.45, 4.47, 128]} /><meshBasicMaterial color="#4656F4" transparent opacity={0.18} /></mesh>
      <ContactShadows userData={{ noExport: true }} position={[0, 0.003, 0]} opacity={0.5} scale={14} blur={2.4} far={5} resolution={Q.contact} color="#2a1058" />
    </Canvas>
  )
})
