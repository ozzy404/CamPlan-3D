import { Component, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { FileText, X } from 'lucide-react'
import { MathUtils } from 'three'
import {
  coverageInputs, isRoof, makeCamera, makeObstacle, MAX_CAMERAS, MAX_OBJECTS, parseProject, room,
  type Camera, type Obstacle, type Project,
} from './project'
import { Plan, type Lighting, type Placement, type SceneMode } from './Scene'
import { CameraEditor, CameraList, ItemEditor, ProjectEditor } from './Inspector'
import { Header, SceneTools, type Tool, type View } from './Toolbar'
import { Analysis } from './Analysis'
import { CoverageMap } from './CoverageMap'
import { Feeds } from './Feeds'
import { format } from './format'
import { importModel } from './models'
import { sampleArea, sliceHeights } from './coverage'
import { Report } from './Report'
import { demoProject } from './demo'
import { PlanImport } from './PlanImport'
import { objectGroup } from './blueprint'
import example from '../examples/control-site.json'
import './styles.css'

const control = parseProject(JSON.stringify(example))
const maxBytes = 36_000_000
const objectGroups = [['building', 'Будинок'], ['site', 'Ділянка'], ['other', 'Інші об’єкти']] as const

function saveJson(project: Project) {
  const blob = new Blob([JSON.stringify(project, null, 2)], { type: 'application/json' })
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = `CamPlan - ${project.name.replace(/[<>:"/\\|?*]/g, '_')}.json`
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1500)
}

class ViewBoundary extends Component<{ children: ReactNode }, { error: boolean }> {
  state = { error: false }
  static getDerivedStateFromError() { return { error: true } }
  render() {
    return this.state.error
      ? <p className="empty">Для сцени потрібен WebGL 2. Карту покриття та звіт можна відкрити окремо.</p>
      : this.props.children
  }
}

type Snapshot = { project: Project; selected?: string; view: View; sceneMode: SceneMode; lighting: Lighting; cones: boolean }

