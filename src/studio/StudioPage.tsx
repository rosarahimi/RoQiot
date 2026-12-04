import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { buildTemplate, TEMPLATE_OPTIONS } from './templates'
import { Viewport, type ViewName, type EnvName, type ViewportApi } from './Viewport'
import { useStudio, SAVE_LABEL } from './store'
import { CAPABILITIES, CATEGORY_LABEL, FAMILIES, PALETTE, PARTS, PART_MAP, getPart } from './registry'
import { computeTotals, ENGINEERING_NOTICE, validateDesign } from './compat'
import { descendants, exportComponentList, findPart, mobilityOf, children, rootPart, oppositePart, type PartPatch } from './design'
import { detectWebGL, initialQuality, type Quality } from './resources'
import { listLocal, listCloud, loadCloud, loadLocal, listVersions, loadVersion, migrateLocalToCloud } from './persistence'
import { QuotationDialog } from './QuotationDialog'
import { PlatformList } from './PlatformList'
import { ArticulationControls, ExteriorImport, ProportionTools } from './ModelTools'
import { isOptimusStudy } from './optimus-study'
import { useAuth } from '../lib/auth'
import { backendConfigured } from '../lib/config'
import type { Category, Design, FaceKind, Finish, MaterialKind, PlacedPart } from './types'
import './studio.css'

const download = (name: string, data: BlobPart, type: string) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000) }
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'robot-design'

