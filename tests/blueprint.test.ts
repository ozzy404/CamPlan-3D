import { describe, expect, it } from 'vitest'
import { buildPlan } from '../src/blueprint'
import { demoProject, demoBlueprint } from '../src/demo'
import { parseProject } from '../src/project'
import { inspectPoint } from '../src/coverage'
import { Vector3 } from 'three'

describe('metric blueprints', () => {
  it('converts wall endpoints into a metric wall and combines geometry in the same origin', () => {
    const project = buildPlan({
      name: 'План', area: { width: 20, depth: 16 },
      shapes: [
        { role: 'wall', name: 'wall', line: [0, 0, 0, 4] },
        { role: 'paving', name: 'path', rect: [-2, 4, 4, 2] },
      ],
    })
    expect(project.items[0]).toMatchObject({ x: 0, z: 2, width: 4, yaw: -90 })
    expect(project.items[1]).toMatchObject({ x: 0, z: 5, width: 4, depth: 2 })
  })
  it('rejects geometry outside the site and malformed segments', () => {
    const base = { name: 'План', area: { width: 10, depth: 10 } }
    expect(() => buildPlan({ ...base, shapes: [{ role: 'wall', line: [0, 0, 0, 0] }] })).toThrow(/довжин/)
    expect(() => buildPlan({ ...base, shapes: [{ role: 'roof', rect: [4, 0, 3, 2] }] })).toThrow(/межі/)
  })
  it('keeps the demonstration editable and readable as version 1 project JSON', () => {
    expect(parseProject(JSON.stringify(demoProject))).toEqual(demoProject)
    expect(demoProject.items).toHaveLength(demoBlueprint.shapes.length)
    expect(demoProject.items.map(item => item.role)).toEqual(expect.arrayContaining(['wall', 'roof', 'lawn']))
  })
  it('keeps clear glazing passable to a sightline while a wall blocks it', () => {
    const camera = { ...demoProject.cameras[0], x: 0, z: 2, height: 1.5, yaw: 0, tilt: 0 }
    const scene = (role: 'wall' | 'window') => buildPlan({
      name: 'Тест', area: { width: 10, depth: 10 },
      shapes: [{ role, line: [-2, 0, 2, 0], height: 2.6, elevation: 0 }],
    }).items
    expect(inspectPoint(camera, new Vector3(0, 1.5, -2), scene('window'))).toBe(true)
    expect(inspectPoint(camera, new Vector3(0, 1.5, -2), scene('wall'))).toBe(false)
  })
})
