import type { Category, PartDef, Primitive, Socket, Vec3, CapabilityId } from './types'
import { HUMANOID_PARTS } from './humanoid'
import { OPTIMUS_STUDY_PARTS } from './optimus-study'

const P = (shape: Primitive['shape'], size: number[], role: Primitive['role'] = 'body', pos?: Vec3, rot?: Vec3, internal = false): Primitive => ({ shape, size, role, pos, rot, internal })
const S = (id: string, type: Socket['type'], pos: Vec3, rot?: Vec3): Socket => ({ id, type, pos, rot })
const def = (d: Omit<PartDef, 'scaleRange' | 'families' | 'sockets'> & Partial<Pick<PartDef, 'scaleRange' | 'families' | 'sockets'>>): PartDef =>
  ({ scaleRange: [0.7, 1.4], families: ['modular'], sockets: [], ...d })

const PI2 = Math.PI / 2
export const PARTS: PartDef[] = [
  ...HUMANOID_PARTS,
  ...OPTIMUS_STUDY_PARTS,
  // ───────── Bodies / chassis (roots)
  def({ id: 'body-torso', name: 'Torso — humanoid', category: 'body', attach: [], description: 'Upright torso with shoulder, hip, neck and core bays.',
    prims: [P('box', [1.1, 1.5, 0.7], 'body', [0, 0.75, 0]), P('box', [0.7, 0.5, 0.05], 'accent', [0, 0.95, 0.36]), P('cylinder', [0.16, 0.16, 0.12], 'dark', [0, 1.55, 0])],
    sockets: [S('neck', 'neck', [0, 1.5, 0]), S('shoulder-l', 'shoulder', [-0.68, 1.25, 0]), S('shoulder-r', 'shoulder', [0.68, 1.25, 0]),
      S('hip-l', 'hip', [-0.3, 0, 0]), S('hip-r', 'hip', [0.3, 0, 0]), S('core-1', 'core', [0, 0.9, -0.15]), S('core-2', 'core', [0, 0.5, -0.15]), S('core-3', 'core', [0, 0.2, -0.15]),
      S('chest-sensor', 'sensor', [0, 1.1, 0.36]), S('back', 'decor', [0, 1.0, -0.36], [0, Math.PI, 0])], families: ['humanoid', 'modular'] }),
  def({ id: 'body-capsule', name: 'Body — desktop capsule', category: 'body', attach: [], description: 'Compact rounded body for desktop and educational robots.',
    prims: [P('capsule', [0.55, 0.9], 'body', [0, 0.75, 0]), P('cylinder', [0.42, 0.5, 0.08], 'dark', [0, 0.05, 0])],
    sockets: [S('neck', 'neck', [0, 1.45, 0]), S('shoulder-l', 'shoulder', [-0.58, 0.95, 0]), S('shoulder-r', 'shoulder', [0.58, 0.95, 0]),
      S('wheel-l', 'wheel', [-0.5, 0.2, 0], [0, 0, PI2]), S('wheel-r', 'wheel', [0.5, 0.2, 0], [0, 0, -PI2]), S('core-1', 'core', [0, 0.7, 0]), S('core-2', 'core', [0, 0.4, 0]),
      S('front-sensor', 'sensor', [0, 0.5, 0.55]), S('top', 'top', [0, 1.5, 0])], families: ['desktop', 'educational', 'modular'] }),
  def({ id: 'chassis-rover', name: 'Chassis — 4-wheel platform', category: 'body', attach: [], description: 'Flat rover platform with four wheel mounts and a mast mount.',
    prims: [P('box', [1.7, 0.3, 1.1], 'body', [0, 0.35, 0]), P('box', [1.3, 0.06, 0.8], 'accent', [0, 0.52, 0])],
    sockets: [S('wheel-fl', 'wheel', [-0.95, 0.3, 0.5], [0, 0, PI2]), S('wheel-fr', 'wheel', [0.95, 0.3, 0.5], [0, 0, -PI2]), S('wheel-rl', 'wheel', [-0.95, 0.3, -0.5], [0, 0, PI2]), S('wheel-rr', 'wheel', [0.95, 0.3, -0.5], [0, 0, -PI2]),
      S('neck', 'neck', [0, 0.52, 0.2]), S('shoulder-l', 'shoulder', [-0.6, 0.52, 0]), S('shoulder-r', 'shoulder', [0.6, 0.52, 0]),
      S('front-sensor', 'sensor', [0, 0.4, 0.56]), S('rear-sensor', 'sensor', [0, 0.4, -0.56], [0, Math.PI, 0]), S('top', 'top', [0.5, 0.52, -0.3]),
      S('core-1', 'core', [-0.4, 0.35, 0]), S('core-2', 'core', [0, 0.35, 0]), S('core-3', 'core', [0.4, 0.35, 0])], families: ['rover', 'educational', 'modular'] }),
  def({ id: 'chassis-tracked', name: 'Chassis — tracked base', category: 'body', attach: [], description: 'Wide base with left/right track mounts.',
    prims: [P('box', [1.3, 0.35, 1.2], 'body', [0, 0.45, 0]), P('box', [0.9, 0.05, 0.8], 'accent', [0, 0.65, 0])],
    sockets: [S('track-l', 'track', [-0.85, 0.35, 0]), S('track-r', 'track', [0.85, 0.35, 0]), S('neck', 'neck', [0, 0.65, 0.2]), S('shoulder-l', 'shoulder', [-0.45, 0.65, 0]), S('shoulder-r', 'shoulder', [0.45, 0.65, 0]),
      S('front-sensor', 'sensor', [0, 0.5, 0.62]), S('top', 'top', [0.4, 0.65, -0.3]), S('core-1', 'core', [-0.3, 0.45, 0]), S('core-2', 'core', [0.3, 0.45, 0])], families: ['tracked', 'modular'] }),
  def({ id: 'body-quad', name: 'Body — quadruped frame', category: 'body', attach: [], description: 'Low horizontal frame with four hip mounts (robotic-dog layout).',
    prims: [P('box', [0.8, 0.45, 1.5], 'body', [0, 1.0, 0]), P('box', [0.5, 0.05, 1.0], 'accent', [0, 1.24, 0])],
    sockets: [S('hip-fl', 'hip', [-0.35, 0.8, 0.6]), S('hip-fr', 'hip', [0.35, 0.8, 0.6]), S('hip-rl', 'hip', [-0.35, 0.8, -0.6]), S('hip-rr', 'hip', [0.35, 0.8, -0.6]),
      S('neck', 'neck', [0, 1.1, 0.8]), S('top', 'top', [0, 1.25, -0.4]), S('front-sensor', 'sensor', [0, 1.0, 0.76]), S('core-1', 'core', [0, 1.0, 0.2]), S('core-2', 'core', [0, 1.0, -0.2])], families: ['quadruped', 'modular'] }),
  // ───────── Heads
  def({ id: 'head-round', name: 'Head — round', category: 'head', attach: ['neck'], description: 'Spherical head with face display and two sensor mounts.',
    prims: [P('sphere', [0.5], 'body', [0, 0.5, 0]), P('cylinder', [0.14, 0.14, 0.12], 'dark', [0, 0.03, 0])],
    sockets: [S('face', 'face', [0, 0.52, 0.5]), S('ear-l', 'sensor', [-0.5, 0.5, 0], [0, -PI2, 0]), S('ear-r', 'sensor', [0.5, 0.5, 0], [0, PI2, 0]), S('top', 'top', [0, 1.0, 0]), S('core', 'core', [0, 0.4, -0.1])], families: ['desktop', 'educational', 'humanoid'] }),
  def({ id: 'head-box', name: 'Head — block', category: 'head', attach: ['neck'], description: 'Rounded-box head, flat face panel.',
    prims: [P('box', [0.9, 0.7, 0.7], 'body', [0, 0.4, 0]), P('cylinder', [0.14, 0.14, 0.12], 'dark', [0, 0.03, 0])],
    sockets: [S('face', 'face', [0, 0.42, 0.36]), S('ear-l', 'sensor', [-0.46, 0.4, 0], [0, -PI2, 0]), S('ear-r', 'sensor', [0.46, 0.4, 0], [0, PI2, 0]), S('top', 'top', [0, 0.76, 0]), S('core', 'core', [0, 0.4, -0.15])], families: ['humanoid', 'rover', 'tracked', 'educational'] }),
  def({ id: 'head-dog', name: 'Head — quadruped', category: 'head', attach: ['neck'], description: 'Elongated head for quadruped frames.',
    prims: [P('box', [0.5, 0.4, 0.7], 'body', [0, 0.2, 0.25]), P('box', [0.3, 0.2, 0.25], 'dark', [0, 0.12, 0.7])],
    sockets: [S('face', 'face', [0, 0.28, 0.61]), S('ear-l', 'sensor', [-0.26, 0.25, 0.2], [0, -PI2, 0]), S('ear-r', 'sensor', [0.26, 0.25, 0.2], [0, PI2, 0]), S('top', 'top', [0, 0.4, 0.1])], families: ['quadruped'] }),
  // ───────── Arms / hands
  def({ id: 'arm-basic', name: 'Arm — 2-segment', category: 'arm', attach: ['shoulder'], description: 'Upper and lower arm segments with an elbow joint.',
    prims: [P('sphere', [0.14], 'dark'), P('capsule', [0.1, 0.45], 'body', [0, -0.35, 0]), P('sphere', [0.11], 'dark', [0, -0.7, 0]), P('capsule', [0.09, 0.4], 'body', [0, -1.0, 0])],
    sockets: [S('wrist', 'wrist', [0, -1.25, 0])], families: ['humanoid', 'rover', 'tracked', 'desktop', 'modular'] }),
  def({ id: 'arm-short', name: 'Arm — short', category: 'arm', attach: ['shoulder'], description: 'Short single-segment arm for educational builds.',
    prims: [P('sphere', [0.12], 'dark'), P('capsule', [0.09, 0.35], 'body', [0, -0.3, 0])],
    sockets: [S('wrist', 'wrist', [0, -0.6, 0])], families: ['desktop', 'educational', 'humanoid'] }),
  def({ id: 'hand-gripper', name: 'Hand — 2-finger gripper', category: 'hand', attach: ['wrist'], description: 'Parallel two-finger gripper.',
    prims: [P('box', [0.22, 0.1, 0.14], 'dark', [0, -0.05, 0]), P('box', [0.05, 0.25, 0.1], 'accent', [-0.08, -0.2, 0]), P('box', [0.05, 0.25, 0.1], 'accent', [0.08, -0.2, 0])] }),
  def({ id: 'hand-mitt', name: 'Hand — rounded mitt', category: 'hand', attach: ['wrist'], description: 'Simple rounded end-effector.',
    prims: [P('sphere', [0.14], 'body', [0, -0.12, 0])] }),
  // ───────── Legs
  def({ id: 'leg-biped', name: 'Leg — biped', category: 'leg', attach: ['hip'], description: 'Thigh, shin and foot.',
    prims: [P('sphere', [0.14], 'dark'), P('capsule', [0.12, 0.5], 'body', [0, -0.4, 0]), P('sphere', [0.12], 'dark', [0, -0.8, 0]), P('capsule', [0.1, 0.45], 'body', [0, -1.1, 0]), P('box', [0.28, 0.1, 0.5], 'accent', [0, -1.42, 0.08])],
    families: ['humanoid'] }),
  def({ id: 'leg-quad', name: 'Leg — quadruped', category: 'leg', attach: ['hip'], description: 'Angled two-segment leg for quadrupeds.',
    prims: [P('sphere', [0.12], 'dark'), P('capsule', [0.09, 0.4], 'body', [0, -0.3, 0.05], [0.25, 0, 0]), P('sphere', [0.09], 'dark', [0, -0.62, 0.15]), P('capsule', [0.07, 0.4], 'body', [0, -0.92, 0.08], [-0.2, 0, 0]), P('sphere', [0.09], 'dark', [0, -1.2, 0.03])],
    families: ['quadruped'] }),
  // ───────── Mobility
  def({ id: 'wheel-std', name: 'Wheel — standard', category: 'wheel', attach: ['wheel'], description: 'Rubber-tyred wheel.',
    prims: [P('cylinder', [0.32, 0.32, 0.18], 'dark', [0, 0.09, 0]), P('cylinder', [0.18, 0.18, 0.2], 'accent', [0, 0.09, 0])], scaleRange: [0.6, 1.5] }),
  def({ id: 'wheel-large', name: 'Wheel — large all-terrain', category: 'wheel', attach: ['wheel'], description: 'Larger wheel with hub.',
    prims: [P('cylinder', [0.46, 0.46, 0.24], 'dark', [0, 0.12, 0]), P('cylinder', [0.24, 0.24, 0.26], 'accent', [0, 0.12, 0])], scaleRange: [0.6, 1.3] }),
  def({ id: 'track-unit', name: 'Track unit', category: 'track', attach: ['track'], description: 'Continuous track module.',
    prims: [P('box', [0.3, 0.45, 1.5], 'dark', [0, 0, 0]), P('cylinder', [0.22, 0.22, 0.32], 'accent', [0, 0, 0.75], [0, 0, PI2]), P('cylinder', [0.22, 0.22, 0.32], 'accent', [0, 0, -0.75], [0, 0, PI2])] }),
  // ───────── Sensors & I/O
  def({ id: 'cam-rgb', name: 'Camera — RGB', category: 'camera', attach: ['sensor', 'face', 'top'], description: 'Forward-facing camera module (visual placeholder).',
    prims: [P('box', [0.22, 0.14, 0.08], 'dark', [0, 0, 0.04]), P('cylinder', [0.05, 0.05, 0.05], 'glass', [0, 0, 0.1], [PI2, 0, 0])], scaleRange: [0.6, 1.6] }),
  def({ id: 'cam-depth', name: 'Camera — depth', category: 'camera', attach: ['sensor', 'face'], description: 'Wide depth camera bar (visual placeholder).',
    prims: [P('box', [0.5, 0.12, 0.08], 'dark', [0, 0, 0.04]), P('cylinder', [0.04, 0.04, 0.05], 'glass', [-0.16, 0, 0.1], [PI2, 0, 0]), P('cylinder', [0.04, 0.04, 0.05], 'glass', [0.16, 0, 0.1], [PI2, 0, 0])], scaleRange: [0.6, 1.6] }),
  def({ id: 'lidar', name: 'LiDAR scanner', category: 'sensor', attach: ['top', 'sensor'], description: 'Rotating-style range scanner (visual placeholder).',
    prims: [P('cylinder', [0.2, 0.2, 0.1], 'dark', [0, 0.05, 0]), P('cylinder', [0.17, 0.17, 0.12], 'accent', [0, 0.16, 0])], scaleRange: [0.6, 1.6] }),
  def({ id: 'ultrasonic', name: 'Ultrasonic sensor', category: 'sensor', attach: ['sensor'], description: 'Twin-transducer proximity sensor.',
    prims: [P('box', [0.34, 0.14, 0.06], 'dark', [0, 0, 0.03]), P('cylinder', [0.05, 0.05, 0.05], 'accent', [-0.09, 0, 0.07], [PI2, 0, 0]), P('cylinder', [0.05, 0.05, 0.05], 'accent', [0.09, 0, 0.07], [PI2, 0, 0])] }),
  def({ id: 'display-face', name: 'Face display', category: 'display', attach: ['face'], description: 'Expressive face display; appearance is set in Properties.',
    prims: [P('plane', [0.6, 0.34], 'emissive', [0, 0, 0.02])], scaleRange: [0.7, 1.4] }),
  def({ id: 'speaker', name: 'Speaker', category: 'speaker', attach: ['sensor'], description: 'Speaker grille.',
    prims: [P('cylinder', [0.12, 0.12, 0.05], 'dark', [0, 0, 0.025], [PI2, 0, 0]), P('cylinder', [0.07, 0.07, 0.06], 'accent', [0, 0, 0.03], [PI2, 0, 0])] }),
  def({ id: 'microphone', name: 'Microphone array', category: 'microphone', attach: ['sensor', 'top'], description: 'Microphone ring.',
    prims: [P('torus', [0.1, 0.025], 'dark', [0, 0, 0.03]), P('sphere', [0.03], 'accent', [0, 0, 0.04])] }),
  def({ id: 'antenna', name: 'Antenna', category: 'antenna', attach: ['top'], description: 'Whip antenna.',
    prims: [P('cylinder', [0.03, 0.03, 0.5], 'dark', [0, 0.25, 0]), P('sphere', [0.06], 'accent', [0, 0.52, 0])], scaleRange: [0.6, 1.8] }),
  // ───────── Internals
  def({ id: 'battery-pack', name: 'Battery pack', category: 'battery', attach: ['core'], description: 'Internal battery pack (capacity not specified until verified).',
    prims: [P('box', [0.5, 0.25, 0.3], 'accent', undefined, undefined, true)], scaleRange: [0.8, 1.3] }),
  def({ id: 'controller-main', name: 'Main controller', category: 'controller', attach: ['core'], description: 'Onboard compute / control board.',
    prims: [P('box', [0.4, 0.06, 0.3], 'accent', undefined, undefined, true), P('box', [0.16, 0.05, 0.16], 'dark', [0, 0.06, 0], undefined, true)], scaleRange: [0.8, 1.3] }),
  def({ id: 'motor-drive', name: 'Drive motor unit', category: 'motor', attach: ['core'], description: 'Drive / joint actuator unit.',
    prims: [P('cylinder', [0.12, 0.12, 0.3], 'accent', undefined, [0, 0, PI2], true)], scaleRange: [0.8, 1.3] }),
  // ───────── Decorative
  def({ id: 'decor-fin', name: 'Decor — fin', category: 'decor', attach: ['top', 'decor'], description: 'Decorative fin.',
    prims: [P('cone', [0.14, 0.4, 4], 'accent', [0, 0.2, 0])] }),
  def({ id: 'decor-ring', name: 'Decor — orbit ring', category: 'decor', attach: ['top', 'decor', 'neck'], description: 'Saturn-inspired orbit ring.',
    prims: [P('torus', [0.34, 0.025], 'accent', [0, 0.05, 0], [PI2 * 0.9, 0, 0.3])] }),
]
export const PART_MAP = new Map(PARTS.map(p => [p.id, p]))
export const getPart = (id: string): PartDef => { const p = PART_MAP.get(id); if (!p) throw new Error(`Unknown part definition: ${id}`); return p }