export default function StudioPage() {
  const gl = useMemo(detectWebGL, [])
  const st = useStudio()
  const { user } = useAuth()
  const api = useRef<ViewportApi>(null)
  const [view, setView] = useState<{ name: ViewName; nonce: number }>({ name: 'iso', nonce: 0 })
  const [focus, setFocus] = useState<{ part: string; design: string } | null>(null)
  const [ortho, setOrtho] = useState(false); const [env, setEnv] = useState<EnvName>('studio'); const [xray, setXray] = useState(false)
  const [quality, setQuality] = useState<Quality>(initialQuality)
  const [hovered, setHovered] = useState<string | null>(null)
  const [left, setLeft] = useState(false); const [right, setRight] = useState(false)
  const [library, setLibrary] = useState<'platforms' | 'parts'>('platforms')
  const [tab, setTab] = useState<'design' | 'part' | 'check'>('design')
  const [dialog, setDialog] = useState<null | 'quote' | 'open' | 'versions' | 'templates'>(null)

  const [sp] = useSearchParams()
  const template = sp.get('template')
  useEffect(() => {
    let active = true
    void st.hydrate().then(() => {
      if (!active || !template) return
      const design = buildTemplate(template)
      if (design) st.startTemplate(design).catch(() => st.flash('Could not save the current design on this device.'))
    })
    return () => { active = false }
  }, [template, st.hydrate, st.startTemplate, st.flash])
  useEffect(() => { st.setUser(user?.id ?? null); if (user) void migrateLocalToCloud(user.id).then(n => n > 0 && st.flash(`Moved ${n} local draft${n > 1 ? 's' : ''} to your private account.`)) }, [user?.id])
  useEffect(() => { if (st.selected) setTab('part') }, [st.selected])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement; if (['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName)) return
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? st.redo() : st.undo() }
      else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') { e.preventDefault(); st.redo() }
      else if ((e.key === 'Delete' || e.key === 'Backspace') && st.selected) { e.preventDefault(); st.remove(st.selected) }
      else if (e.key === 'Escape') { st.arm(null); st.select(null) }
    }
    window.addEventListener('keydown', onKey); return () => window.removeEventListener('keydown', onKey)
  }, [st.selected])
  useEffect(() => { document.title = 'Robot Studio · ROQIOT'; document.body.classList.add('studio-mode'); return () => document.body.classList.remove('studio-mode') }, [])

  const issues = useMemo(() => validateDesign(st.design), [st.design])
  const totals = useMemo(() => computeTotals(st.design), [st.design])
  const sel = findPart(st.design, st.selected)
  const errors = issues.filter(i => i.severity === 'error').length
  const platform = rootPart(st.design)
  const referenceStudy = isOptimusStudy(platform?.defId)
  const familyLabel = FAMILIES.find(family => family.id === st.design.family)?.name ?? 'Modular'
  const fitView = () => { setFocus(null); setView(current => ({ name: 'iso', nonce: current.nonce + 1 })) }
  const afterOpening = () => { setLeft(false); setRight(false); setTab('design'); fitView() }

  if (!gl.ok) return (
    <main className="container section"><h1>Robot Studio</h1>
      <p className="notice warn" role="alert">{gl.reason} The 3D editor needs WebGL. Try a recent version of Chrome, Edge, Safari or Firefox, and make sure hardware acceleration is enabled.</p>
      <p><Link className="btn" to="/robots">Browse robots instead</Link></p></main>)

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault(); const defId = e.dataTransfer.getData('text/roqiot-part'); if (!defId) return
    const def = PART_MAP.get(defId)
    if (!def) return
    if (def.attach.length === 0) { st.add(defId); return }
    const snap = api.current?.snapAt(e.clientX, e.clientY, defId)
    snap ? st.add(defId, snap) : st.flash(`No free compatible attachment point for ${def.name}.`)
    st.arm(null)
  }

  return (
    <div className="studio" data-left={left} data-right={right}>
      <header className="studio-bar">
        <Link to="/" className="brand-mini" aria-label="ROQIOT home"><img src={`${import.meta.env.BASE_URL}brand/roqiot-saturn.png`} alt="" width={34} height={27} /><span>Robot Studio</span></Link>
        <div className="studio-document">
          <input className="name-input" aria-label="Design name" value={st.design.name} onChange={e => st.rename(e.target.value)} maxLength={80} />
          <span className={`save-chip ${st.save}`} role="status" aria-live="polite">{SAVE_LABEL[st.save]}{st.save === 'failed' && <button className="link" onClick={() => void st.retrySync()}>Retry</button>}</span>
        </div>
        <div className="bar-group studio-history">
          <button className="btn btn-sm" onClick={st.undo} disabled={!st.past.length} aria-label="Undo" title="Undo (Ctrl+Z)">↶</button>
          <button className="btn btn-sm" onClick={st.redo} disabled={!st.future.length} aria-label="Redo" title="Redo (Ctrl+Shift+Z)">↷</button>
        </div>
        <div className="bar-group studio-actions">
          <button className="btn btn-sm" onClick={() => setDialog('open')}>Open</button>
          <button className="btn btn-sm wide-only" onClick={() => setDialog('templates')}>Templates</button>
          <button className="btn btn-sm wide-only" onClick={() => { st.newBlank(); setLibrary('parts'); afterOpening() }}>New</button>
          <button className="btn btn-sm wide-only" onClick={st.duplicate}>Duplicate</button>
          <ExportMenu api={api} />
          <button className="btn btn-primary btn-sm" onClick={() => setDialog('quote')} disabled={!st.design.parts.length || referenceStudy}
            title={referenceStudy ? 'Quote requests are unavailable for visual reference studies' : undefined}>Request quote</button>
        </div>
      </header>

      <div className="studio-body">
        <aside className="panel left" aria-label="Platforms and components">
          <div className="studio-panel-heading"><h2>Workspace</h2><button className="btn btn-sm studio-panel-close" onClick={() => setLeft(false)}>Close</button></div>
          <div className="studio-switch" role="group" aria-label="Workspace library">
            <button aria-pressed={library === 'platforms'} onClick={() => setLibrary('platforms')}>Platforms</button>
            <button aria-pressed={library === 'parts'} onClick={() => setLibrary('parts')}>Components</button>
          </div>
          {library === 'platforms' ? <PlatformList onOpen={afterOpening} /> : <Library />}
          <div className="workspace-links"><button className="link" onClick={() => setDialog('templates')}>All templates</button><Link to="/robots">Robot catalogue</Link><Link to="/contact?topic=business">Procurement enquiries</Link></div>
        </aside>
        <section className="viewport" onDragOver={e => e.preventDefault()} onDrop={onDrop} aria-label="3D workspace">
          <Viewport ref={api} design={st.design} selected={st.selected} armedDef={st.armedDef} hovered={hovered} view={view} ortho={ortho} env={env} xray={xray} quality={quality}
            focusUid={focus?.design === st.design.id && findPart(st.design, focus.part) ? focus.part : undefined}
            onSelect={st.select} onHover={setHovered} onSocket={(partUid, socketId) => st.armedDef && st.add(st.armedDef, { partUid, socketId })} onQuality={setQuality} />
          {platform ? <div className="studio-stage-meta"><span>3D configuration</span><strong>{familyLabel} platform</strong></div> :
            <div className="empty-hint"><strong>Choose a robot platform</strong><button className="btn btn-primary btn-sm" onClick={() => setDialog('templates')}>Explore templates</button></div>}
          {st.armedDef && <div className="armed-bar"><span>Tap a purple point to attach <b>{getPart(st.armedDef).name}</b></span><button className="btn btn-sm btn-primary" onClick={() => st.add(st.armedDef!)}>Auto-place</button><button className="btn btn-sm" onClick={() => st.arm(null)}>Cancel</button></div>}
          {st.message && <div className="toast" role="status" onClick={() => st.flash(null)}>{st.message}</div>}
          <div className="mobile-toggles"><button className="btn btn-sm" onClick={() => { setLeft(!left); setRight(false) }}>Workspace</button><button className="btn btn-sm" onClick={() => { setRight(!right); setLeft(false) }}>Configure</button></div>
          <div className="studio-camera" aria-label="3D view controls">
            <select aria-label="Camera view" value={view.name} onChange={e => setView({ name: e.target.value as ViewName, nonce: view.nonce + 1 })}>
              <option value="iso">Orbit</option><option value="front">Front</option><option value="rear">Rear</option><option value="left">Left</option><option value="right">Right</option><option value="top">Top</option>
            </select>
            <button className="btn btn-sm" onClick={fitView}>Fit</button>
            <button className="btn btn-sm wide-only" aria-pressed={ortho} onClick={() => setOrtho(!ortho)}>Ortho</button>
            <button className="btn btn-sm" aria-pressed={xray} onClick={() => setXray(!xray)}>X-ray</button>
            <select className="wide-only" aria-label="Lighting" value={env} onChange={e => setEnv(e.target.value as EnvName)}><option value="studio">Studio light</option><option value="soft">Soft light</option><option value="warm">Warm light</option><option value="cool">Cool light</option></select>
          </div>
        </section>
        <aside className="panel right" aria-label="Properties">
          <div className="studio-panel-heading"><h2>Configuration</h2><button className="btn btn-sm studio-panel-close" onClick={() => setRight(false)}>Close</button></div>
          <div className="studio-switch studio-inspector" role="tablist" aria-label="Configuration sections">
            {(['design', 'part', 'check'] as const).map(t => <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)}>{t === 'design' ? 'Design' : t === 'part' ? 'Part' : `Review${errors ? ` (${errors})` : ''}`}</button>)}
          </div>
          {tab === 'design' && <DesignPanel />}
          {tab === 'part' && (sel ? <PartPanel key={sel.uid} part={sel} onFocus={() => {
            setFocus({ part: sel.uid, design: st.design.id })
            setView(current => ({ name: 'iso', nonce: current.nonce + 1 }))
            setRight(false)
          }} /> : <p className="muted pad">Select a part in the viewport or the assembly list.</p>)}
          {tab === 'check' && <CheckPanel issues={issues} totals={totals} onQuote={() => setDialog('quote')} />}
        </aside>
      </div>
      {dialog === 'quote' && !referenceStudy && <QuotationDialog onClose={() => setDialog(null)} />}
      {dialog === 'open' && <OpenDialog onClose={() => setDialog(null)} onVersions={() => setDialog('versions')} />}
      {dialog === 'templates' && <TemplatesDialog onClose={() => setDialog(null)} onOpen={() => { setDialog(null); afterOpening() }} />}
      {dialog === 'versions' && <VersionsDialog onClose={() => setDialog(null)} />}
      {st.conflict && <ConflictDialog />}
    </div>
  )
}

