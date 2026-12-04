import { addPart, newDesign } from './design'
import type { Design } from './types'

type Step = [key: string, defId: string, parentKey: string | null, socketId: string | null]
const TEMPLATES: Record<string, { name: string; family: string; steps: Step[]; face?: Design['global']['face']; accent?: string }> = {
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
  humanoid: { name: 'Humanoid platform (template)', family: 'humanoid', face: 'visor', steps: [
    ['b', 'body-torso', null, null], ['h', 'head-box', 'b', 'neck'], ['f', 'display-face', 'h', 'face'], ['cam', 'cam-rgb', 'h', 'ear-l'],
    ['al', 'arm-basic', 'b', 'shoulder-l'], ['ar', 'arm-basic', 'b', 'shoulder-r'], ['hl', 'hand-gripper', 'al', 'wrist'], ['hr', 'hand-gripper', 'ar', 'wrist'],
    ['ll', 'leg-biped', 'b', 'hip-l'], ['lr', 'leg-biped', 'b', 'hip-r'], ['bat', 'battery-pack', 'b', 'core-1'], ['ctl', 'controller-main', 'b', 'core-2'], ['mot', 'motor-drive', 'b', 'core-3']] },
}
export const TEMPLATE_IDS = Object.keys(TEMPLATES)

export function buildTemplate(id: string): Design | null {
  const t = TEMPLATES[id]; if (!t) return null
  let d = newDesign(t.name, t.family); const uids = new Map<string, string>()
  for (const [key, def, pk, sock] of t.steps) {
    const r = addPart(d, def, pk && sock ? { partUid: uids.get(pk)!, socketId: sock } : undefined)
    if (!r.ok) throw new Error(`Template ${id} step ${key}: ${r.error}`)
    d = r.design; uids.set(key, r.uid)
  }
  if (t.face) d = { ...d, global: { ...d.global, face: t.face } }
  return d
}
