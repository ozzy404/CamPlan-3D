import { useEffect, useRef, useState } from 'react'
import { ArrowDownToLine, ArrowUpFromLine, Layers3, X } from 'lucide-react'
import { blueprintSvg, importBlueprint } from './blueprint'
import { demoBlueprint } from './demo'
import type { Project } from './project'

const template = blueprintSvg(demoBlueprint)
const templateImage = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(template)

function downloadSvg(content: string, name: string) {
  const url = URL.createObjectURL(new Blob([content], { type: 'image/svg+xml' }))
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1500)
}

export function PlanImport({ close, apply }: { close: () => void; apply: (project: Project) => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const pending = useRef(0)
  const [names, setNames] = useState<string[]>([])
  const [project, setProject] = useState<Project>()
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  useEffect(() => {
    dialog.current?.showModal()
    return () => { pending.current++ }
  }, [])

  async function inspect(files: File[]) {
    const request = ++pending.current
    setNames(files.map(file => file.name))
    setError('')
    setProject(undefined)
    setLoading(true)
    try {
      if (files.length > 2) throw new Error('Обери щонайбільше два файли SVG.')
      if (files.some(file => file.size > 2_000_000 || !/\.svg$/i.test(file.name))) {
        throw new Error('Потрібні файли SVG до 2 МБ кожен.')
      }
      const sources = await Promise.all(files.map(async file => ({ name: file.name, content: await file.text() })))
      const next = importBlueprint(sources)
      if (pending.current === request) setProject(next)
    } catch (failure) {
      if (pending.current === request) setError(failure instanceof Error ? failure.message : 'Не вдалося прочитати план.')
    } finally {
      if (pending.current === request) setLoading(false)
    }
  }

  return <dialog className="plan-dialog" ref={dialog} aria-labelledby="import-title" onClose={close}>
    <div className="dialog-head"><span className="selection-icon"><Layers3 /></span>
      <h2 id="import-title">Імпорт плану</h2><button className="icon-btn" aria-label="Закрити імпорт" onClick={close}><X /></button></div>
    <div className="import-body">
      <div className="import-inputs">
        <p>Вибери спільний SVG або одночасно два файли, ділянку та будинок. Для двох файлів початок координат і масштаб мають збігатися.</p>
        <input hidden ref={input} type="file" accept=".svg,image/svg+xml" multiple
          onChange={event => {
            const files = Array.from(event.target.files ?? [])
            event.target.value = ''
            if (files.length) void inspect(files)
          }} />
        <button className="upload-zone" onClick={() => input.current?.click()}
          onDragOver={event => event.preventDefault()}
          onDrop={event => { event.preventDefault(); void inspect(Array.from(event.dataTransfer.files)) }}>
          <ArrowUpFromLine /><strong>Вибрати файли SVG</strong><span>Або перетягни їх сюди</span>
        </button>
        {names.length > 0 && <p className="import-files">{names.join(' · ')}</p>}
        {loading && <p role="status">Читаю креслення…</p>}
        {error && <p className="import-error" role="alert">{error}</p>}
        {project && <p role="status" className="import-ok">{project.area.width} × {project.area.depth} м · {project.items.length} елементів готові до побудови.</p>}
      </div>
      <figure className="import-example"><img src={templateImage} alt="Зразок векторного плану будинку й двору" />
        <figcaption>Зразок плану CamPlan</figcaption>
        <div><button className="secondary" onClick={() => downloadSvg(template, 'CamPlan-Plan.svg')}><ArrowDownToLine /> Спільний SVG</button>
          <button className="secondary" onClick={() => downloadSvg(blueprintSvg(demoBlueprint, 'site'), 'CamPlan-Site.svg')}>Ділянка</button>
          <button className="secondary" onClick={() => downloadSvg(blueprintSvg(demoBlueprint, 'building'), 'CamPlan-Building.svg')}>Будинок</button></div>
      </figure>
    </div>
    <div className="dialog-footer"><small>CamPlan читає лінії й прямокутники з розмічених шарів SVG.</small>
      <button className="primary" disabled={!project || loading}
        onClick={() => { if (project) apply(project) }}>Побудувати сцену</button></div>
  </dialog>
}