function TemplatesDialog({ onClose, onOpen }: { onClose: () => void; onOpen: () => void }) {
  const startTemplate = useStudio(state => state.startTemplate)
  const [id, setId] = useState('humanoid')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  return (
    <div className="modal-back" role="dialog" aria-modal="true" aria-labelledby="templates-title">
      <form className="modal stack" onSubmit={async event => {
        event.preventDefault()
        const design = buildTemplate(id)
        if (!design || busy) return
        setBusy(true)
        setError('')
        try { await startTemplate(design); onOpen() }
        catch { setError('Could not save the current design on this device.'); setBusy(false) }
      }}>
        <h2 id="templates-title">Robot templates</h2>
        <label className="field"><span>Starting model</span>
          <select value={id} onChange={event => setId(event.target.value)}>
            {TEMPLATE_OPTIONS.map(option => <option key={option.id} value={option.id}>{option.name}</option>)}
          </select>
        </label>
        <p className="small muted">Each template opens as a new design. Find other designs under Open.</p>
        {error && <p className="notice err" role="alert">{error}</p>}
        <div className="row"><button className="btn btn-primary" disabled={busy}>Create design</button>
          <button type="button" className="btn" disabled={busy} onClick={onClose}>Cancel</button></div>
      </form>
    </div>
  )
}

