import type { PartDef, Primitive, Role, Socket, Vec3 } from './types'

type Section = [height: number, halfWidth: number, halfDepth: number, depthOffset?: number]
const shell = (role: Role, ...sections: Section[]): Primitive => ({
  shape: 'shell', role, size: sections.flatMap(([y, x, z, offset = 0]) => [y, x, z, offset]),
})
const rounded = (size: Vec3, radius: number, role: Role, pos: Vec3, rot?: Vec3): Primitive =>
  ({ shape: 'rounded', size: [...size, radius], role, pos, rot })
const ball = (radius: number, pos: Vec3): Primitive => ({ shape: 'sphere', size: [radius], role: 'dark', pos })
const hub = (radius: number, width: number, role: Role, pos: Vec3): Primitive =>
  ({ shape: 'cylinder', size: [radius, radius, width], role, pos, rot: [0, 0, Math.PI / 2] })
const socket = (id: string, type: Socket['type'], pos: Vec3, rot?: Vec3): Socket => ({ id, type, pos, rot })
const humanoid = (part: Omit<PartDef, 'scaleRange' | 'families' | 'sockets'> & { sockets?: Socket[] }): PartDef =>
  ({ families: ['humanoid'], scaleRange: [0.75, 1.3], sockets: [], ...part })

