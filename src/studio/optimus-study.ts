import { HUMANOID_PARTS } from './humanoid'
import type { PartLink, Primitive, Role, Vec3 } from './types'

type Section = [y: number, halfWidth: number, halfDepth: number, depthOffset?: number]
const shell = (role: Role, ...sections: Section[]): Primitive => ({
  shape: 'shell', role, size: sections.flatMap(([y, x, z, shift = 0]) => [y, x, z, shift]),
})
const cap = (role: Role, size: Vec3, radius: number, pos: Vec3, rot?: Vec3): Primitive =>
  ({ shape: 'rounded', size: [...size, radius], role, pos, rot })
const hub = (radius: number, width: number, pos: Vec3): Primitive =>
  ({ shape: 'cylinder', role: 'dark', size: [radius, radius, width], pos, rot: [0, 0, Math.PI / 2] })

// Independently modelled visual study. Use the original H1 mounts and actuated hand hierarchy.
const exteriors: Record<string, Primitive[]> = {
  'h1-torso': [
    shell('dark', [-0.24, 0.25, 0.15], [-0.09, 0.41, 0.21], [0.19, 0.45, 0.24], [0.34, 0.38, 0.205], [0.50, 0.315, 0.19], [0.73, 0.33, 0.21]),
    shell('body', [-0.11, 0.19, 0.14, 0.07], [0.025, 0.33, 0.20, 0.067], [0.22, 0.445, 0.208, 0.065], [0.335, 0.37, 0.185, 0.04], [0.39, 0.295, 0.156]),
    shell('dark', [0.40, 0.295, 0.173], [0.55, 0.305, 0.213, 0.012], [0.695, 0.335, 0.222, 0.009], [0.82, 0.331, 0.208]),
    shell('body', [0.60, 0.183, 0.133, 0.065], [0.69, 0.302, 0.20, 0.053], [0.88, 0.401, 0.254, 0.038],
      [1.10, 0.48, 0.291, 0.037], [1.285, 0.515, 0.273, 0.02], [1.395, 0.487, 0.225], [1.47, 0.354, 0.167], [1.50, 0.18, 0.11]),
    cap('dark', [0.37, 0.58, 0.092], 0.038, [0, 1.045, -0.242], [0.10, 0, 0]),
    cap('dark', [0.29, 0.065, 0.25], 0.028, [0, 1.487, 0]),
    shell('dark', [1.487, 0.117, 0.108], [1.53, 0.107, 0.102], [1.645, 0.093, 0.094], [1.68, 0.111, 0.097]),
  ],
  'h1-head': [
    shell('dark', [0.025, 0.083, 0.088], [0.14, 0.113, 0.102]),
    shell('visor', [0.09, 0.103, 0.102, 0.012], [0.147, 0.157, 0.166, 0.033], [0.24, 0.194, 0.216, 0.019],
      [0.345, 0.208, 0.224, 0.008], [0.487, 0.201, 0.214, -0.006],
      [0.575, 0.16, 0.171, -0.018], [0.626, 0.086, 0.107, -0.026], [0.642, 0.021, 0.037, -0.025]),
    cap('dark', [0.192, 0.163, 0.013], 0.005, [0, 0.432, -0.213], [0.12, 0, 0]),
  ],
  'h1-arm': [
    hub(0.151, 0.292, [0, 0, 0]),
    shell('dark', [-0.69, 0.093, 0.096], [-0.58, 0.122, 0.109], [-0.34, 0.137, 0.125], [-0.13, 0.151, 0.143], [0.054, 0.149, 0.135]),
    shell('body', [-0.59, 0.072, 0.073, 0.048], [-0.48, 0.110, 0.112, 0.039], [-0.20, 0.15, 0.137, 0.038],
      [0.012, 0.163, 0.141, 0.037], [0.125, 0.143, 0.108, 0.035], [0.165, 0.086, 0.072, 0.024]),
  ],
  'h1-forearm': [
    hub(0.106, 0.235, [0, 0, 0]),
    shell('dark', [-0.59, 0.082, 0.077], [-0.48, 0.093, 0.096], [-0.25, 0.122, 0.113], [-0.075, 0.116, 0.113], [0.04, 0.085, 0.09]),
    shell('body', [-0.53, 0.061, 0.063, 0.022], [-0.43, 0.103, 0.094, 0.029], [-0.27, 0.136, 0.115, 0.026], [-0.11, 0.122, 0.104, 0.023], [-0.049, 0.073, 0.067, 0.025]),
  ],
  'h1-thigh': [
    hub(0.156, 0.282, [0, 0, 0]),
    shell('dark', [-0.88, 0.106, 0.11, 0.02], [-0.66, 0.13, 0.129], [-0.32, 0.171, 0.16], [-0.13, 0.171, 0.17], [0.04, 0.127, 0.13]),
    shell('body', [-0.765, 0.085, 0.09, 0.058], [-0.654, 0.126, 0.105, 0.052], [-0.413, 0.164, 0.143, 0.052],
      [-0.247, 0.18, 0.148, 0.052], [-0.126, 0.144, 0.134, 0.05], [-0.073, 0.094, 0.083, 0.043]),
  ],
  'h1-shin': [
    hub(0.119, 0.258, [0, 0, 0]),
    shell('dark', [-0.826, 0.083, 0.084, -0.016], [-0.64, 0.088, 0.09], [-0.44, 0.115, 0.117, -0.016], [-0.192, 0.131, 0.108], [-0.058, 0.101, 0.092]),
    shell('body', [-0.733, 0.067, 0.069, 0.03], [-0.583, 0.092, 0.083, 0.051], [-0.343, 0.115, 0.119, 0.05],
      [-0.182, 0.127, 0.102, 0.05], [-0.091, 0.106, 0.09, 0.04], [-0.054, 0.065, 0.061, 0.032]),
  ],
  'h1-foot': [
    cap('dark', [0.251, 0.067, 0.422], 0.031, [0, -0.21, 0.09]),
    cap('dark', [0.247, 0.102, 0.368], 0.047, [0, -0.153, 0.093]),
    cap('dark', [0.206, 0.159, 0.194], 0.065, [0, -0.092, -0.009], [-0.22, 0, 0]),
  ],
}

const darken = (prims: Primitive[]): Primitive[] => prims.map(primitive =>
  primitive.role === 'body' ? { ...primitive, role: 'dark' } : primitive,
)
const darkenLink = (link: PartLink): PartLink => ({ ...link, prims: darken(link.prims), links: link.links?.map(darkenLink) })

export const OPTIMUS_STUDY_PARTS = HUMANOID_PARTS.map(part => ({
  ...part,
  id: part.id.replace(/^h1-/, 'gen3-'),
  name: part.name.replace(/^H1/, 'Gen 3 study'),
  prims: exteriors[part.id] ?? darken(part.prims),
  links: part.links?.map(darkenLink),
}))

export const isOptimusStudy = (id?: string) => id === 'gen3-torso'