function Library() {
  const st = useStudio()
  const [q, setQ] = useState(''); const [cat, setCat] = useState<Category | 'all'>('all'); const [fam, setFam] = useState('all')
  const root = rootPart(st.design); const rootFam = root ? getPart(root.defId).families : null
  const cats = [...new Set(PARTS.map(p => p.category))]
  const list = PARTS.filter(p => (cat === 'all' || p.category === cat) && p.name.toLowerCase().includes(q.toLowerCase()) && (fam === 'all' || p.families.includes(fam) || p.families.includes('modular')))
  return (
    <div className="lib">
      <div className="lib-head"><input type="search" placeholder="Search components" value={q} onChange={e => setQ(e.target.value)} aria-label="Search components" />
        <select value={cat} onChange={e => setCat(e.target.value as Category)} aria-label="Category"><option value="all">All categories</option>{cats.map(c => <option key={c} value={c}>{CATEGORY_LABEL[c]}</option>)}</select>
        <select value={fam} onChange={e => setFam(e.target.value)} aria-label="Robot family"><option value="all">All families</option>{FAMILIES.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}</select></div>
      <ul className="lib-list">{list.map(p => {
        const supported = !rootFam || p.attach.length === 0 || p.families.some(f => rootFam.includes(f)) || p.families.includes('modular')
        return (<li key={p.id}><button draggable className={`lib-item ${st.armedDef === p.id ? 'armed' : ''} ${supported ? '' : 'dim'}`}
          onDragStart={e => { e.dataTransfer.setData('text/roqiot-part', p.id); e.dataTransfer.effectAllowed = 'copy'; st.arm(p.attach.length ? p.id : null) }} onDragEnd={() => st.arm(null)}
          onClick={() => (p.attach.length === 0 ? st.add(p.id) : st.arm(st.armedDef === p.id ? null : p.id))} aria-pressed={st.armedDef === p.id}>
          <span className="lib-cat">{CATEGORY_LABEL[p.category]}</span><strong>{p.name}</strong><small>{p.description}</small>{!supported && <small className="warn-text">May not suit this robot family</small>}</button></li>)
      })}{!list.length && <li className="muted pad">No components match.</li>}</ul>
    </div>
  )
}

