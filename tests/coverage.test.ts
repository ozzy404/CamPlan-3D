import { Vector3 } from 'three'
import { describe, expect, it } from 'vitest'
import { enclosingObstacle, inspectPoint, sampleArea, sliceHeights, suggestCamera } from '../src/coverage'
import { coverageInputs, parseProject, type Camera, type Obstacle } from '../src/project'
import { demoProject } from '../src/demo'
import fixture from '../examples/control-site.json'

const scene = parseProject(JSON.stringify(fixture))
const [south, north] = scene.cameras
const [wall] = scene.items
const camera: Camera = { ...south, z: 0, height: 1, fov: 90, range: 6 }
const solid: Obstacle = { ...wall, z: -2, width: 2, depth: 0.2 }

describe('point visibility', () => {
  it.each([
    ['in front of the camera', [0, 1, -4], true],
    ['behind the camera', [0, 1, 1], false],
    ['nearer than the near plane', [0, 1, -0.02], false],
    ['on the near plane', [0, 1, -0.04], true],
    ['on the far plane', [0, 1, -6], true],
    ['past the far plane', [0, 1, -7], false],
    ['outside the horizontal angle', [4, 1, -2], false],
    ['outside the vertical angle', [0, 3, -2], false],
    ['exactly on the horizontal boundary', [2, 1, -2], true],
    ['exactly on the vertical boundary', [0, 2.5, -2], true],
    ['just outside the horizontal boundary', [2.00001, 1, -2], false],
    ['just outside the vertical boundary', [0, 2.50001, -2], false],
  ] as const)('with a point %s', (_, [x, y, z], expected) => {
    expect(inspectPoint(camera, new Vector3(x, y, z), [])).toBe(expected)
  })

  it.each([
    ['wall between camera and point', {}, [0, 1, -4], false],
    ['rotated wall', { yaw: 45 }, [0, 1, -4], false],
    ['wall off the ray', { x: 4 }, [0, 1, -4], true],
    ['wall beyond the point', { z: -5 }, [0, 1, -4], true],
    ['camera inside the wall', { z: 0 }, [0, 1, -4], false],
    ['point inside the wall', {}, [0, 1, -2], false],
    ['window skipped as transparent', { role: 'window' }, [0, 1, -4], true],
  ] satisfies [string, Partial<Obstacle>, [number, number, number], boolean][])(
    'with %s', (_, changes, [x, y, z], expected) => {
      expect(inspectPoint(camera, new Vector3(x, y, z), [{ ...solid, ...changes }])).toBe(expected)
    },
  )
})

describe('sampling height and geometry', () => {
  it('locates a lens inside opaque geometry and ignores glazing', () => {
    const block = { ...solid, z: 0, yaw: 60 }
    expect(enclosingObstacle(camera, [block])).toBe(block)
    expect(enclosingObstacle(camera, [{ ...block, role: 'window' }])).toBeUndefined()
  })

  it('keeps every demo lens outside obstacles and verifies the entrance on its own', () => {
    const { cameras, items, area } = demoProject
    for (const cam of cameras) expect(enclosingObstacle(cam, items)).toBeUndefined()
    const entry = cameras.find(cam => cam.id === 'cam-entry')!
    const old = { ...entry, x: 1.22, z: 5.28 }
    const levels = sliceHeights('multi')
    expect(enclosingObstacle(old, items)?.name).toBe('Права опора ґанку')
    expect(sampleArea(area, [old], items, 0.5, levels).visibleCount).toBe(0)
    expect(sampleArea(area, [entry], items, 0.5, levels).visibleCount).toBe(210)
  })

  it('keeps legacy scenes on their original slice', () => {
    expect(sliceHeights(scene.slice)).toEqual([0.15])
    expect(sliceHeights('ground')).toEqual([0.15])
    expect(sliceHeights('upper')).toEqual([1.5])
    expect(sliceHeights('multi')).toEqual([0.15, 0.8, 1.5])
  })

  it('only clips distant points when the user has set a limit', () => {
    const distance = new Vector3(0, 1, -38)
    expect(inspectPoint({ ...camera, range: undefined }, distance, [])).toBe(true)
    expect(inspectPoint({ ...camera, range: 8 }, distance, [])).toBe(false)
  })

  it('allows the top sample to see over a low obstruction', () => {
    const fence = { ...solid, height: 0.9 }
    expect(inspectPoint(camera, new Vector3(0, 0.15, -4), [fence])).toBe(false)
    expect(inspectPoint(camera, new Vector3(0, 1.5, -4), [fence])).toBe(true)
  })

  it('counts each column once even if several cameras see several levels', () => {
    const { area, cameras, items } = demoProject
    const layers = sliceHeights('multi')
    const maps = layers.map(y => sampleArea(area, cameras, items, 0.5, y))
    const combined = sampleArea(area, cameras, items, 0.5, layers)
    expect(maps[0].visibleCount).toBe(431)
    expect(maps[2].visibleCount).toBe(759)
    expect(combined.visibleCount).toBe(783)
    expect(combined.cells.every((cell, i) => cell.visible === maps.some(m => m.cells[i].visible))).toBe(true)
  })
})

