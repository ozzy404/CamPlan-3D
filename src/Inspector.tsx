import { useState, type ReactNode } from 'react'
import { ChevronDown, Move, Trash2 } from 'lucide-react'
import { cameraAngles, itemLabels, type Camera, type Obstacle, type Project } from './project'
import { planLabel } from './blueprint'
import { enclosingObstacle } from './coverage'
import { formatAngle } from './format'

type NumberFieldProps = {
  label: string; value: number; update: (value: number) => void
  min: number; max: number; unit: string; integer?: boolean
}

function Numeric({ label, value, update, min, max, unit, integer }: NumberFieldProps) {
  const [draft, setDraft] = useState<string>()
  const initial = String(Number(value.toFixed(4))).replace('.', ',')
  function finish() {
    if (draft === undefined) return
    setDraft(undefined)
    const number = Number(draft.replace(',', '.'))
    if (!draft.trim() || !Number.isFinite(number)) return
    const next = Math.max(min, Math.min(max, integer ? Math.round(number) : number))
    if (next !== value) update(next)
  }
  return <label className="field">
    <span>{label}</span>
    <span className="field-control">
      <input aria-label={label} inputMode={integer ? 'numeric' : 'decimal'} value={draft ?? initial}
        onChange={event => setDraft(event.target.value)} onBlur={finish}
        onKeyDown={event => {
          if (event.key === 'Enter') event.currentTarget.blur()
          if (event.key === 'Escape') setDraft(undefined)
        }} />
      <span className="unit">{unit}</span>
    </span>
  </label>
}

function NameEditor({ name, update, label }: { name: string; update: (value: string) => void; label: string }) {
  return <label className="field"><span>{label}</span>
    <input key={name} defaultValue={name} maxLength={70} aria-label={label}
      onBlur={event => {
        const next = event.target.value.trim() || name
        event.target.value = next
        if (next !== name) update(next)
      }}
      onKeyDown={event => {
        if (event.key === 'Escape') event.currentTarget.value = name
        if (event.key === 'Enter' || event.key === 'Escape') event.currentTarget.blur()
      }} />
  </label>
}

function Details({ title, children }: { title: string; children: ReactNode }) {
  return <details className="advanced"><summary>{title}<ChevronDown /></summary>{children}</details>
}

type Actions = { move: () => void; remove: () => void }

function EditActions({ move, remove, label }: Actions & { label: string }) {
  return <div className="edit-actions">
    <button className="secondary" onClick={move}><Move />Перемістити</button>
    <button className="quiet danger" aria-label={label} title={label} onClick={remove}><Trash2 />Видалити</button>
  </div>
}

const sizes = [[640, 480], [1280, 720], [1920, 1080], [2560, 1440], [3840, 2160]]