const FINISHES: { label: string; values: Pick<Design['global'], 'bodyColor' | 'accentColor' | 'finish' | 'material'> }[] = [
  { label: 'Ceramic white', values: { bodyColor: '#D9DCE6', accentColor: '#9100EA', finish: 'satin', material: 'ceramic' } },
  { label: 'Graphite', values: { bodyColor: '#333949', accentColor: '#8065F0', finish: 'matte', material: 'carbon' } },
  { label: 'Brushed alloy', values: { bodyColor: '#8A92A6', accentColor: '#F2A33A', finish: 'brushed', material: 'aluminium' } },
]

function DesignPanel() {
  const st = useStudio(); const d = st.design; const g = d.global
  const rootId = rootPart(d)?.defId
  const referenceStudy = isOptimusStudy(rootId)
  const isH1 = rootId === 'h1-torso' || referenceStudy
  const hands = isH1 ? d.parts.filter(part => part.socketId === 'wrist' && getPart(part.defId).category === 'hand') : []
  const handId = referenceStudy ? 'gen3-hand' : 'h1-hand'
  const renderTree = (parent: string | null): React.ReactElement[] => children(d, parent).map(part => {
    const nested = renderTree(part.uid)
    return <li key={part.uid}><button className={`tree-item ${st.selected === part.uid ? 'on' : ''}`} onClick={() => st.select(part.uid)}>
      {getPart(part.defId).name}{part.socketId ? <small> · {part.socketId}</small> : null}
    </button>{nested.length > 0 && <ul className="plain">{nested}</ul>}</li>
  })
  return (
    <div className="pad stack">
      {referenceStudy && <p className="notice small">Independent visual study of published Optimus renders. For modelling and comparison.</p>}
      {d.parts.length > 0 && <div className="studio-summary"><span>Mobility</span><strong>{mobilityOf(d)}</strong><span>Components</span><strong>{d.parts.length}</strong></div>}
      <section className="studio-config-section">
        <h3>Exterior finish</h3>
        <div className="studio-finish-grid" role="group" aria-label="Exterior finish presets">
          {FINISHES.map(({ label, values }) => (
            <button key={label} aria-pressed={Object.entries(values).every(([key, value]) => g[key as keyof typeof values] === value)}
              onClick={() => st.setGlobal(values)}>
              <span style={{ background: values.bodyColor }} aria-hidden="true" />{label}
            </button>
          ))}
        </div>
      </section>
      {hands.length > 0 && <section className="studio-config-section">
        <h3>End effectors</h3>
        <div className="studio-finish-grid end-effectors" role="group" aria-label="End effector options">
          {[[handId, 'Five-finger hands'], ['hand-gripper', 'Parallel grippers']].map(([id, label]) => (
            <button key={id} aria-pressed={hands.every(hand => hand.defId === id)}
              onClick={() => st.replaceGroup(hands.map(hand => hand.uid), id)}>{label}</button>
          ))}
        </div>
      </section>}
      {isH1 && <ProportionTools />}
      {rootId === 'h1-torso' && <Link className="btn btn-sm" to="/studio?template=optimus-gen3-study">Open Optimus Gen 3 study</Link>}
      <details className="studio-detail"><summary>Advanced appearance</summary>
      <div className="stack">
      <label className="field"><span>Robot family</span><select value={d.family} onChange={e => st.setFamily(e.target.value)}>{FAMILIES.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}</select></label>
      <ColorField label="Body colour" value={g.bodyColor} onChange={c => st.setGlobal({ bodyColor: c }, 'body')} />
      <ColorField label="Accent colour" value={g.accentColor} onChange={c => st.setGlobal({ accentColor: c }, 'accent')} />
      <div className="grid2">
        <label className="field"><span>Material</span><select value={g.material} onChange={e => st.setGlobal({ material: e.target.value as MaterialKind })}>{['plastic', 'aluminium', 'carbon', 'rubber', 'ceramic'].map(m => <option key={m}>{m}</option>)}</select></label>
        <label className="field"><span>Finish</span><select value={g.finish} onChange={e => st.setGlobal({ finish: e.target.value as Finish })}>{['matte', 'satin', 'gloss', 'brushed'].map(m => <option key={m}>{m}</option>)}</select></label>
      </div>
      {d.parts.some(part => getPart(part.defId).category === 'display') && <label className="field"><span>Face display appearance</span><select value={g.face} onChange={e => st.setGlobal({ face: e.target.value as FaceKind })}>{['eyes', 'visor', 'dots', 'smile', 'wave', 'off'].map(m => <option key={m}>{m}</option>)}</select></label>}
      </div></details>
      <details className="studio-detail"><summary>Software requirements</summary>
      <fieldset className="field"><legend>Capabilities requested for review</legend>
        {CAPABILITIES.map(c => <label key={c.id} className="check"><input type="checkbox" checked={g.capabilities.includes(c.id)} onChange={e => st.setGlobal({ capabilities: e.target.checked ? [...g.capabilities, c.id] : g.capabilities.filter(x => x !== c.id) })} /><span>{c.name}<small>{c.note}</small></span></label>)}
      </fieldset></details>
      <details className="studio-detail"><summary>Assembly tree</summary>
      <ul className="plain tree">{renderTree(null)}{!d.parts.length && <li className="muted small">Empty</li>}</ul>
      </details>
    </div>
  )
}

