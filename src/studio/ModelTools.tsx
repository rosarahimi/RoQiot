import { useState } from 'react'
import { GRIPS, H1_NOMINAL_HEIGHT_MM } from './articulation'
import { encodeShell, isExterior } from './custom-shell'
import { findPart, jointRanges, type PartPatch } from './design'
import { MAX_DESIGN_MESH_CHARS, MAX_SHELL_TRIANGLES } from './mesh-format'
import { getPart } from './registry'
import { useStudio } from './store'
import type { JointAxis, PlacedPart, Vec3 } from './types'

const proportions = [
  { id: 'width', label: 'Torso width', axis: 0, parts: ['h1-torso'] },
  { id: 'arms', label: 'Arm length', axis: 1, parts: ['h1-arm', 'h1-forearm'] },
  { id: 'legs', label: 'Leg length', axis: 1, parts: ['h1-thigh', 'h1-shin'] },
] as const

const poses: { id: string; label: string; joints: Record<string, PartPatch> }[] = [
  { id: 'neutral', label: 'Neutral', joints: {} },
  { id: 'reach', label: 'Reach', joints: { 'shoulder-r': { pitch: -63, roll: 8 }, elbow: { pitch: -48 }, neck: { yaw: 18 } } },
  { id: 'crouch', label: 'Crouch', joints: {
    'hip-l': { pitch: -28 }, 'hip-r': { pitch: -28 }, knee: { pitch: 55 }, ankle: { pitch: -27 },
    'shoulder-l': { pitch: -28 }, 'shoulder-r': { pitch: -28 }, elbow: { pitch: -26 },
  } },
]

export function ProportionTools() {
  const { design, setGlobal, patchParts } = useStudio()
  return <details className="studio-detail" open>
    <summary>Frame & pose</summary>
    <div className="stack">
      <label className="field"><span>Neutral export height</span>
        <select value={design.global.nominalHeightMm ?? H1_NOMINAL_HEIGHT_MM} onChange={e => setGlobal({ nominalHeightMm: Number(e.target.value) })}>
          {[1200, 1500, 1650, 1750, 1850, 2000, 2200].map(mm => <option key={mm} value={mm}>{mm} mm</option>)}
        </select>
        <small>Controls GLB scale in metres.</small>
      </label>
      {proportions.map(group => {
        const parts = design.parts.filter(part => group.parts.some(id => id === part.defId.replace(/^gen3-/, 'h1-')))
        if (!parts.length) return null
        const scale = parts[0].scale[group.axis]
        const mixed = parts.some(part => part.scale[group.axis] !== scale)
        return <label className="field" key={group.id}><span>{group.label} · {mixed ? 'Mixed' : `${Math.round(scale * 100)}%`}</span>
          <input type="range" min="0.75" max="1.3" step="0.01" value={scale} onChange={event => {
            const value = Number(event.target.value)
            const edits = new Map(parts.map(part => {
              const next: Vec3 = [...part.scale]
              next[group.axis] = value
              return [part.uid, { scale: next }]
            }))
            patchParts(edits, `proportion:${group.id}`)
          }} />
        </label>
      })}
      <div className="studio-finish-grid" role="group" aria-label="Pose presets">
        {poses.map(pose => <button key={pose.id} onClick={() => {
          const edits = new Map<string, PartPatch>()
          for (const part of design.parts) {
            if (!part.socketId || !Object.keys(jointRanges(design, part)).length) continue
            const skipLeftElbow = pose.id === 'reach' && part.socketId === 'elbow'
              && findPart(design, part.parentUid)?.socketId !== 'shoulder-r'
            edits.set(part.uid, { pitch: 0, yaw: 0, roll: 0, ...(!skipLeftElbow && pose.joints[part.socketId]) })
          }
          patchParts(edits)
        }}>{pose.label}</button>)}
      </div>
    </div>
  </details>
}