export const HUMANOID_PARTS = [
  humanoid({
    id: 'h1-torso', name: 'H1 torso & pelvis', category: 'body', attach: [],
    description: 'Contoured shoulder shell, ribbed waist and modular hip mounts.',
    prims: [
      shell('dark', [-0.23, 0.27, 0.19], [-0.14, 0.42, 0.25], [0.015, 0.43, 0.255]),
      shell('body', [-0.04, 0.42, 0.264, 0.002], [0.05, 0.454, 0.275, 0.012], [0.18, 0.449, 0.278, 0.015], [0.265, 0.403, 0.264, 0.012], [0.32, 0.35, 0.234]),
      shell('dark', [0.315, 0.342, 0.229], [0.44, 0.315, 0.218], [0.60, 0.308, 0.212], [0.71, 0.32, 0.235]),
      ...[0.38, 0.45, 0.52, 0.59].map(y => shell('visor',
        [y - 0.017, 0.322, 0.225], [y, 0.337, 0.24], [y + 0.017, 0.322, 0.225])),
      shell('body', [0.62, 0.28, 0.19], [0.73, 0.37, 0.27], [1.03, 0.48, 0.34, 0.02], [1.27, 0.53, 0.31], [1.40, 0.45, 0.25], [1.49, 0.27, 0.18], [1.52, 0.18, 0.12]),
      rounded([0.35, 0.053, 0.031], 0.014, 'visor', [0, 1.23, 0.314]),
      rounded([0.17, 0.012, 0.013], 0.005, 'accent', [0, 1.23, 0.332]),
      rounded([0.34, 0.61, 0.095], 0.045, 'dark', [0, 1.03, -0.263]),
      rounded([0.065, 0.32, 0.024], 0.01, 'accent', [0, 1.06, -0.317]),
      ball(0.13, [0, 1.55, 0]),
    ],
    sockets: [
      socket('neck', 'neck', [0, 1.54, 0]), socket('shoulder-l', 'shoulder', [-0.57, 1.3, 0], [0, 0, -0.13]),
      socket('shoulder-r', 'shoulder', [0.57, 1.3, 0], [0, 0, 0.13]),
      socket('hip-l', 'hip', [-0.25, -0.105, 0]), socket('hip-r', 'hip', [0.25, -0.105, 0]),
      socket('core-1', 'core', [0, 0.92, -0.04]), socket('core-2', 'core', [0, 1.24, -0.06]),
      socket('core-3', 'core', [0, 0.08, 0.04]), socket('back', 'decor', [0, 1.02, -0.37], [0, Math.PI, 0]),
    ],
  }),
  humanoid({
    id: 'h1-head', name: 'H1 panoramic visor', category: 'head', attach: ['neck'],
    description: 'Sculpted helmet with a reflective faceplate and a slim status light.',
    prims: [
      shell('dark', [0, 0.105, 0.1], [0.13, 0.12, 0.12]),
      shell('body', [0.095, 0.11, 0.13], [0.16, 0.18, 0.19], [0.28, 0.239, 0.23], [0.47, 0.248, 0.216], [0.59, 0.20, 0.175], [0.645, 0.10, 0.088]),
      shell('visor', [0.145, 0.105, 0.085, 0.089], [0.23, 0.196, 0.136, 0.106], [0.36, 0.224, 0.148, 0.115], [0.48, 0.211, 0.139, 0.107], [0.55, 0.167, 0.104, 0.088], [0.577, 0.105, 0.069, 0.066]),
      rounded([0.23, 0.018, 0.018], 0.008, 'accent', [0, 0.363, 0.264]),
    ],
    sockets: [
      socket('face', 'face', [0, 0.365, 0.276]), socket('ear-l', 'sensor', [-0.24, 0.38, 0], [0, -Math.PI / 2, 0]),
      socket('ear-r', 'sensor', [0.24, 0.38, 0], [0, Math.PI / 2, 0]), socket('top', 'top', [0, 0.645, 0]),
    ],
  }),
  humanoid({
    id: 'h1-arm', name: 'H1 upper arm', category: 'arm', attach: ['shoulder'],
    description: 'Shoulder cap and tapered upper arm with a free elbow mount.',
    prims: [
      hub(0.145, 0.29, 'dark', [0, 0, 0]),
      shell('body', [-0.64, 0.094, 0.091], [-0.55, 0.125, 0.114], [-0.26, 0.153, 0.14], [-0.08, 0.171, 0.153], [0.07, 0.173, 0.158], [0.15, 0.133, 0.122], [0.185, 0.08, 0.072]),
    ],
    sockets: [socket('elbow', 'elbow', [0, -0.695, 0])],
  }),
  humanoid({
    id: 'h1-forearm', name: 'H1 forearm', category: 'arm', attach: ['elbow'],
    description: 'Tapered forearm shell with a separate wrist mount.',
    prims: [
      hub(0.107, 0.245, 'dark', [0, 0, 0]),
      hub(0.066, 0.250, 'visor', [0, 0, 0]),
      shell('body', [-0.54, 0.075, 0.076], [-0.44, 0.104, 0.102, 0.01], [-0.20, 0.139, 0.133, 0.016], [-0.07, 0.103, 0.10]),
      rounded([0.023, 0.121, 0.022], 0.01, 'accent', [0, -0.25, 0.145]),
      ball(0.077, [0, -0.57, 0]),
    ],
    sockets: [socket('wrist', 'wrist', [0, -0.59, 0])],
  }),
  humanoid({
    id: 'h1-hand', name: 'H1 five-finger hand', category: 'hand', attach: ['wrist'], handed: true,
    description: 'Mirrored left and right hands with individually modelled finger segments.',
    prims: [
      rounded([0.205, 0.18, 0.106], 0.044, 'dark', [0, -0.12, 0]),
      rounded([0.126, 0.107, 0.035], 0.015, 'body', [0, -0.12, 0.054]),
      ...[[-0.071, 0.105], [-0.023, 0.131], [0.025, 0.119], [0.073, 0.093]].flatMap(([x, length]) => [
        rounded([0.039, length, 0.055], 0.017, 'dark', [x, -0.202 - length / 2, 0]),
        rounded([0.035, 0.061, 0.048], 0.015, 'dark', [x, -0.229 - length, 0.008], [-0.24, 0, 0]),
      ]),
      rounded([0.052, 0.132, 0.066], 0.022, 'dark', [-0.109, -0.144, 0.021], [-0.20, 0, -0.46]),
      rounded([0.047, 0.068, 0.051], 0.019, 'dark', [-0.136, -0.225, 0.049], [-0.45, 0, -0.16]),
    ],
  }),
  humanoid({
    id: 'h1-thigh', name: 'H1 thigh', category: 'leg', attach: ['hip'],
    description: 'Human-proportioned thigh with a modular knee mount.',
    prims: [
      ball(0.17, [0, 0, 0]),
      shell('body', [-0.81, 0.117, 0.107, 0.03], [-0.69, 0.15, 0.132, 0.019], [-0.37, 0.195, 0.174, 0.022], [-0.17, 0.188, 0.18], [-0.04, 0.126, 0.126]),
    ],
    sockets: [socket('knee', 'knee', [0, -0.88, 0.025])],
  }),
  humanoid({
    id: 'h1-shin', name: 'H1 lower leg', category: 'leg', attach: ['knee'],
    description: 'Shaped calf, knee housing and an interchangeable ankle mount.',
    prims: [
      hub(0.126, 0.267, 'dark', [0, 0, 0]),
      hub(0.078, 0.274, 'visor', [0, 0, 0]),
      shell('body', [-0.77, 0.086, 0.085, -0.025], [-0.68, 0.104, 0.104, -0.035], [-0.39, 0.134, 0.155, -0.047], [-0.22, 0.151, 0.143, -0.033], [-0.085, 0.11, 0.113]),
      rounded([0.023, 0.139, 0.023], 0.007, 'accent', [0, -0.34, 0.108]),
      ball(0.085, [0, -0.814, -0.016]),
    ],
    sockets: [socket('ankle', 'ankle', [0, -0.815, -0.016])],
  }),
  humanoid({
    id: 'h1-foot', name: 'H1 split-sole foot', category: 'leg', attach: ['ankle'],
    description: 'Low-profile foot with a sculpted instep and split sole.',
    prims: [
      rounded([0.265, 0.172, 0.40], 0.065, 'body', [0, -0.143, 0.072]),
      rounded([0.258, 0.073, 0.46], 0.028, 'dark', [0, -0.207, 0.092]),
      rounded([0.20, 0.031, 0.018], 0.008, 'accent', [0, -0.169, 0.283]),
    ],
  }),
]