describe('area coverage', () => {
  it.each([
    ['no cameras', [], [wall], 0, 0, 16, 0],
    ['one camera without a wall', [south], [], 64, 16, 0, 100],
    ['one camera with a wall', [south], [wall], 32, 8, 8, 50],
    ['opposite cameras with a wall', [south, north], [wall], 64, 16, 0, 100],
    ['overlapping cameras without a wall', [south, north], [], 64, 16, 0, 100],
  ] satisfies [string, Camera[], Obstacle[], number, number, number, number][])(
    'with %s', (_, cameras, items, count, covered, blind, percent) => {
      const result = sampleArea(scene.area, cameras, items)
      expect(result.cells).toHaveLength(64)
      expect(result.cells.filter(cell => cell.visible)).toHaveLength(count)
      expect(result).toMatchObject({ dx: 0.5, dz: 0.5, covered, blind, percent })
      if (count === 32) {
        expect(result.cells.every(cell => cell.visible === (cell.z > 0))).toBe(true)
      }
    },
  )

  it('fits whole cells to a rectangular plot when the step does not divide the sides', () => {
    const result = sampleArea({ width: 4.3, depth: 2.1 }, [], [])
    expect(result.cells).toHaveLength(45)
    expect(result.dx).toBeCloseTo(4.3 / 9)
    expect(result.dz).toBeCloseTo(2.1 / 5)
    expect(result.cells[0].x).toBeCloseTo(-4.3 / 2 + result.dx / 2)
    expect(result.cells.at(-1)?.z).toBeCloseTo(2.1 / 2 - result.dz / 2)
    expect(result.blind).toBeCloseTo(4.3 * 2.1)
  })

  it('reveals a measurable strip on both sides of a two-metre partition', () => {
    const partial = sampleArea(scene.area, [south], [{ ...wall, width: 2 }])
    const byRow = Array.from({ length: 8 }, (_, row) =>
      partial.cells.slice(row * 8, row * 8 + 8).filter(cell => cell.visible).length)
    expect(byRow).toEqual([2, 2, 2, 4, 8, 8, 8, 8])
    expect(partial).toMatchObject({ covered: 10.5, blind: 5.5, percent: 65.625 })
  })

  it.each([
    [0.25, 168, 256, 10.5],
    [0.125, 652, 1024, 10.1875],
  ])('samples the short wall at step %s', (step, visibleCount, total, covered) => {
    const result = sampleArea(scene.area, [south], [{ ...wall, width: 2 }], step)
    expect(result.cells).toHaveLength(total)
    expect(result).toMatchObject({ visibleCount, covered })
  })

  it('detects both the wall and the four out-of-frame corners at a finer step', () => {
    const result = sampleArea(scene.area, [south, north], [wall], 0.125)
    // 64 centres in the wall and 4 corners outside the nearer camera's 120° field.
    const hidden = result.cells.filter(cell => !cell.visible)
    expect(hidden.filter(cell => Math.abs(cell.z) <= 0.1)).toHaveLength(64)
    const corners = hidden.filter(cell => Math.abs(cell.z) > 0.1)
    expect(corners).toHaveLength(4)
    expect(corners.every(c => Math.abs(c.x) === 1.9375 && Math.abs(c.z) === 1.9375)).toBe(true)
    expect(result).toMatchObject({ visibleCount: 956, covered: 14.9375, blind: 1.0625, percent: 93.359375 })
  })

  it('keeps visibility when only the pixel count changes at the same aspect ratio', () => {
    const second = { ...south, width: 1280, pixelsY: 960 }
    const partition = [{ ...wall, width: 2 }]
    expect(sampleArea(scene.area, [second], partition)).toEqual(sampleArea(scene.area, [south], partition))
  })

  it('uses the same camera and obstacle switches after saving and reopening the project', () => {
    expect(coverageInputs(scene)).toEqual({ cameras: [south, north], items: [wall] })
    const half = { ...scene, cameras: [south, { ...north, includeInCoverage: false }] }
    const restored = parseProject(JSON.stringify(half))
    const active = coverageInputs(restored)
    const result = sampleArea(restored.area, active.cameras, active.items)
    expect(result).toMatchObject({ visibleCount: 32, rows: 8, columns: 8, percent: 50 })
    const open = coverageInputs(parseProject(JSON.stringify({ ...half, useObstacles: false })))
    expect(sampleArea(half.area, open.cameras, open.items).percent).toBe(100)
    expect(restored.items).toHaveLength(1)
    expect(restored.cameras).toHaveLength(2)
  })

  it('allows a comparison with all cameras unchecked', () => {
    const muted = { ...scene, cameras: scene.cameras.map(cam => ({ ...cam, includeInCoverage: false })) }
    const active = coverageInputs(muted)
    expect(sampleArea(muted.area, active.cameras, active.items)).toMatchObject({ visibleCount: 0, blind: 16 })
  })

  it('counts a shared region once, including when just part of the two views overlaps', () => {
    const partition = [{ ...wall, width: 2 }]
    const result = sampleArea(scene.area, [south, north], partition)
    expect(result).toMatchObject({ visibleCount: 64, covered: 16, blind: 0, percent: 100 })
  })
})

