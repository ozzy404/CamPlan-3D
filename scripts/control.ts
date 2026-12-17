import { parseProject, type Camera, type Obstacle } from '../src/project'
import { sampleArea, sliceHeights } from '../src/coverage'
import { demoProject } from '../src/demo'
import fixture from '../examples/control-site.json'

const site = parseProject(JSON.stringify(fixture))
const [first] = site.cameras
const shortWall = [{ ...site.items[0], width: 2 }]

function measure(name: string, cameras: Camera[], items: Obstacle[], step = 0.5, area = site.area, levels = [0.15]) {
  const result = sampleArea(area, cameras, items, step, levels)
  return {
    name, step, visible: result.visibleCount, total: result.cells.length,
    covered: result.covered, blind: result.blind, percent: result.percent,
  }
}

const cases = [
  measure('Без камер', [], site.items),
  measure('Одна камера, без стіни', [first], []),
  measure('Одна камера, стіна 4 м', [first], site.items),
  measure('Дві камери, стіна 4 м', site.cameras, site.items),
  measure('Дві камери, без стіни', site.cameras, []),
  measure('Одна камера, стіна 2 м', [first], shortWall),
  measure('Дві камери, стіна 2 м', site.cameras, shortWall),
  measure('Одна камера, стіна 2 м', [first], shortWall, 0.25),
  measure('Одна камера, стіна 2 м', [first], shortWall, 0.125),
  measure('Дві камери, стіна 4 м', site.cameras, site.items, 0.125),
  ...(['ground', 'upper', 'multi'] as const).map(slice =>
    measure('Садиба ' + slice, demoProject.cameras, demoProject.items, 0.5, demoProject.area, sliceHeights(slice))),
]

console.table(cases)