export function CameraEditor({ camera, items, change, move, remove }: Actions & {
  camera: Camera; items: Obstacle[]; change: (patch: Partial<Camera>) => void
}) {
  const angles = cameraAngles(camera)
  const inside = enclosingObstacle(camera, items)
  const size = sizes.findIndex(([x, y]) => x === camera.width && y === camera.pixelsY)
  const [custom, setCustom] = useState(false)
  return <section className="properties">
    <h2>Параметри камери</h2>
    {inside && <p className="mount-warning" role="alert">Об’єктив усередині габаритів об’єкта «{inside.name}». Перемісти камеру на зовнішню поверхню.</p>}
    <div className="fields">
      <Numeric label="Висота" value={camera.height} min={0.05} max={30} unit="м" update={height => change({ height })} />
      <Numeric label="Кут огляду" value={camera.fov} min={8} max={150} unit="°" update={fov => change({ fov })} />
      <Numeric label="Поворот" value={camera.yaw} min={-180} max={180} unit="°" update={yaw => change({ yaw })} />
      <Numeric label="Нахил униз" value={camera.tilt} min={-80} max={89} unit="°" update={tilt => change({ tilt })} />
    </div>
    <label className="field"><span>Як задано кут</span>
      <select aria-label="Як задано кут" value={camera.axis}
        onChange={event => change({ axis: event.target.value as Camera['axis'] })}>
        <option value="horizontal">По горизонталі</option>
        <option value="vertical">По вертикалі</option>
        <option value="diagonal">По діагоналі</option>
      </select>
    </label>
    <p className="hint">Кадр {formatAngle(angles.horizontal)}° по горизонталі, {formatAngle(angles.vertical)}° по вертикалі.</p>
    <label className="field"><span>Роздільна здатність</span>
      <select aria-label="Роздільна здатність" value={custom ? -1 : size}
        onChange={event => {
          const index = Number(event.target.value)
          setCustom(index < 0)
          if (index >= 0) change({ width: sizes[index][0], pixelsY: sizes[index][1] })
        }}>
        {sizes.map(([w, h], index) => <option key={w} value={index}>{w} × {h} px</option>)}
        <option value={-1}>Власний розмір</option>
      </select>
    </label>
    {(custom || size < 0) && <div className="fields">
      <Numeric label="Ширина кадру" value={camera.width} min={160} max={3840} integer unit="px" update={width => change({ width })} />
      <Numeric label="Висота кадру" value={camera.pixelsY} min={120} max={2160} integer unit="px" update={pixelsY => change({ pixelsY })} />
    </div>}
    <Details title={camera.range === undefined ? 'Додаткові параметри' : 'Додаткові параметри · межа ' + camera.range + ' м'}>
      <label className="check-row">
        <input type="checkbox" checked={camera.range !== undefined}
          onChange={event => change({ range: event.target.checked ? 8 : undefined })} />
        Обмежити глибину моделі
      </label>
      {camera.range !== undefined &&
        <Numeric label="Межа глибини" value={camera.range} min={1} max={80} unit="м" update={range => change({ range })} />}
      <p className="hint">Лише для дослідів. Дальність ІЧ-підсвічування задавати тут не потрібно.</p>
      <NameEditor name={camera.name} label="Назва камери" update={name => change({ name })} />
      <div className="fields">
        <Numeric label="X" value={camera.x} min={-100} max={100} unit="м" update={x => change({ x })} />
        <Numeric label="Z" value={camera.z} min={-100} max={100} unit="м" update={z => change({ z })} />
      </div>
    </Details>
    <EditActions move={move} remove={remove} label="Видалити камеру" />
  </section>
}

export function ItemEditor({ item, change, move, remove }: Actions & {
  item: Obstacle; change: (patch: Partial<Obstacle>) => void
}) {
  return <section className="properties">
    <h2>{item.role ? planLabel(item.role) : itemLabels[item.kind]}</h2>
    <NameEditor name={item.name} label="Назва об’єкта" update={name => change({ name })} />
    <div className="fields">
      <Numeric label="Ширина" value={item.width} min={0.05} max={80} unit="м" update={width => change({ width })} />
      <Numeric label="Висота" value={item.height} min={0.05} max={30} unit="м" update={height => change({ height })} />
      <Numeric label="Товщина" value={item.depth} min={0.05} max={80} unit="м" update={depth => change({ depth })} />
      <Numeric label="Поворот" value={item.yaw} min={-180} max={180} unit="°" update={yaw => change({ yaw })} />
    </div>
    <div className="fields triple">
      <Numeric label="X" value={item.x} min={-100} max={100} unit="м" update={x => change({ x })} />
      <Numeric label="Y" value={item.y} min={0} max={30} unit="м" update={y => change({ y })} />
      <Numeric label="Z" value={item.z} min={-100} max={100} unit="м" update={z => change({ z })} />
    </div>
    <EditActions move={move} remove={remove} label="Видалити об’єкт" />
  </section>
}

export function ProjectEditor({ project, change }: { project: Project; change: (patch: Partial<Project>) => void }) {
  return <section className="properties">
    <h2>Ділянка</h2>
    <NameEditor name={project.name} label="Назва проєкту" update={name => change({ name })} />
    <div className="fields">
      <Numeric label="Ширина ділянки" value={project.area.width} min={2} max={40} unit="м"
        update={width => change({ area: { ...project.area, width } })} />
      <Numeric label="Глибина ділянки" value={project.area.depth} min={2} max={40} unit="м"
        update={depth => change({ area: { ...project.area, depth } })} />
    </div>
    <p className="hint">Кожна сторона від 2 до 40 м. Зміна меж зберігає координати камер і об’єктів.</p>
  </section>
}

export function CameraList({ cameras, current, select }: {
  cameras: Camera[]; current?: string; select: (id: string) => void
}) {
  return <div className="camera-list" role="group" aria-label="Вибір камери">
    {cameras.map((camera, index) =>
      <button key={camera.id} className="camera-row" aria-pressed={current === camera.id}
        aria-label={camera.name} onClick={() => select(camera.id)}>
        <span className="number" style={{ color: camera.color }}>{index + 1}</span>
        <span className="row-label">{camera.name}</span>
        <span className="meta">{formatAngle(cameraAngles(camera).horizontal)}°</span>
      </button>)}
  </div>
}