const axisLabels: Record<JointAxis, string> = { pitch: 'Joint angle (pitch)', yaw: 'Axial turn (yaw)', roll: 'Side tilt (roll)' }
const axes: JointAxis[] = ['pitch', 'yaw', 'roll']

export function ArticulationControls({ part, patch }: { part: PlacedPart; patch: (values: PartPatch, key?: string) => void }) {
  const design = useStudio(state => state.design)
  const ranges = jointRanges(design, part)
  const controls = getPart(part.defId).controls
  return <>
    {axes.map(axis => {
      const range = ranges[axis]
      if (!range) return null
      return <label className="field" key={axis}><span>{axisLabels[axis]} · {part[axis] ?? 0}°</span>
        <input type="range" min={range[0]} max={range[1]} step={1} value={part[axis] ?? 0}
          onChange={event => patch({ [axis]: Number(event.target.value) }, axis)} />
      </label>
    })}
    {controls && <fieldset className="studio-detail field">
      <legend>Finger articulation</legend>
      <div className="studio-finish-grid" role="group" aria-label="Grip presets">
        {GRIPS.map(grip => <button key={grip.name} onClick={() => patch({ controls: grip.controls })}>{grip.name}</button>)}
      </div>
      {controls.map(control => <label className="field" key={control.id}><span>{control.label} · {part.controls?.[control.id] ?? 0}°</span>
        <input type="range" min="0" max={control.max} step="1" value={part.controls?.[control.id] ?? 0}
          onChange={event => patch({ controls: { [control.id]: Number(event.target.value) } }, control.id)} />
      </label>)}
    </fieldset>}
  </>
}

export function ExteriorImport({ part }: { part: PlacedPart }) {
  const [axis, setAxis] = useState<'y' | 'z'>('z')
  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState(false)
  const definition = getPart(part.defId)
  if (!definition.prims.some(isExterior)) return null

  async function load(file: File) {
    const currentId = useStudio.getState().design.id
    setBusy(true)
    setStatus('')
    try {
      if (!file.name.toLowerCase().endsWith('.stl') || file.size > 2_000_000) throw new Error('Choose an STL file smaller than 2 MB.')
      const exteriorMesh = encodeShell(await file.arrayBuffer(), axis)
      const state = useStudio.getState()
      const current = findPart(state.design, part.uid)
      if (state.design.id !== currentId || current?.defId !== part.defId) return
      const otherSize = state.design.parts.reduce((sum, p) => sum + (p.uid === part.uid ? 0 : p.exteriorMesh?.length ?? 0), 0)
      if (otherSize + exteriorMesh.length > MAX_DESIGN_MESH_CHARS) throw new Error('This design is at its mesh limit. Use a lighter STL or remove another custom exterior.')
      state.patchPart(part.uid, { exteriorMesh })
      setStatus('Custom exterior applied.')
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'The exterior could not be loaded.')
    } finally { setBusy(false) }
  }

  return <details className="studio-detail"><summary>Custom CAD exterior</summary>
    <div className="stack">
      <p className="small muted">The STL fits this part’s exterior bounds. Its attachment points and moving joints keep their positions. The mesh is saved with the design.</p>
      <label className="field"><span>STL up axis</span>
        <select value={axis} onChange={event => setAxis(event.target.value as 'y' | 'z')}>
          <option value="z">Z up</option><option value="y">Y up</option>
        </select>
      </label>
      <label className="field"><span>Import STL exterior</span>
        <input type="file" accept=".stl" disabled={busy} onChange={event => {
          const file = event.target.files?.[0]
          event.target.value = ''
          if (file) void load(file)
        }} />
        <small>{MAX_SHELL_TRIANGLES.toLocaleString('en-US')} triangles per part</small>
      </label>
      {part.exteriorMesh && <button className="btn btn-sm" disabled={busy} onClick={() => {
        useStudio.getState().patchPart(part.uid, { exteriorMesh: undefined })
        setStatus('Stock exterior restored.')
      }}>Restore stock exterior</button>}
      {status && <p className="small" role="status">{status}</p>}
    </div>
  </details>
}
