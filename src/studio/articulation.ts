import type { JointAxis, PartControl, PartLink, PlacedPart, Primitive, Vec3 } from './types'

const rad = (degrees: number) => degrees * Math.PI / 180
export const H1_NOMINAL_HEIGHT_MM = 1750
export const jointRotation = (part: PlacedPart): Vec3 => [rad(part.pitch ?? 0), rad(part.yaw ?? 0), rad(part.roll ?? 0)]

export function linkRotation(link: PartLink, part: PlacedPart): Vec3 {
  const angles: Vec3 = link.rest ? [...link.rest] : [0, 0, 0]
  angles[link.drive.axis] += rad((part.controls?.[link.drive.control] ?? 0) * link.drive.factor)
  return angles
}

export const MIRRORED_JOINT_AXES: JointAxis[] = ['yaw', 'roll']

const segment = (width: number, length: number, depth: number): Primitive[] => [
  { shape: 'rounded', role: 'dark', size: [width, length + 0.012, depth, depth * 0.28], pos: [0, -length / 2, 0] },
  { shape: 'rounded', role: 'body', size: [width * 0.77, length * 0.58, 0.009, 0.004], pos: [0, -length * 0.49, -depth / 2] },
  { shape: 'cylinder', role: 'visor', size: [depth * 0.32, depth * 0.32, width * 1.04], rot: [0, 0, Math.PI / 2] },
]

const fingers = [
  { id: 'index', label: 'Index finger', x: -0.077, length: 0.161 },
  { id: 'middle', label: 'Middle finger', x: -0.026, length: 0.179 },
  { id: 'ring', label: 'Ring finger', x: 0.025, length: 0.168 },
  { id: 'pinky', label: 'Little finger', x: 0.073, length: 0.139 },
]

export const HAND_CONTROLS: PartControl[] = [
  { id: 'thumb', label: 'Thumb opposition', max: 65 },
  ...fingers.map(({ id, label }) => ({ id, label, max: 80 })),
]

function fingerLinks(index: number, control: string, label: string, length: number, x: number): PartLink {
  const proportions = [0.46, 0.31, 0.23]
  const segmentLength = length * proportions[index]
  const width = 0.043 - index * 0.003
  return {
    name: `${label} / ${['proximal', 'middle', 'distal'][index]}`,
    pos: index === 0 ? [x, -0.203, 0] : [0, -length * proportions[index - 1], 0],
    drive: { control, axis: 0, factor: [-0.77, -0.95, -0.65][index] },
    prims: segment(width, segmentLength, 0.041 - index * 0.004),
    links: index < 2 ? [fingerLinks(index + 1, control, label, length, x)] : undefined,
  }
}

export const HAND_LINKS: PartLink[] = [
  ...fingers.map(({ id, label, length, x }) => fingerLinks(0, id, label, length, x)),
  {
    name: 'Thumb / opposition',
    pos: [-0.081, -0.128, 0.016],
    rest: [-0.20, 0, -0.53],
    drive: { control: 'thumb', axis: 2, factor: 0.89 },
    prims: segment(0.056, 0.087, 0.049),
    links: [{
      name: 'Thumb / distal',
      pos: [0, -0.087, 0],
      drive: { control: 'thumb', axis: 0, factor: -0.66 },
      prims: segment(0.047, 0.068, 0.041),
    }],
  },
]

export const GRIPS = [
  { name: 'Open', controls: { thumb: 0, index: 0, middle: 0, ring: 0, pinky: 0 } },
  { name: 'Power grip', controls: { thumb: 48, index: 67, middle: 72, ring: 72, pinky: 75 } },
  { name: 'Pinch study', controls: { thumb: 56, index: 36, middle: 9, ring: 8, pinky: 7 } },
]