export const CATEGORY_LABEL: Record<Category, string> = { body: 'Bodies & chassis', head: 'Heads', arm: 'Arms', hand: 'Hands', leg: 'Legs', wheel: 'Wheels', track: 'Tracks', camera: 'Cameras', sensor: 'Sensors', display: 'Displays', speaker: 'Speakers', microphone: 'Microphones', antenna: 'Antennas', battery: 'Batteries', controller: 'Controllers', motor: 'Motors', decor: 'Decorative' }

export interface CapabilityDef { id: CapabilityId; name: string; needs: Category[]; note: string }
export const CAPABILITIES: CapabilityDef[] = [
  { id: 'voice', name: 'Voice interaction', needs: ['microphone', 'speaker', 'controller'], note: 'Requires microphone, speaker and a controller.' },
  { id: 'vision', name: 'Computer vision', needs: ['camera', 'controller'], note: 'Requires a camera and a controller.' },
  { id: 'navigation', name: 'Autonomous navigation', needs: ['sensor', 'controller', 'motor'], note: 'Requires a range sensor, motor and controller, plus wheels, tracks or legs.' },
  { id: 'manipulation', name: 'Object manipulation', needs: ['arm', 'hand', 'controller'], note: 'Requires an arm, hand and controller.' },
  { id: 'connectivity', name: 'Wireless connectivity', needs: ['controller'], note: 'Requires a controller.' },
  { id: 'teleop', name: 'Remote operation', needs: ['controller', 'camera'], note: 'Requires a controller and a camera.' },
]

export const FAMILIES = [
  { id: 'modular', name: 'Modular (any)' }, { id: 'desktop', name: 'Desktop' }, { id: 'educational', name: 'Educational' },
  { id: 'rover', name: 'Rover' }, { id: 'tracked', name: 'Tracked' }, { id: 'quadruped', name: 'Robotic dog' }, { id: 'humanoid', name: 'Humanoid' },
]
export const PALETTE = ['#FCFCFF', '#F4EEFF', '#9100EA', '#6935E5', '#4656F4', '#0C1228', '#8A92A6', '#D9DCE6', '#1FB6A6', '#F2A33A']
