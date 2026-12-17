import { Box3, MathUtils, Matrix4, Ray, Vector3 } from 'three'
import { cameraAngles, NEAR_PLANE, orientation, type Camera, type Obstacle, type Project } from './project'
import { isTransparentToAnalysis } from './blueprint'

type Block = Pick<Obstacle, 'x' | 'y' | 'z' | 'width' | 'height' | 'depth' | 'yaw' | 'role'>
// Coordinates are in metres. Roundoff in tan(45°) must not exclude the edge of a 90° frame.
const frameTolerance = 1e-9
const squaredDistanceTolerance = 1e-6
export const COVERAGE_STEP = 0.5
export const COVERAGE_HEIGHT = 0.15

export function sliceHeights(mode: Project['slice']) {
  if (mode === 'multi') return [COVERAGE_HEIGHT, 0.8, 1.5]
  return mode === 'upper' ? [1.5] : [COVERAGE_HEIGHT]
}

type Heights = number | readonly number[]

function columnTest(cameras: Camera[], items: Block[], levels: Heights) {
  const test = visibilityTest(cameras, items)
  const heights = typeof levels === 'number' ? [levels] : levels
  const sample = new Vector3()
  return (point: Vector3) => heights.some(y => test(sample.set(point.x, y, point.z)))
}

function localBox(item: Block) {
  const transform = new Matrix4().makeRotationY(MathUtils.degToRad(item.yaw))
  transform.setPosition(item.x, item.y, item.z)
  return {
    inverse: transform.invert(),
    bounds: new Box3(new Vector3(-item.width / 2, 0, -item.depth / 2), new Vector3(item.width / 2, item.height, item.depth / 2)),
  }
}

// A camera inside a solid can still see the outside in a renderer with back-face culling.
export function enclosingObstacle(camera: Camera, items: Obstacle[]) {
  const local = new Vector3()
  return items.find(item => {
    if (isTransparentToAnalysis(item.role)) return false
    const box = localBox(item)
    return box.bounds.containsPoint(local.set(camera.x, camera.height, camera.z).applyMatrix4(box.inverse))
  })
}

function visibilityTest(cameras: Camera[], items: Block[]) {
  const views = cameras.map(camera => ({
    camera, origin: new Vector3(camera.x, camera.height, camera.z),
    inverse: orientation(camera).invert(), ...cameraAngles(camera),
  }))
  const boxes = items.filter(item => !isTransparentToAnalysis(item.role)).map(localBox)
  const local = new Vector3(), end = new Vector3(), origin = new Vector3(), hit = new Vector3()
  const ray = new Ray()
  return (point: Vector3) => views.some(view => {
    local.copy(point).sub(view.origin).applyQuaternion(view.inverse)
    const depth = -local.z
    if (depth < NEAR_PLANE - frameTolerance || depth > (view.camera.range ?? Infinity) + frameTolerance
      || Math.abs(local.x) > depth * view.tanX + frameTolerance
      || Math.abs(local.y) > depth * view.tanY + frameTolerance) return false
    return !boxes.some(box => {
      origin.copy(view.origin).applyMatrix4(box.inverse)
      end.copy(point).applyMatrix4(box.inverse)
      if (box.bounds.containsPoint(origin) || box.bounds.containsPoint(end)) return true
      ray.origin.copy(origin)
      ray.direction.copy(end).sub(origin).normalize()
      return Boolean(ray.intersectBox(box.bounds, hit))
        && hit.distanceToSquared(origin) < end.distanceToSquared(origin) - squaredDistanceTolerance
    })
  })
}

export function inspectPoint(camera: Camera, point: Vector3, items: Block[]) {
  return visibilityTest([camera], items)(point)
}

function grid(area: Project['area'], step: number) {
  const columns = Math.ceil(area.width / step), rows = Math.ceil(area.depth / step)
  const dx = area.width / columns, dz = area.depth / rows
  const points = Array.from({ length: columns * rows }, (_, index) =>
    new Vector3((index % columns + 0.5) * dx - area.width / 2, 0,
      (Math.floor(index / columns) + 0.5) * dz - area.depth / 2))
  return { points, dx, dz, columns, rows }
}

export function sampleArea(area: Project['area'], cameras: Camera[], items: Block[],
  step = COVERAGE_STEP, height: Heights = COVERAGE_HEIGHT) {
  const { points, dx, dz, columns, rows } = grid(area, step)
  const visible = columnTest(cameras, items, height)
  const cells = points.map(point => ({ x: point.x, z: point.z, visible: visible(point) }))
  const visibleCount = cells.filter(cell => cell.visible).length
  const totalArea = area.width * area.depth
  const fraction = visibleCount / cells.length
  const covered = totalArea * fraction
  const blind = totalArea - covered
  return { dx, dz, columns, rows, cells, visibleCount, covered, blind, percent: 100 * fraction }
}

export type Coverage = ReturnType<typeof sampleArea>

export function suggestCamera(area: Project['area'], camera: Camera, others: Camera[], items: Block[],
  step = COVERAGE_STEP, height: Heights = COVERAGE_HEIGHT) {
  const { points, dx, dz } = grid(area, step)
  const otherCoverage = columnTest(others, items, height)
  const original = columnTest([camera], items, height)
  const keep: Vector3[] = [], missing: Vector3[] = []
  for (const point of points) {
    if (original(point)) keep.push(point)
    else if (!otherCoverage(point)) missing.push(point)
  }
  if (!missing.length) return { camera, improvement: 0 }
  let best = 0
  let chosen = camera
  // Only rotate the installed camera. Never give up a cell that it already sees.
  for (const turn of [0, -15, 15, -30, 30, -45, 45]) {
    for (const pitch of [0, -5, 5, -10, 10, -15, 15]) {
      const tilt = camera.tilt + pitch
      if ((!turn && !pitch) || tilt < -80 || tilt > 89) continue
      const yaw = ((camera.yaw + turn + 540) % 360) - 180
      const candidate = { ...camera, yaw, tilt }
      const visible = columnTest([candidate], items, height)
      if (!keep.every(visible)) continue
      const gain = missing.reduce((count, point) => count + Number(visible(point)), 0)
      if (gain > best) {
        chosen = candidate
        best = gain
      }
    }
  }
  return { camera: chosen, improvement: best * dx * dz }
}
