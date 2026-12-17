import { useEffect, useRef, useState } from 'react'
import { ChevronDown, LocateFixed } from 'lucide-react'
import { COVERAGE_STEP, enclosingObstacle, sliceHeights, suggestCamera, type Coverage } from './coverage'
import { format } from './format'
import { coverageInputs, type Camera, type Project } from './project'

type SearchProps = {
  project: Project; selected?: string; apply: (cam: Camera) => void
}

function PositionSearch({ project, selected, apply }: SearchProps) {
  const { cameras } = coverageInputs(project)
  const [chosen, setChosen] = useState(selected)
  const target = cameras.find(cam => cam.id === chosen) ?? cameras[0]
  const [running, setRunning] = useState(false)
  const [search, setSearch] = useState<{ source: Project; result: ReturnType<typeof suggestCamera> }>()
  const proposal = search?.source === project && !running ? search.result : undefined
  useEffect(() => {
    if (!running) return
    if (!target) { setRunning(false); return }
    const timer = window.setTimeout(() => {
      const active = coverageInputs(project)
      const others = active.cameras.filter(cam => cam.id !== target.id)
      const result = suggestCamera(project.area, target, others, active.items, undefined, sliceHeights(project.slice))
      setSearch({ source: project, result })
      setRunning(false)
    }, 40)
    return () => window.clearTimeout(timer)
  }, [project, target, running])
  const details = useRef<HTMLDetailsElement>(null)
  useEffect(() => {
    if (proposal && details.current?.open) details.current.scrollIntoView({ block: 'nearest' })
  }, [proposal])
  if (!target) return null
  return <details className="advanced" ref={details} onToggle={event => {
    if (event.currentTarget.open) event.currentTarget.scrollIntoView({ block: 'nearest' })
  }}>
    <summary>Підбір ракурсу<ChevronDown /></summary>
    <label className="field"><span>Камера для повороту</span>
      <select aria-label="Камера для повороту" value={target.id}
        onChange={event => { setChosen(event.target.value); setRunning(false) }}>
        {cameras.map(cam => <option key={cam.id} value={cam.id}>{cam.name}</option>)}
      </select>
    </label>
    <p className="hint">Місце кріплення фіксоване. Поворот до 45°, зміна нахилу до 15°. Зберігаємо всі видимі клітинки цієї камери.</p>
    <button className="secondary wide" disabled={running} onClick={() => setRunning(true)}>
      <LocateFixed />{running ? 'Обчислення…' : 'Підібрати ракурс'}
    </button>
    {proposal && proposal.camera.id === target.id && <div className="proposal" role="status">
      {proposal.improvement > 0 ? <>
        <strong>Додатково {format(proposal.improvement)} м²</strong>
        {target.yaw !== proposal.camera.yaw && <p>Поворот {format(target.yaw)}° → {format(proposal.camera.yaw)}°</p>}
        {target.tilt !== proposal.camera.tilt && <p>Нахил {format(target.tilt)}° → {format(proposal.camera.tilt)}°</p>}
        <button className="primary wide" onClick={() => apply(proposal.camera)}>Застосувати</button>
      </> : <p>Жоден із перевірених ракурсів не додає площі без втрати видимих клітинок.</p>}
    </div>}
  </details>
}

export function Analysis({ project, result, selected, change, apply }: SearchProps & {
  result: Coverage; change: (patch: Partial<Project>) => void
}) {
  const total = result.cells.length
  const active = coverageInputs(project)
  const warnings = active.cameras.flatMap(cam => {
    const inside = enclosingObstacle(cam, active.items)
    return inside ? [cam.name + ' — об’єктив у габаритах «' + inside.name + '».'] : []
  })
  return <aside className="inspector analysis" aria-label="Розрахунок покриття">
    <section>
      <h2>Покриття ділянки</h2>
      <div className="result" aria-live="polite">
        <strong>{format(result.percent)} %</strong>
        <span>{result.visibleCount} із {total} клітинок</span>
      </div>
      <div className="ratio-bar" aria-hidden="true"><span style={{ width: `${result.percent}%` }} /></div>
      <div className="metric"><i />Видима площа<b>{format(result.covered)} м²</b></div>
      <div className="metric"><i className="blind" />Сліпі зони<b>{format(result.blind)} м²</b></div>
      <label className="field"><span>Висота перевірки</span>
        <select aria-label="Висота перевірки" value={project.slice ?? 'ground'}
          onChange={event => change({ slice: event.target.value as Project['slice'] })}>
          <option value="multi">Три рівні · 0,15 / 0,8 / 1,5 м</option>
          <option value="ground">Над землею · 0,15 м</option>
          <option value="upper">На висоті 1,5 м</option>
        </select>
      </label>
      <p className="hint">{project.slice === 'multi'
        ? 'Клітинку зараховано, якщо видно її центр хоча б на одному з трьох рівнів.'
        : 'Перевіряється центр клітинки на вибраній висоті.'} Сітка {result.columns} × {result.rows}, крок до {format(COVERAGE_STEP)} м.</p>
    </section>
    <section>
      <h2>Камери в розрахунку</h2>
      {warnings.length > 0 && <p className="mount-warning" role="alert">{warnings.join(' ')} Перевір кріплення у сцені.</p>}
      {!project.cameras.length && <p className="hint">Додай камеру в режимі «Сцена».</p>}
      {project.cameras.map((cam, index) =>
        <label key={cam.id} className="check-row">
          <input type="checkbox" aria-label={cam.name} checked={cam.includeInCoverage !== false}
            onChange={event => change({ cameras: project.cameras.map(camera =>
              camera.id === cam.id ? { ...camera, includeInCoverage: event.target.checked } : camera) })} />
          <span className="number" style={{ color: cam.color }}>{index + 1}</span>
          <span className="row-label">{cam.name}</span>
        </label>)}
      <label className="check-row obstacles">
        <input type="checkbox" checked={project.useObstacles !== false}
          onChange={event => change({ useObstacles: event.target.checked })} />
        Враховувати перешкоди
      </label>
      {project.cameras.some(cam => cam.includeInCoverage !== false && cam.range !== undefined) &&
        <p className="hint">Діє задана межа глибини. Змінити її можна в додаткових параметрах камери.</p>}
    </section>
    <PositionSearch project={project} selected={selected} apply={apply} />
  </aside>
}
