import { useId, useState, type MouseEvent } from 'react'
import { isTransparentToAnalysis } from './blueprint'
import { Vector3 } from 'three'
import { inspectPoint, sliceHeights, type Coverage } from './coverage'
import { format } from './format'
import { coverageInputs, isRoof, type Project } from './project'

const round = (n: number) => Number(n.toFixed(4))

// The analysed area stays fixed even if a camera is mounted outside its bounds.
function mapBounds(project: Project) {
  const { width, depth } = project.area
  const x = project.cameras.map(cam => cam.x)
  const z = project.cameras.map(cam => cam.z)
  const left = Math.min(-width / 2, ...x)
  const right = Math.max(width / 2, ...x)
  const top = Math.min(-depth / 2, ...z)
  const bottom = Math.max(depth / 2, ...z)
  const radius = Math.max(right - left, bottom - top) * 0.026
  const pad = radius * 2.6
  return {
    radius,
    viewBox: [left - pad, top - pad, right - left + pad * 2, bottom - top + pad * 2].join(' '),
  }
}

export function CoverageMap({ project, result, print = false }: {
  project: Project; result: Coverage; print?: boolean
}) {
  const clipId = useId()
  const [picked, setPicked] = useState<{ source: Project; x: number; z: number; summary: string }>()
  const spot = picked?.source === project ? picked : undefined
  const { width, depth } = project.area
  const { radius, viewBox } = mapBounds(project)
  const { dx, dz, cells } = result
  const border = Math.min(dx, dz) * (cells.length > 400 ? 0.022 : 0.055)
  const outline = print ? '#3e4b55' : '#bdc8d5'
  const ink = print ? '#233344' : '#0d1a26'
  const edge = print ? '#ffffff' : '#17212d'
  const area = <rect x={-width / 2} y={-depth / 2} width={width} height={depth} />
  const paths = ['', '']
  for (const { x, z, visible } of cells) {
    const left = round(x - (dx - border) / 2)
    const top = round(z - (dz - border) / 2)
    paths[Number(visible)] += `M${left} ${top}h${round(dx - border)}v${round(dz - border)}h-${round(dx - border)}Z`
  }
  const obstacles = project.items.filter(item => !isRoof(item.role) && !isTransparentToAnalysis(item.role))
  function inspect(event: MouseEvent<SVGSVGElement>) {
    const transform = event.currentTarget.getScreenCTM()
    if (!transform) return
    const p = new DOMPoint(event.clientX, event.clientY).matrixTransform(transform.inverse())
    const col = Math.floor((p.x + width / 2) / dx), row = Math.floor((p.y + depth / 2) / dz)
    if (col < 0 || row < 0 || col >= result.columns || row >= result.rows) {
      setPicked(undefined)
      return
    }
    const { x, z } = cells[row * result.columns + col]
    const active = coverageInputs(project)
    const notes = sliceHeights(project.slice).map(y => {
      const point = new Vector3(x, y, z)
      const ids = active.cameras.filter(cam => inspectPoint(cam, point, active.items))
        .map(cam => project.cameras.indexOf(cam) + 1)
      return format(y) + ' м — ' + (ids.length ? 'кам. ' + ids.join(', ') : 'не видно')
    })
    setPicked({ source: project, x, z, summary: notes.join('   ·   ') })
  }
  return <><svg onClick={print ? undefined : inspect} className="coverage-map" viewBox={viewBox} role="img"
    aria-label={`Карта покриття. Видно ${result.visibleCount} із ${cells.length} клітинок`}>
    <defs><clipPath id={clipId}>{area}</clipPath></defs>
    <g fill={edge} stroke={outline} strokeWidth={border * 1.6}>{area}</g>
    <path fill={print ? '#f5b8aa' : '#bb686a'} d={paths[0]} />
    <path fill={print ? '#79d4c3' : '#53bfa8'} d={paths[1]} />
    <g clipPath={`url(#${clipId})`} fill={ink} stroke={ink} strokeWidth={Math.min(dx, dz) * 0.06}
      opacity={project.useObstacles === false ? 0.14 : 0.78}>
      {obstacles.map(item => <rect key={item.id}
        fillOpacity={item.kind === 'wall' || item.kind === 'door' || item.kind === 'fence' ? 0.75 : 0.08}
        x={-item.width / 2} y={-item.depth / 2} width={item.width} height={item.depth}
        transform={`translate(${item.x} ${item.z}) rotate(${-item.yaw})`} />)}
    </g>
    {project.cameras.map((cam, index) => {
      const enabled = cam.includeInCoverage !== false
      const color = enabled ? cam.color : print ? '#d9dddf' : '#89929e'
      return <g key={cam.id} transform={`translate(${cam.x} ${cam.z}) scale(${radius})`}>
        <title>{cam.name}{enabled ? '' : ' (вимкнена для розрахунку)'}</title>
        <path d="M-.66 -.78 L0 -1.95 L.66 -.78 Z" fill={color} stroke={edge} strokeWidth=".14"
          transform={`rotate(${cam.yaw})`} />
        <circle r="1" stroke={color} strokeWidth=".17" fill={enabled ? '#14212c' : edge} />
        <text x="0" y=".35" textAnchor="middle" fill={enabled ? 'white' : outline}
          fontSize="1.03" fontFamily="Arial, sans-serif" fontWeight="700">{index + 1}</text>
      </g>
    })}
    {spot && <rect x={spot.x - dx / 2} y={spot.z - dz / 2} width={dx} height={dz}
      stroke="white" fill="#14212c" fillOpacity={0.25} strokeWidth={Math.min(dx, dz) * 0.12} />}
  </svg>
  {!print && <div className="point-info" role="status">
    {spot ? spot.summary : 'Натисни на клітинку, щоб дізнатися, які камери її бачать.'}
  </div>}</>
}
