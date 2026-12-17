import { z } from 'zod'
import { Euler, MathUtils, Quaternion } from 'three'

const number = (min: number, max: number) => z.number().finite().min(min).max(max)
const id = z.string().min(1).max(100)
const name = z.string().trim().min(1).max(70)
const color = z.string().regex(/^#[\da-f]{6}$/i)
export const MAX_OBJECTS = 240
export const MAX_CAMERAS = 24
export const NEAR_PLANE = 0.04

export const cameraSchema = z.object({
  id, name, x: number(-100, 100), height: number(0.05, 30), z: number(-100, 100),
  yaw: number(-180, 180), tilt: number(-80, 89), fov: number(8, 150),
  axis: z.enum(['horizontal', 'vertical', 'diagonal']), width: number(160, 3840).int(),
  pixelsY: number(120, 2160).int(), range: number(1, 80).optional(), color,
  includeInCoverage: z.boolean().optional(),
})
export const itemKind = z.enum(['wall', 'door', 'fence', 'box', 'post', 'model'])
export const planRole = z.enum(['wall', 'door', 'window', 'fence', 'post', 'roof', 'floor',
  'paving', 'lawn', 'hedge', 'tree', 'object', 'gable', 'deck', 'pool', 'pergola',
  'conifer', 'flowers', 'lamp', 'greenhouse', 'car', 'sofa', 'bed', 'table', 'brazier', 'lounge', 'gate', 'umbrella'])
export const isRoof = (role?: z.infer<typeof planRole>) => role === 'roof' || role === 'gable'
const obstacleSchema = z.object({
  id, name, kind: itemKind, color,
  x: number(-100, 100), y: number(0, 30), z: number(-100, 100),
  width: number(0.05, 80), height: number(0.05, 30),
  depth: number(0.05, 80), yaw: number(-180, 180),
  role: planRole.optional(),
  glb: z.string().max(11_200_000).regex(/^data:application\/octet-stream;base64,[A-Za-z0-9+/=]+$/).optional(),
}).refine(item => (item.kind === 'model') === Boolean(item.glb), 'Відсутні дані GLB')
export const projectSchema = z.object({
  version: z.literal(1), name, area: z.object({ width: number(2, 40), depth: number(2, 40) }),
  items: z.array(obstacleSchema).max(MAX_OBJECTS), cameras: z.array(cameraSchema).max(MAX_CAMERAS),
  useObstacles: z.boolean().optional(),
  slice: z.enum(['ground', 'upper', 'multi']).optional(),
}).refine(project => {
  const ids = [...project.items, ...project.cameras].map(entry => entry.id)
  return new Set(ids).size === ids.length
}, 'Ідентифікатори об’єктів мають бути унікальними')

export type Camera = z.infer<typeof cameraSchema>
export type Obstacle = z.infer<typeof obstacleSchema>
export type Kind = z.infer<typeof itemKind>
export type PlanRole = z.infer<typeof planRole>
export type Project = z.infer<typeof projectSchema>
export const palette = ['#ffb454', '#5fe2d6', '#ac9aff', '#ff8298', '#9bd975', '#7aaefe']
export const itemLabels: Record<Kind, string> = {
  wall: 'Стіна', door: 'Двері', fence: 'Огорожа', box: 'Перешкода', post: 'Опора', model: 'Модель GLB',
}

// Earlier version 1 files have no analysis switches. All cameras and obstacles participate by default.
export function coverageInputs(project: Project) {
  return {
    cameras: project.cameras.filter(camera => camera.includeInCoverage !== false),
    items: project.useObstacles === false ? [] : project.items,
  }
}

export function makeCamera(index: number): Camera {
  return { id: crypto.randomUUID(), name: `Камера ${index}`, x: 0, height: 2.6, z: 4,
    yaw: 0, tilt: 20, fov: 90, axis: 'horizontal', width: 1920, pixelsY: 1080,
    color: palette[(index - 1) % palette.length] }
}

export function makeObstacle(kind: Exclude<Kind, 'model'>, index: number): Obstacle {
  const sizes = { wall: [4, 2.7, 0.18], door: [1, 2.15, 0.12], fence: [4, 1.5, 0.12], box: [1.4, 1, 0.8], post: [0.25, 3, 0.25] }
  const colors = { wall: '#73889b', door: '#bb895b', fence: '#4a727b', box: '#5e858d', post: '#718699' }
  const [width, height, depth] = sizes[kind]
  return { id: crypto.randomUUID(), name: `${itemLabels[kind]} ${index}`, kind, color: colors[kind],
    x: 0, y: 0, z: 0, width, height, depth, yaw: 0 }
}

export function room(index: number, area: Project['area']): Obstacle[] {
  const wall = makeObstacle('wall', index)
  const w = Math.min(6, area.width - 0.4), d = Math.min(5, area.depth - 0.4)
  const wing = (w - 1) / 2
  return [
    { ...wall, name: `Кімната ${index} / задня`, width: w, z: -d / 2 },
    { ...wall, id: crypto.randomUUID(), name: `Кімната ${index} / ліва`, width: d, x: -w / 2, yaw: 90 },
    { ...wall, id: crypto.randomUUID(), name: `Кімната ${index} / права`, width: d, x: w / 2, yaw: 90 },
    { ...wall, id: crypto.randomUUID(), name: `Кімната ${index} / фасад 1`, width: wing, x: -(w + 1) / 4, z: d / 2 },
    { ...wall, id: crypto.randomUUID(), name: `Кімната ${index} / фасад 2`, width: wing, x: (w + 1) / 4, z: d / 2 },
  ]
}

export function cameraAngles(cam: Camera) {
  const aspect = cam.width / cam.pixelsY
  const tangent = Math.tan(MathUtils.degToRad(cam.fov / 2))
  const tanY = cam.axis === 'vertical' ? tangent
    : tangent / (cam.axis === 'diagonal' ? Math.hypot(aspect, 1) : aspect)
  const tanX = cam.axis === 'horizontal' ? tangent : tanY * aspect
  const degrees = (tan: number) => MathUtils.radToDeg(2 * Math.atan(tan))
  return { aspect, tanX, tanY, horizontal: degrees(tanX), vertical: degrees(tanY), diagonal: degrees(Math.hypot(tanX, tanY)) }
}

export function orientation(cam: Camera) {
  return new Quaternion().setFromEuler(new Euler(
    -MathUtils.degToRad(cam.tilt), -MathUtils.degToRad(cam.yaw), 0, 'YXZ',
  ))
}

export function validateGlb(bytes: ArrayBuffer) {
  if (bytes.byteLength > 8 * 1024 * 1024 || bytes.byteLength < 20) throw new Error('Вибери файл GLB до 8 МБ.')
  const header = new DataView(bytes)
  const size = header.getUint32(12, true)
  if (header.getUint32(0, true) !== 0x46546c67 || header.getUint32(4, true) !== 2
      || header.getUint32(8, true) !== bytes.byteLength || size > bytes.byteLength - 20
      || header.getUint32(16, true) !== 0x4e4f534a) throw new Error('Потрібен коректний файл GLB 2.0.')
  const json = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes, 20, size)))
  for (const entry of [...(json.buffers ?? []), ...(json.images ?? [])]) {
    if (entry.uri && !/^data:(?:image\/(?:png|jpeg|webp)|application\/octet-stream);base64,/i.test(entry.uri)) {
      throw new Error('GLB має містити всі буфери та текстури всередині файлу.')
    }
  }
}

export function parseProject(raw: string): Project {
  if (raw.length > 36_000_000) throw new Error('Файл проєкту завеликий (ліміт 36 МБ).')
  const parsed = projectSchema.parse(JSON.parse(raw))
  for (const { glb } of parsed.items) {
    if (glb) validateGlb(Uint8Array.from(atob(glb.split(',')[1]), char => char.charCodeAt(0)).buffer)
  }
  return parsed
}

