export const MAX_SHELL_TRIANGLES = 8000
export const MAX_SHELL_CHARS = MAX_SHELL_TRIANGLES * 24
export const MAX_DESIGN_MESH_CHARS = MAX_SHELL_CHARS * 3

export function validExteriorMesh(data: unknown): data is string {
  return typeof data === 'string' && data.length > 0 && data.length <= MAX_SHELL_CHARS
    && data.length % 24 === 0 && /^[A-Za-z0-9+/]+$/.test(data)
}