describe('camera suggestions', () => {
  it('can improve an oblique view without moving the camera', () => {
    const angled = { ...south, yaw: 45 }
    const before = sampleArea(scene.area, [angled], [wall])
    const result = suggestCamera(scene.area, angled, [], [wall])
    const after = sampleArea(scene.area, [result.camera], [wall])
    expect(result.improvement).toBeGreaterThan(0)
    expect(result.improvement).toBe(after.covered - before.covered)
    expect(result.camera).toMatchObject({ x: 0, height: 1.15, z: 3 })
    expect(before.cells.every((c, i) => !c.visible || after.cells[i].visible)).toBe(true)
  })

  it.each(demoProject.cameras)('keeps the mount and original coverage for $name', cam => {
    const { area, items, cameras } = demoProject
    const levels = sliceHeights('multi')
    const others = cameras.filter(other => other !== cam)
    const result = suggestCamera(area, cam, others, items, 0.5, levels)
    const next = result.camera
    expect({ ...next, yaw: cam.yaw, tilt: cam.tilt }).toEqual(cam)
    expect(Math.abs(((next.yaw - cam.yaw + 540) % 360) - 180)).toBeLessThanOrEqual(45)
    expect(Math.abs(next.tilt - cam.tilt)).toBeLessThanOrEqual(15)
    const before = sampleArea(area, [cam], items, 0.5, levels)
    const after = sampleArea(area, [next], items, 0.5, levels)
    expect(before.cells.every((c, i) => !c.visible || after.cells[i].visible)).toBe(true)
    const all = sampleArea(area, [...others, next], items, 0.5, levels)
    expect(all.covered).toBeCloseTo(195.75 + result.improvement)
  })

  it('stays within tilt limits and respects a wrapped yaw', () => {
    for (const tilt of [-80, 89]) {
      const { camera } = suggestCamera(scene.area, { ...south, yaw: 179, tilt }, [], [])
      expect(camera.tilt).toBeGreaterThanOrEqual(-80)
      expect(camera.tilt).toBeLessThanOrEqual(89)
      expect(Math.abs(camera.yaw)).toBeLessThanOrEqual(180)
    }
  })

  it('preserves position and yaw when the other camera already covers the whole site', () => {
    const result = suggestCamera(scene.area, south, [north], [])
    expect(result.camera).toBe(south)
    expect(result.improvement).toBe(0)
  })
})
