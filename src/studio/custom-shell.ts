import { Box3, BufferAttribute, BufferGeometry, Euler, Matrix4, Vector3 } from 'three'
import { STLLoader } from 'three/examples/jsm/loaders/STLLoader.js'
import { MAX_SHELL_TRIANGLES, validExteriorMesh } from './mesh-format'
import { geometryFor } from './resources'
import type { PartDef, Primitive } from './types'

export const isExterior = (primitive: Primitive) => primitive.role === 'body' && !primitive.internal

function fittedBounds(definition: PartDef): Box3 {
  const bounds = new Box3()
  for (const primitive of definition.prims.filter(isExterior)) {
    const geometry = geometryFor(primitive, 'high')
    if (!geometry.boundingBox) geometry.computeBoundingBox()
    const matrix = new Matrix4().makeRotationFromEuler(new Euler(...(primitive.rot ?? [0, 0, 0])))
      .setPosition(new Vector3(...(primitive.pos ?? [0, 0, 0])))
    bounds.union(geometry.boundingBox!.clone().applyMatrix4(matrix))
  }
  return bounds
}

export function encodeShell(source: ArrayBuffer, up: 'y' | 'z'): string {
  if (source.byteLength < 84 || source.byteLength > 2_000_000) throw new Error('Use a non-empty STL file smaller than 2 MB.')
  const count = new DataView(source).getUint32(80, true)
  const binary = 84 + count * 50 === source.byteLength
  const prefix = new TextDecoder().decode(source.slice(0, 12))
  if (binary ? count > MAX_SHELL_TRIANGLES : !prefix.trimStart().startsWith('solid')) {
    throw new Error(`Use a valid STL with at most ${MAX_SHELL_TRIANGLES.toLocaleString('en-US')} triangles.`)
  }
  let geometry: BufferGeometry
  try { geometry = new STLLoader().parse(source) }
  catch { throw new Error('This file could not be read as STL.') }
  try {
    if (up === 'z') geometry.rotateX(-Math.PI / 2)
    const positions = geometry.getAttribute('position')
    if (!positions?.count || positions.count % 3 || positions.count > MAX_SHELL_TRIANGLES * 3) {
      throw new Error(`Use an STL with 1–${MAX_SHELL_TRIANGLES.toLocaleString('en-US')} triangles.`)
    }
    if (!positions.array.every(Number.isFinite)) throw new Error('The STL contains invalid vertices.')
    geometry.computeBoundingBox()
    const bounds = geometry.boundingBox!
    const size = bounds.getSize(new Vector3())
    if (Math.min(size.x, size.y, size.z) < 0.00001) throw new Error('The exterior must have 3D volume in all three directions.')
    const scale = size.toArray()
    const min = bounds.min.toArray()
    const bytes = new Uint8Array(positions.array.length * 2)
    const packed = new DataView(bytes.buffer)
    positions.array.forEach((value, i) => packed.setUint16(i * 2, Math.round((value - min[i % 3]) / scale[i % 3] * 65535), true))
    const chunks: string[] = []
    for (let i = 0; i < bytes.length; i += 8192) chunks.push(String.fromCharCode(...bytes.subarray(i, i + 8192)))
    return btoa(chunks.join(''))
  } finally { geometry.dispose() }
}

export function fittedShell(encoded: string, definition: PartDef): BufferGeometry | null {
  if (!validExteriorMesh(encoded)) return null
  const bounds = fittedBounds(definition)
  if (bounds.isEmpty()) return null
  const packed = atob(encoded)
  const positions = new Float32Array(packed.length / 2)
  const size = bounds.getSize(new Vector3()).toArray()
  const min = bounds.min.toArray()
  for (let i = 0; i < positions.length; i++) {
    const value = packed.charCodeAt(i * 2) | packed.charCodeAt(i * 2 + 1) << 8
    positions[i] = min[i % 3] + size[i % 3] * value / 65535
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(positions, 3))
  geometry.computeVertexNormals()
  return geometry
}