function App() {
  const [project, setProject] = useState<Project>(demoProject)
  const [selected, setSelected] = useState<string | undefined>(() => project.cameras[0]?.id)
  const [view, setView] = useState<View>('plan')
  const [tool, setTool] = useState<Tool>('select')
  const [sceneMode, setSceneMode] = useState<SceneMode>('exterior')
  const [reset, setReset] = useState(0)
  const [cones, setCones] = useState(false)
  const [lighting, setLighting] = useState<Lighting>('dusk')
  const [message, setMessage] = useState('')
  const [showReport, setShowReport] = useState(false)
  const [showImport, setShowImport] = useState(false)
  const [multiIds, setMultiIds] = useState<string[]>()
  const history = useRef<Snapshot[]>([])
  const operation = useRef(0)
  const viewport = useRef<HTMLDivElement>(null)
  const reportDialog = useRef<HTMLDialogElement>(null)
  const jsonInput = useRef<HTMLInputElement>(null)
  const modelInput = useRef<HTMLInputElement>(null)
  const camera = project.cameras.find(cam => cam.id === selected)
  const item = project.items.find(entry => entry.id === selected)
  const feeds = multiIds ? project.cameras.filter(cam => multiIds.includes(cam.id)) : camera ? [camera] : []
  const needsResult = view === 'coverage' || showReport
  const result = useMemo(() => {
    if (!needsResult) return
    const { items, cameras } = coverageInputs(project)
    return sampleArea(project.area, cameras, items, undefined, sliceHeights(project.slice))
  }, [needsResult, project])

  useEffect(() => {
    if (!message) return
    const timer = setTimeout(() => setMessage(''), 3300)
    return () => clearTimeout(timer)
  }, [message])
  useEffect(() => {
    if (showReport) reportDialog.current?.showModal()
  }, [showReport])

  function commit(next: Project) {
    operation.current++
    history.current = [...history.current.slice(-19), { project, selected, view, sceneMode, lighting, cones }]
    setProject(next)
    setMessage('')
  }

  function undo() {
    const previous = history.current.pop()
    if (!previous) return
    operation.current++
    setProject(previous.project)
    setSelected(previous.selected)
    setView(previous.view)
    setSceneMode(previous.sceneMode)
    setLighting(previous.lighting)
    setCones(previous.cones)
    setTool('select')
    setMultiIds(undefined)
    setMessage('')
  }

  useEffect(() => {
    function handle(event: KeyboardEvent) {
      if (showImport || showReport) return
      if (event.key === 'Escape') setTool('select')
      if (event.target instanceof HTMLInputElement || event.target instanceof HTMLSelectElement) return
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z' && !event.shiftKey) {
        event.preventDefault()
        undo()
      }
    }
    window.addEventListener('keydown', handle)
    return () => window.removeEventListener('keydown', handle)
  }, [showImport, showReport])

  function choose(id?: string) {
    setSelected(id)
    setTool('select')
    const entry = project.items.find(candidate => candidate.id === id)
    if (isRoof(entry?.role)) setSceneMode('exterior')
  }

  function changeView(next: View) {
    if (next === 'feed' && !camera) {
      if (!project.cameras.length) return
      setSelected(project.cameras[0].id)
    }
    if (next !== 'feed') setMultiIds(undefined)
    setTool('select')
    setMessage('')
    setView(next)
  }

  function openFeed(id: string) {
    choose(id)
    setMultiIds(undefined)
    setView('feed')
  }

  function updateCamera(id: string, patch: Partial<Camera>) {
    commit({ ...project, cameras: project.cameras.map(cam => cam.id === id ? { ...cam, ...patch } : cam) })
  }
  function updateItem(patch: Partial<Obstacle>) {
    commit({ ...project, items: project.items.map(entry => entry.id === selected ? { ...entry, ...patch } : entry) })
  }
  function remove() {
    const cameras = project.cameras.filter(entry => entry.id !== selected)
    commit({ ...project, items: project.items.filter(entry => entry.id !== selected), cameras })
    choose(cameras[0]?.id)
    if (!cameras.length) changeView('plan')
  }
  function load(next: Project, nextView: View = 'plan') {
    commit(next)
    choose(next.cameras[0]?.id)
    setMultiIds(undefined)
    setView(nextView)
    setSceneMode('exterior')
    setLighting(next === demoProject ? 'dusk' : 'day')
    setCones(false)
    setReset(version => version + 1)
  }
  function prepare(next: Tool) {
    changeView('plan')
    setTool(next)
  }

  function place({ point, normal }: Placement) {
    const round = (number: number) => Math.round(number * 100) / 100
    const coordinate = (n: number) => MathUtils.clamp(round(n), -100, 100)
    const location = { x: coordinate(point.x), z: coordinate(point.z) }
    const wall = normal && Math.abs(normal.y) < 0.5
    const ceiling = normal && normal.y < -0.5
    const offset = normal?.clone().multiplyScalar(0.27)
    const position = offset && point.y > 0.25
      ? { x: coordinate(point.x + offset.x), z: coordinate(point.z + offset.z),
        height: MathUtils.clamp(round(point.y + offset.y), 0.05, 30) }
      : { ...location, height: tool === 'move' && camera ? camera.height : 2.6 }
    const angles = wall ? { yaw: Math.round(MathUtils.radToDeg(Math.atan2(normal.x, -normal.z))) }
      : ceiling ? { tilt: 65 } : {}

    if (tool === 'move') {
      if (camera) updateCamera(camera.id, { ...position, ...angles })
      if (item) updateItem(location)
    } else if (tool === 'camera') {
      if (project.cameras.length >= MAX_CAMERAS) {
        setMessage(`У проєкті може бути до ${MAX_CAMERAS} камер.`)
        setTool('select')
        return
      }
      let index = 1
      while (project.cameras.some(cam => cam.name === `Камера ${index}`)) index++
      const yaw = Math.round(MathUtils.radToDeg(Math.atan2(-location.x, location.z)))
      const next = { ...makeCamera(index), ...position, yaw, ...angles }
      commit({ ...project, cameras: [...project.cameras, next] })
      choose(next.id)
    } else if (tool !== 'select') {
      const index = project.items.length + 1
      const additions = tool === 'room' ? room(index, project.area).map(part => ({
        ...part, x: coordinate(part.x + location.x), z: coordinate(part.z + location.z),
      })) : [{ ...makeObstacle(tool, index), ...location }]
      if (project.items.length + additions.length > MAX_OBJECTS) {
        setMessage(`У проєкті може бути до ${MAX_OBJECTS} об’єктів.`)
        setTool('select')
        return
      }
      commit({ ...project, items: [...project.items, ...additions] })
      choose(additions[0].id)
    }
    setTool('select')
  }

  async function openProjectFile(file?: File) {
    if (!file) return
    const request = ++operation.current
    try {
      if (file.size > maxBytes) throw new Error('Завеликий файл')
      const next = parseProject(await file.text())
      if (operation.current === request) load(next)
    } catch {
      if (operation.current === request) setMessage('Перевір формат JSON і розмір файлу проєкту (до 36 МБ).')
    }
  }
  async function openModelFile(file?: File) {
    if (!file) return
    if (project.items.length >= MAX_OBJECTS) {
      setMessage(`У проєкті може бути до ${MAX_OBJECTS} об’єктів.`)
      return
    }
    const request = ++operation.current
    try {
      const model = await importModel(file)
      if (request !== operation.current) return
      const next = { ...project, items: [...project.items, model] }
      if (new Blob([JSON.stringify(next, null, 2)]).size > maxBytes) {
        setMessage('Ця модель перевищить ліміт файлу проєкту у 36 МБ.')
        return
      }
      commit(next)
      choose(model.id)
      setView('plan')
    } catch (error) {
      if (request === operation.current) setMessage(error instanceof Error ? error.message : 'Не вдалося відкрити модель GLB.')
    }
  }

  function toggleMulti(id: string) {
    if (!multiIds) return
    if (multiIds.includes(id)) setMultiIds(multiIds.filter(current => current !== id))
    else if (multiIds.length < 4) setMultiIds([...multiIds, id])
    else setMessage('Можна переглядати до чотирьох камер одночасно.')
  }
  function fullScreen() {
    if (document.fullscreenElement) void document.exitFullscreen()
    else void viewport.current?.requestFullscreen().catch(() => setMessage('Повний екран недоступний у цьому вікні.'))
  }

  return <>
    <main className="app">
      <Header project={project} view={view} changeView={changeView}
        canUndo={history.current.length > 0} undo={undo} report={() => setShowReport(true)} save={() => saveJson(project)}
        settings={() => { changeView('plan'); choose() }}
        create={() => load({ version: 1, name: 'Новий проєкт', slice: 'multi', area: { width: 16, depth: 12 }, items: [], cameras: [] })}
        open={() => jsonInput.current?.click()} importPlan={() => setShowImport(true)}
        demo={() => load(demoProject)} example={() => load(control, 'coverage')} />
      <input type="file" accept=".json,application/json" ref={jsonInput} hidden onChange={event => {
        const file = event.target.files?.[0]
        event.target.value = ''
        void openProjectFile(file)
      }} />
      <input type="file" accept=".glb,model/gltf-binary" ref={modelInput} hidden onChange={event => {
        const file = event.target.files?.[0]
        event.target.value = ''
        void openModelFile(file)
      }} />
      <div className="workspace">
        <div ref={viewport} className={`viewport ${view} ${tool === 'select' ? '' : 'placing'}`}>
          {view === 'plan' && <>
            <SceneTools mode={sceneMode} setMode={setSceneMode} tool={tool} prepare={prepare}
              lighting={lighting} switchLight={() => setLighting(lighting === 'dusk' ? 'day' : 'dusk')}
              cones={cones} switchCones={() => setCones(!cones)} reset={() => setReset(value => value + 1)}
              importModel={() => modelInput.current?.click()} fullScreen={fullScreen} />
            <div className="scene-view"><ViewBoundary key={reset}>
              <Plan project={project} selected={selected} select={choose} place={tool === 'select' ? undefined : place}
                mode={sceneMode} cones={cones} open={openFeed} lighting={lighting} />
            </ViewBoundary></div>
            <div className="scene-footer">
              <span>{format(project.area.width)} × {format(project.area.depth)} м</span>
              <span>Ліва кнопка — обертання · Колесо — масштаб · Права — зсув</span>
            </div>
          </>}
          {view === 'feed' && <ViewBoundary><Feeds project={project} cameras={feeds} lighting={lighting} /></ViewBoundary>}
          {view === 'coverage' && result && <>
            <div className="map-heading"><strong>{project.name}</strong>
              <span>{format(project.area.width)} × {format(project.area.depth)} м · {format(project.area.width * project.area.depth)} м²</span>
            </div>
            <CoverageMap project={project} result={result} />
            <div className="map-key">
              <span><i />Видно</span><span><i className="blind" />Сліпа зона</span>
              {project.items.length > 0 && <span><i className="solid" />{project.useObstacles === false ? 'Перешкоди вимкнено' : 'Контури об’єктів'}</span>}
            </div>
          </>}
        </div>
        {view === 'coverage' && result ? <Analysis project={project} selected={selected} result={result}
          change={patch => commit({ ...project, ...patch })} apply={cam => { updateCamera(cam.id, cam); choose(cam.id) }} />
        : <aside className="inspector" aria-label="Налаштування">
          <section className="picker">
            <div className="heading-line">
              <h2>Камери <span>{project.cameras.length}</span></h2>
              {view === 'feed' && camera && project.cameras.length > 1 && <label className="multi-toggle">
                <input type="checkbox" checked={!!multiIds} onChange={event => {
                  const ids = [camera.id, ...project.cameras.filter(cam => cam !== camera).map(cam => cam.id)]
                  setMultiIds(event.target.checked ? ids.slice(0, 4) : undefined)
                }} />Кілька одразу
              </label>}
            </div>
            {multiIds ? <div className="multi-choice">
              {project.cameras.map((cam, index) =>
                <label key={cam.id} className="check-row">
                  <input type="checkbox" aria-label={cam.name} checked={multiIds.includes(cam.id)} onChange={() => toggleMulti(cam.id)} />
                  <span className="number" style={{ color: cam.color }}>{index + 1}</span>
                  <span className="row-label">{cam.name}</span>
                </label>)}
              <p className="hint">Вибрано {feeds.length} із 4 можливих.</p>
            </div> : <CameraList cameras={project.cameras} current={selected} select={choose} />}
            {!project.cameras.length && <p className="hint">Натисни «Додати», вибери «Камера» й познач місце у сцені.</p>}
            {view === 'plan' && project.items.length > 0 && <label className="object-selector">
              <select aria-label="Об’єкти сцени" value={item?.id ?? ''} onChange={event => choose(event.target.value || undefined)}>
                <option value="">Об’єкти сцени ({project.items.length})</option>
                {objectGroups.map(([key, label]) => {
                  const items = project.items.filter(entry => objectGroup(entry.role) === key)
                  return items.length > 0 && <optgroup key={key} label={label}>
                    {items.map(entry => <option key={entry.id} value={entry.id}>{entry.name}</option>)}
                  </optgroup>
                })}
              </select>
            </label>}
          </section>
          {!multiIds && (camera
            ? <CameraEditor key={camera.id} camera={camera} items={project.items} change={patch => updateCamera(camera.id, patch)}
              move={() => prepare('move')} remove={remove} />
            : item
              ? <ItemEditor key={item.id} item={item} change={updateItem} move={() => prepare('move')} remove={remove} />
              : <ProjectEditor project={project} change={patch => commit({ ...project, ...patch })} />)}
        </aside>}
      </div>
      {showImport && <PlanImport close={() => setShowImport(false)} apply={next => { load(next); setShowImport(false) }} />}
      {message && <div className="toast" role="status">{message}</div>}
      {showReport && result && <dialog ref={reportDialog} className="report-modal" aria-label="Звіт проєкту" onClose={() => setShowReport(false)}>
        <div className="report-actions"><strong>Звіт проєкту</strong>
          <button className="primary" onClick={() => window.print()}><FileText />Друк / Зберегти PDF</button>
          <button className="icon-btn" title="Закрити звіт" aria-label="Закрити звіт" onClick={() => reportDialog.current?.close()}><X /></button>
        </div>
        <Report project={project} result={result} />
      </dialog>}
    </main>
    {showReport && result && <div className="print-only"><Report project={project} result={result} /></div>}
  </>
}

createRoot(document.getElementById('root')!).render(<App />)
