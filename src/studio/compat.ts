import { CAPABILITIES, getPart } from './registry'
import { children, mobilityOf, rootPart } from './design'
import type { Design, Issue, Category } from './types'

export const ENGINEERING_NOTICE = 'A visual assembly does not guarantee manufacturability. Every design must pass ROQIOT engineering, electrical, mechanical and safety review before any manufacturing.'

export function validateDesign(d: Design): Issue[] {
  const issues: Issue[] = []
  const cats = d.parts.map(p => getPart(p.defId).category)
  const has = (c: Category) => cats.includes(c)
  const count = (c: Category) => cats.filter(x => x === c).length
  const root = rootPart(d)
  if (!root) return [{ severity: 'info', code: 'empty', message: 'Start by choosing a body or chassis.' }]
  const fam = new Set(getPart(root.defId).families)
  for (const p of d.parts) {
    const def = getPart(p.defId)
    if (p.parentUid && !def.families.some(f => fam.has(f)) && !def.families.includes('modular'))
      issues.push({ severity: 'error', code: 'family', partUid: p.uid, message: `${def.name} is not supported on this robot family.` })
    for (const socket of def.sockets) {
      if (!['elbow', 'knee', 'ankle'].includes(socket.type)) continue
      if (!children(d, p.uid).some(child => child.socketId === socket.id)) {
        issues.push({ severity: 'error', code: 'incomplete-limb', partUid: p.uid, message: `${def.name} has an empty ${socket.type} mount.` })
      }
    }
  }
  if (mobilityOf(d) === 'Mixed (unsupported)') issues.push({ severity: 'error', code: 'mixed-mobility', message: 'Combining wheels, tracks and legs on one robot is not a supported configuration.' })
  if (count('track') === 1) issues.push({ severity: 'error', code: 'track-pair', message: 'Tracks must be fitted as a left/right pair.' })
  const wheels = count('wheel')
  if (wheels > 0 && wheels % 2 === 1) issues.push({ severity: 'warning', code: 'wheel-odd', message: 'An odd number of wheels was fitted; balance and stability need engineering review.' })
  const legs = d.parts.filter(p => getPart(p.defId).category === 'leg' && p.parentUid === root.uid).length
  if (legs > 0 && legs % 2 === 1) issues.push({ severity: 'error', code: 'leg-odd', message: 'Legs must be fitted in pairs (2 or 4).' })
  if (has('display') && !has('controller')) issues.push({ severity: 'error', code: 'display-controller', message: 'A face display needs a controller to drive it.' })
  if ((has('motor') || has('camera') || has('sensor') || has('display')) && !has('battery')) issues.push({ severity: 'error', code: 'no-battery', message: 'Powered components are fitted but there is no battery.' })
  if (!has('controller')) issues.push({ severity: 'warning', code: 'no-controller', message: 'No controller fitted: the robot will have no onboard control.' })
  if ((has('wheel') || has('track') || has('leg')) && !has('motor')) issues.push({ severity: 'error', code: 'no-motor', message: 'Mobility is fitted but there is no drive motor unit.' })
  if (has('arm') && !has('motor')) issues.push({ severity: 'warning', code: 'arm-motor', message: 'Arms are fitted without any motor unit (joint actuation not defined).' })
  if (count('head') > 1) issues.push({ severity: 'error', code: 'multi-head', message: 'Only one head is supported.' })

  for (const cap of d.global.capabilities) {
    const def = CAPABILITIES.find(c => c.id === cap)!
    const missing = def.needs.filter(n => !has(n))
    if (cap === 'navigation' && !(has('wheel') || has('track') || has('leg'))) missing.push('wheel' as Category)
    if (missing.length) issues.push({ severity: 'error', code: `cap-${cap}`, message: `${def.name} is selected but missing: ${[...new Set(missing)].join(', ')}.` })
  }
  return issues
}

export interface Totals { partCount: number; verifiedParts: number; weightG: number | null; powerW: number | null; note: string }
/** Totals are computed ONLY from parts with verified datasheet values. Never estimated or invented. */
export function computeTotals(d: Design): Totals {
  const defs = d.parts.map(p => getPart(p.defId))
  const verified = defs.filter(x => x.spec)
  const complete = defs.length > 0 && verified.length === defs.length
  const sum = (k: 'weightG' | 'powerW') => (complete && verified.every(v => v.spec![k] !== undefined) ? verified.reduce((a, v) => a + (v.spec![k] as number), 0) : null)
  return { partCount: defs.length, verifiedParts: verified.length, weightG: sum('weightG'), powerW: sum('powerW'),
    note: complete ? 'Totals derived from verified datasheets.' : `Engineering data verified for ${verified.length} of ${defs.length} parts. Weight, power and dimensions are unavailable until ROQIOT engineering verifies every part.` }
}

export const hasBlockingErrors = (issues: Issue[]) => issues.some(i => i.severity === 'error')
