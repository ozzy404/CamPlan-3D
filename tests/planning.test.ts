import { describe, expect, it } from 'vitest'
import { Vector3 } from 'three'
import { inspectPoint, sampleArea, suggestCamera } from '../src/coverage'
import { cameraAngles, makeCamera, parseProject } from '../src/project'
import { demoProject } from '../src/demo'

const cam = { ...makeCamera(1), x: 0, height: 2, z: 0, yaw: 0, tilt: 0, fov: 90, range: 15 }

describe('camera projection', () => {
  it('keeps the horizontal angle and recalculates vertical FOV from the frame proportions', () => {
    expect(cameraAngles(cam).vertical).toBeCloseTo(58.7155, 3)
    expect(cameraAngles({ ...cam, width: 1080, pixelsY: 1080 }).vertical).toBeCloseTo(90)
  })
  it('uses a diagonal lens angle and the diagonal of the frame', () => {
    const a = cameraAngles(cam)
    const b = cameraAngles({ ...cam, axis: 'diagonal', fov: a.diagonal })
    expect(b.horizontal).toBeCloseTo(90, 6)
    expect(b.vertical).toBeCloseTo(a.vertical, 6)
    expect(b.diagonal).toBeCloseTo(a.diagonal, 6)
  })

  it('supports a locked vertical angle', () => {
    expect(cameraAngles({ ...cam, fov: 60, axis: 'vertical' }).horizontal).toBeCloseTo(91.4928, 3)
  })
})

describe('coverage', () => {
  it('distinguishes an occluded point from an unobstructed point inside the frustum', () => {
    const wall = { x: 0, y: 0, z: -3, width: 2.5, height: 3, depth: 0.2, yaw: 25 }
    expect(inspectPoint(cam, new Vector3(0, 1.6, -6), [])).toBe(true)
    expect(inspectPoint(cam, new Vector3(0, 1.6, -6), [wall])).toBe(false)
    expect(inspectPoint(cam, new Vector3(0, 1.6, 6), [])).toBe(false)
  })
  it('uses the area of the entire sampling domain and returns a strict improvement or no change', () => {
    const area = { width: 4, depth: 6 }
    const bad = { ...cam, z: -2.9, tilt: 20 }
    const before = sampleArea(area, [bad], [], 0.5, 0.15)
    expect(before.covered + before.blind).toBeCloseTo(24)
    const suggestion = suggestCamera(area, bad, [], [], 0.5, 0.15)
    expect(suggestion.improvement).toBeGreaterThan(0)
    expect(sampleArea(area, [suggestion.camera], [], 0.5, 0.15).covered).toBeGreaterThan(before.covered)
  })
})

describe('project files', () => {
  it('round-trips every project field and rejects corrupt or ambiguous project files', () => {
    expect(parseProject(JSON.stringify(demoProject))).toEqual(demoProject)
    expect(() => parseProject(JSON.stringify({ ...demoProject, cameras: [cam, cam] }))).toThrow()
    expect(() => parseProject(JSON.stringify({ ...demoProject, cameras: [{ ...cam, width: -1 }] }))).toThrow()
  })
})
