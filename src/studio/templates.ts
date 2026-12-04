import { addPart, newDesign } from './design'
import { H1_NOMINAL_HEIGHT_MM } from './articulation'
import type { Design } from './types'

type Step = [key: string, defId: string, parentKey: string | null, socketId: string | null]
type Template = { name: string; family: string; steps: Step[]; appearance?: Partial<Design['global']> }

function humanoidTemplate(name: string, hand: string, appearance: Template['appearance'], prefix = 'h1'): Template {
  const steps: Step[] = [
    ['b', 'h1-torso', null, null], ['h', 'h1-head', 'b', 'neck'],
    ['bat', 'battery-pack', 'b', 'core-1'], ['ctl', 'controller-main', 'b', 'core-2'], ['mot', 'motor-drive', 'b', 'core-3'],
  ]
  for (const side of ['l', 'r']) {
    steps.push(
      [`arm-${side}`, 'h1-arm', 'b', `shoulder-${side}`],
      [`forearm-${side}`, 'h1-forearm', `arm-${side}`, 'elbow'],
      [`hand-${side}`, hand, `forearm-${side}`, 'wrist'],
      [`thigh-${side}`, 'h1-thigh', 'b', `hip-${side}`],
      [`shin-${side}`, 'h1-shin', `thigh-${side}`, 'knee'],
      [`foot-${side}`, 'h1-foot', `shin-${side}`, 'ankle'],
    )
  }
  return { name, family: 'humanoid', appearance: { nominalHeightMm: H1_NOMINAL_HEIGHT_MM, ...appearance },
    steps: steps.map(([key, part, parent, socket]) => [key, part.replace(/^h1-/, `${prefix}-`), parent, socket]),
  }
}

const TEMPLATES: Record<string, Template> = {
  humanoid: humanoidTemplate('ROQIOT humanoid platform · H1', 'h1-hand',
    { bodyColor: '#D9DCE6', accentColor: '#9100EA', material: 'ceramic', face: 'off' }),
  'optimus-gen3-study': humanoidTemplate('Optimus Gen 3 · H1 reference study', 'h1-hand',
    { bodyColor: '#BFA781', accentColor: '#DDD5C5', material: 'aluminium', finish: 'satin', face: 'off' }, 'gen3'),
  'humanoid-industrial': humanoidTemplate('ROQIOT humanoid · Industrial gripper', 'hand-gripper',
    { bodyColor: '#8A92A6', accentColor: '#F2A33A', material: 'aluminium', face: 'off' }),
  desktop: { name: 'Desktop companion (template)', family: 'desktop', steps: [
    ['b', 'body-capsule', null, null], ['h', 'head-round', 'b', 'neck'], ['f', 'display-face', 'h', 'face'], ['mic', 'microphone', 'h', 'ear-l'], ['spk', 'speaker', 'h', 'ear-r'],
    ['al', 'arm-short', 'b', 'shoulder-l'], ['ar', 'arm-short', 'b', 'shoulder-r'], ['wl', 'wheel-std', 'b', 'wheel-l'], ['wr', 'wheel-std', 'b', 'wheel-r'],
    ['bat', 'battery-pack', 'b', 'core-1'], ['ctl', 'controller-main', 'b', 'core-2'], ['ant', 'antenna', 'h', 'top']] },
  rover: { name: 'Educational rover (template)', family: 'rover', steps: [
    ['b', 'chassis-rover', null, null], ['w1', 'wheel-large', 'b', 'wheel-fl'], ['w2', 'wheel-large', 'b', 'wheel-fr'], ['w3', 'wheel-large', 'b', 'wheel-rl'], ['w4', 'wheel-large', 'b', 'wheel-rr'],
    ['cam', 'cam-rgb', 'b', 'front-sensor'], ['us', 'ultrasonic', 'b', 'rear-sensor'], ['li', 'lidar', 'b', 'top'],
    ['bat', 'battery-pack', 'b', 'core-1'], ['ctl', 'controller-main', 'b', 'core-2'], ['mot', 'motor-drive', 'b', 'core-3']] },
  quadruped: { name: 'Robotic dog (template)', family: 'quadruped', steps: [
    ['b', 'body-quad', null, null], ['l1', 'leg-quad', 'b', 'hip-fl'], ['l2', 'leg-quad', 'b', 'hip-fr'], ['l3', 'leg-quad', 'b', 'hip-rl'], ['l4', 'leg-quad', 'b', 'hip-rr'],
    ['h', 'head-dog', 'b', 'neck'], ['f', 'display-face', 'h', 'face'], ['bat', 'battery-pack', 'b', 'core-1'], ['ctl', 'controller-main', 'b', 'core-2'], ['li', 'lidar', 'b', 'top']] },
  'humanoid-classic': { name: 'Humanoid platform · Classic', family: 'humanoid', appearance: { face: 'visor' }, steps: [
    ['b', 'body-torso', null, null], ['h', 'head-box', 'b', 'neck'], ['f', 'display-face', 'h', 'face'], ['cam', 'cam-rgb', 'h', 'ear-l'],
    ['al', 'arm-basic', 'b', 'shoulder-l'], ['ar', 'arm-basic', 'b', 'shoulder-r'], ['hl', 'hand-gripper', 'al', 'wrist'], ['hr', 'hand-gripper', 'ar', 'wrist'],
    ['ll', 'leg-biped', 'b', 'hip-l'], ['lr', 'leg-biped', 'b', 'hip-r'], ['bat', 'battery-pack', 'b', 'core-1'], ['ctl', 'controller-main', 'b', 'core-2'], ['mot', 'motor-drive', 'b', 'core-3']] },
}
export const TEMPLATE_IDS = Object.keys(TEMPLATES)
export const TEMPLATE_OPTIONS = Object.entries(TEMPLATES).map(([id, { name }]) => ({ id, name }))

export function buildTemplate(id: string): Design | null {
  if (!Object.hasOwn(TEMPLATES, id)) return null
  const t = TEMPLATES[id]
  let d = newDesign(t.name, t.family); const uids = new Map<string, string>()
  for (const [key, def, pk, sock] of t.steps) {
    const r = addPart(d, def, pk && sock ? { partUid: uids.get(pk)!, socketId: sock } : undefined)
    if (!r.ok) throw new Error(`Template ${id} step ${key}: ${r.error}`)
    d = r.design; uids.set(key, r.uid)
  }
  return { ...d, global: { ...d.global, ...t.appearance } }
}