function ColorField({ label, value, onChange }: { label: string; value: string; onChange: (c: string) => void }) {
  return (<div className="field"><span>{label}</span><div className="swatches">{PALETTE.map(c => <button key={c} className={`swatch ${c.toLowerCase() === value.toLowerCase() ? 'on' : ''}`} style={{ background: c }} aria-label={`${label} ${c}`} onClick={() => onChange(c)} />)}<input type="color" aria-label={`${label} custom`} value={value} onChange={e => onChange(e.target.value)} /></div></div>)
}

function PartPanel({ part, onFocus }: { part: PlacedPart; onFocus: () => void }) {
  const st = useStudio(); const def = getPart(part.defId)
  const [lock, setLock] = useState(true)
  const [mirror, setMirror] = useState(false)
  const paired = oppositePart(st.design, part)
  const parent = findPart(st.design, part.parentUid)
  const socketType = parent && getPart(parent.defId).sockets.find(socket => socket.id === part.socketId)?.type
  const same = PARTS.filter(p => p.category === def.category && p.id !== def.id && (socketType ? p.attach.includes(socketType) : !p.attach.length))
  const patch = (values: PartPatch, key?: string) => st.patchPart(part.uid, values, key, Boolean(mirror && paired))
  const setS = (i: number, v: number) => {
    const scale = [...part.scale] as PlacedPart['scale']
    if (lock) scale.fill(v)
    else scale[i] = v
    patch({ scale }, 'scale')
  }
  const nKids = descendants(st.design, part.uid).length
  return (
    <div className="pad stack">
      <h3>{def.name}</h3><p className="small muted">{CATEGORY_LABEL[def.category]} · {def.description}</p>
      <button className="btn btn-sm" onClick={onFocus}>Focus part</button>
      {paired && <label className="check"><input type="checkbox" checked={mirror} onChange={event => setMirror(event.target.checked)} /><span>Edit both sides</span></label>}
      <ArticulationControls part={part} patch={patch} />
      <ExteriorImport key={part.defId} part={part} />
      <fieldset className="field"><legend>Visual scale (model range {def.scaleRange[0]}–{def.scaleRange[1]}×)</legend>
        <label className="check"><input type="checkbox" checked={lock} onChange={e => setLock(e.target.checked)} /><span>Keep proportions</span></label>
        {(['X', 'Y', 'Z'] as const).map((a, i) => <label key={a} className="slider"><span>{a}</span><input type="range" min={def.scaleRange[0]} max={def.scaleRange[1]} step={0.02} value={part.scale[i]} onChange={e => setS(i, +e.target.value)} /><output>{part.scale[i].toFixed(2)}×</output></label>)}
      </fieldset>
      <ColorField label="Part colour override" value={part.color ?? st.design.global.bodyColor} onChange={c => patch({ color: c }, 'color')} />
      <div className="grid2">
        <label className="field"><span>Material</span><select value={part.material ?? ''} onChange={e => patch({ material: (e.target.value || undefined) as MaterialKind | undefined })}><option value="">Design default</option>{['plastic', 'aluminium', 'carbon', 'rubber', 'ceramic'].map(m => <option key={m}>{m}</option>)}</select></label>
        <label className="field"><span>Finish</span><select value={part.finish ?? ''} onChange={e => patch({ finish: (e.target.value || undefined) as Finish | undefined })}><option value="">Design default</option>{['matte', 'satin', 'gloss', 'brushed'].map(m => <option key={m}>{m}</option>)}</select></label>
      </div>
      <button className="btn btn-sm" onClick={() => patch({ color: undefined, material: undefined, finish: undefined, scale: [1, 1, 1],
        pitch: 0, yaw: 0, roll: 0, controls: Object.fromEntries((def.controls ?? []).map(control => [control.id, 0])) })}>Reset part settings</button>
      {same.length > 0 && <label className="field"><span>Replace with</span><select value="" onChange={e => e.target.value && st.replace(part.uid, e.target.value)}><option value="">Choose…</option>{same.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>}
      <p className="small muted">Engineering data: {def.spec ? `verified (${def.spec.source})` : 'pending verification — no weight, power or size is claimed.'}</p>
      <button className="btn btn-danger" onClick={() => st.remove(part.uid)}>Remove{nKids ? ` (+${nKids} attached)` : ''}</button>
    </div>
  )
}

function CheckPanel({ issues, totals, onQuote }: { issues: ReturnType<typeof validateDesign>; totals: ReturnType<typeof computeTotals>; onQuote: () => void }) {
  const st = useStudio()
  return (
    <div className="pad stack">
      <h3>Assembly checks</h3>
      {issues.length === 0 ? <p className="notice ok">No issues detected.</p> : <ul className="plain">{issues.map((i, k) => <li key={k} className={`issue ${i.severity}`}><button className="link" onClick={() => i.partUid && st.select(i.partUid)}>{i.message}</button></li>)}</ul>}
      <h3>Totals</h3>
      <dl className="specs"><dt>Components</dt><dd>{totals.partCount}</dd><dt>Weight</dt><dd>{totals.weightG === null ? 'Pending verification' : `${totals.weightG} g`}</dd><dt>Power</dt><dd>{totals.powerW === null ? 'Pending verification' : `${totals.powerW} W`}</dd><dt>Dimensions</dt><dd>Pending verification</dd></dl>
      <p className="small muted">{totals.note}</p>
      <p className="notice small">{ENGINEERING_NOTICE}</p>
      {!isOptimusStudy(rootPart(st.design)?.defId) && <button className="btn btn-primary" onClick={onQuote} disabled={!totals.partCount}>Request engineering quotation</button>}
    </div>
  )
}

function ExportMenu({ api }: { api: React.RefObject<ViewportApi | null> }) {
  const st = useStudio()
  const [open, setOpen] = useState(false)
  const base = slug(st.design.name)
  return (
    <div className="menu"><button className="btn btn-sm" aria-expanded={open} onClick={() => setOpen(!open)}>Export ▾</button>
      {open && <div className="menu-pop" onClick={() => setOpen(false)}>
        <button onClick={() => download(`${base}.roqiot.json`, JSON.stringify(st.design, null, 2), 'application/json')}>Design (JSON)</button>
        <button onClick={() => download(`${base}-components.csv`, exportComponentList(st.design), 'text/csv')}>Component list (CSV)</button>
        <button onClick={async () => { try { download(`${base}.glb`, await api.current!.exportGLB(), 'model/gltf-binary') } catch { st.flash('GLB export failed.') } }}>3D model (GLB)</button>
        <button onClick={() => { const u = api.current?.screenshot(); if (u) { const a = document.createElement('a'); a.href = u; a.download = `${base}.png`; a.click() } }}>Preview image (PNG)</button>
      </div>}
    </div>)
}

function OpenDialog({ onClose, onVersions }: { onClose: () => void; onVersions: () => void }) {
  const st = useStudio(); const { user } = useAuth()
  const [local, setLocal] = useState<Design[]>([]); const [cloud, setCloud] = useState<Awaited<ReturnType<typeof listCloud>>>([]); const [err, setErr] = useState('')
  useEffect(() => { void listLocal().then(setLocal); if (user) listCloud().then(setCloud).catch(e => setErr(String(e.message ?? e))) }, [user?.id])
  return (
    <div className="modal-back" role="dialog" aria-modal="true" aria-label="Open design"><div className="modal">
      <div className="row between"><h2>Your designs</h2><button className="btn btn-ghost" onClick={onClose} aria-label="Close">✕</button></div>
      <h3>On this device</h3>
      <ul className="plain list">{local.map(d => <li key={d.id}><button className="link" onClick={async () => { const x = await loadLocal(d.id); if (x) st.loadDesign(x); onClose() }}>{d.name}</button><small>{new Date(d.meta.updatedAt).toLocaleString()} · {d.parts.length} parts</small></li>)}{!local.length && <li className="muted">No local designs yet.</li>}</ul>
      <h3>Cloud account</h3>
      {!backendConfigured ? <p className="muted">Cloud sync is unavailable: backend not configured.</p> : !user ? <p className="muted"><Link to="/auth?next=/studio">Sign in</Link> to access designs across devices.</p> :
        <ul className="plain list">{cloud.map(c => <li key={c.id}><button className="link" onClick={async () => { const r = await loadCloud(c.id); if (r) { st.loadDesign(r.design); onClose() } }}>{c.name}</button><small>{new Date(c.updated_at).toLocaleString()} · rev {c.rev}</small></li>)}{!cloud.length && !err && <li className="muted">No cloud designs yet.</li>}{err && <li className="err">{err}</li>}</ul>}
      {user && st.design.meta.cloudRev !== undefined && <button className="btn btn-sm" onClick={onVersions}>Version history of current design</button>}
    </div></div>)
}

function VersionsDialog({ onClose }: { onClose: () => void }) {
  const st = useStudio(); const [v, setV] = useState<{ id: string; version: number; created_at: string }[]>([])
  useEffect(() => { void listVersions(st.design.id).then(setV) }, [])
  return (<div className="modal-back" role="dialog" aria-modal="true" aria-label="Version history"><div className="modal">
    <div className="row between"><h2>Version history</h2><button className="btn btn-ghost" onClick={onClose} aria-label="Close">✕</button></div>
    <ul className="plain list">{v.map(x => <li key={x.id}><span>Version {x.version}</span><small>{new Date(x.created_at).toLocaleString()}</small><button className="btn btn-sm" onClick={async () => { const d = await loadVersion(x.id); if (d) { st.loadDesign({ ...d, meta: { ...d.meta, cloudRev: st.design.meta.cloudRev, updatedAt: new Date().toISOString(), rev: st.design.meta.rev + 1 } }); onClose() } }}>Restore as current</button></li>)}{!v.length && <li className="muted">No versions recorded yet.</li>}</ul>
  </div></div>)
}

function ConflictDialog() {
  const st = useStudio()
  return (<div className="modal-back" role="alertdialog" aria-modal="true" aria-label="Save conflict"><div className="modal">
    <h2>This design changed on another device</h2>
    <p>The cloud copy was updated after you last synced. Choose which version to keep. The other one is preserved in version history when you keep your own.</p>
    <div className="row"><button className="btn btn-primary" onClick={() => void st.resolveConflict('mine')}>Keep this device’s version</button><button className="btn" onClick={() => void st.resolveConflict('cloud')}>Use the cloud version</button></div>
  </div></div>)
}
