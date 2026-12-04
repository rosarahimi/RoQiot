export type Vec3 = [number, number, number]
export type SocketType = 'neck' | 'shoulder' | 'elbow' | 'hip' | 'knee' | 'ankle' | 'wrist' | 'wheel' | 'track' | 'sensor' | 'top' | 'face' | 'core' | 'decor'
export type Category = 'body' | 'head' | 'arm' | 'hand' | 'leg' | 'wheel' | 'track' | 'camera' | 'sensor' | 'display' | 'speaker' | 'microphone' | 'antenna' | 'battery' | 'controller' | 'motor' | 'decor'
export type Role = 'body' | 'accent' | 'dark' | 'glass' | 'visor' | 'emissive'
export type Shape = 'box' | 'rounded' | 'shell' | 'cylinder' | 'sphere' | 'capsule' | 'cone' | 'torus' | 'plane'

export interface Primitive { shape: Shape; size: number[]; pos?: Vec3; rot?: Vec3; role: Role; internal?: boolean }
export interface Socket { id: string; type: SocketType; pos: Vec3; rot?: Vec3 }
export type JointAxis = 'pitch' | 'yaw' | 'roll'
export interface PartControl { id: string; label: string; max: number }
export interface PartLink {
  name: string
  pos: Vec3
  rest?: Vec3
  drive: { control: string; axis: 0 | 1 | 2; factor: number }
  prims: Primitive[]
  links?: PartLink[]
}

/** Engineering data. Every field is optional and MUST only be filled with verified datasheet values. */
export interface VerifiedSpec { weightG?: number; powerW?: number; sizeMm?: Vec3; source: string }

export interface PartDef {
  id: string
  name: string
  category: Category
  description: string
  /** socket types this part can attach to; empty => root part (body / chassis) */
  attach: SocketType[]
  prims: Primitive[]
  sockets: Socket[]
  scaleRange: [number, number]
  families: string[]
  /** Use the mirrored mesh on the opposite side of an assembly. */
  handed?: boolean
  controls?: PartControl[]
  links?: PartLink[]
  spec?: VerifiedSpec
  /** optional optimised GLB (lazy loaded). Procedural primitives are used when absent. */
  glb?: string
}

export interface PlacedPart {
  uid: string
  defId: string
  parentUid: string | null
  socketId: string | null
  scale: Vec3
  pitch?: number
  yaw?: number
  roll?: number
  controls?: Record<string, number>
  /** Unit-box triangle positions, packed as unsigned 16-bit little endian values. */
  exteriorMesh?: string
  color?: string
  material?: MaterialKind
  finish?: Finish
}

export type MaterialKind = 'plastic' | 'aluminium' | 'carbon' | 'rubber' | 'ceramic'
export type Finish = 'matte' | 'satin' | 'gloss' | 'brushed'
export type FaceKind = 'eyes' | 'visor' | 'dots' | 'smile' | 'wave' | 'off'
export type CapabilityId = 'voice' | 'vision' | 'navigation' | 'manipulation' | 'connectivity' | 'teleop'

export interface DesignGlobal {
  bodyColor: string; accentColor: string; material: MaterialKind; finish: Finish; face: FaceKind; capabilities: CapabilityId[]
  nominalHeightMm?: number
}

export interface Design {
  schema: 1
  id: string
  name: string
  family: string
  parts: PlacedPart[]
  global: DesignGlobal
  meta: { createdAt: string; updatedAt: string; rev: number; ownerId: string | null; cloudRev?: number }
}

export type Severity = 'error' | 'warning' | 'info'
export interface Issue { severity: Severity; code: string; message: string; partUid?: string }
