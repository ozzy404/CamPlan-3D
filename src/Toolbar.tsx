import { useEffect, useRef, type ReactNode } from 'react'
import {
  Aperture, ArrowDownToLine, Box, Camera, Check, ChevronDown, DoorOpen, Expand, Fence, FilePlus2,
  FileText, Focus, FolderOpen, House, Map, MapPinned, Moon, Move3D, Plus, RotateCcw, ScanLine,
  Settings2, Square, Sun, Undo2, Video, X,
} from 'lucide-react'
import type { Kind, Project } from './project'
import type { Lighting, SceneMode } from './Scene'

export type Tool = 'select' | 'camera' | 'move' | 'room' | Exclude<Kind, 'model'>
export type View = 'plan' | 'feed' | 'coverage'

function Menu({ name, label, children, align, accent }: {
  name: string; label: ReactNode; children: ReactNode; align?: 'right'; accent?: boolean
}) {
  const ref = useRef<HTMLDetailsElement>(null)
  useEffect(() => {
    const closeOutside = (event: Event) => {
      if (ref.current?.open && !ref.current.contains(event.target as Node)) ref.current.open = false
    }
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || !ref.current?.open) return
      ref.current.open = false
      ref.current.querySelector('summary')?.focus()
    }
    document.addEventListener('pointerdown', closeOutside)
    document.addEventListener('focusin', closeOutside)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', closeOutside)
      document.removeEventListener('focusin', closeOutside)
      document.removeEventListener('keydown', escape)
    }
  }, [])
  return <details className={`menu ${align ?? ''} ${accent ? 'accent' : ''}`} ref={ref}>
    <summary aria-label={name} title={name}>{label}<ChevronDown /></summary>
    <div className="dropdown" onClick={event => {
      if ((event.target as Element).closest('button') && ref.current) ref.current.open = false
    }}>{children}</div>
  </details>
}

type HeaderProps = {
  project: Project; view: View; changeView: (view: View) => void
  canUndo: boolean; undo: () => void
  settings: () => void; create: () => void; open: () => void; importPlan: () => void
  demo: () => void; example: () => void; report: () => void; save: () => void
}

export function Header(props: HeaderProps) {
  const { project, view, changeView } = props
  return <header className="app-header">
    <div className="identity">
      <div className="brand"><Aperture aria-hidden="true" /><span>CamPlan <b>3D</b></span></div>
      <Menu name="Меню проєкту" label={<span className="project-name">{project.name}</span>}>
        <button onClick={props.settings}><Settings2 />Назва та розміри ділянки</button>
        <button onClick={props.create}><FilePlus2 />Новий проєкт</button>
        <button onClick={props.open}><FolderOpen />Відкрити JSON</button>
        <button onClick={props.importPlan}><Map />Імпорт плану SVG</button>
        <hr />
        <div className="menu-title">Приклади</div>
        <button onClick={props.demo}><House />Будинок із подвір’ям</button>
        <button onClick={props.example}><ScanLine />Приклад 4 × 4 м</button>
        <div className="menu-note">Без автозбереження. Зберігай у JSON.</div>
      </Menu>
    </div>
    <nav className="tabs" aria-label="Режими роботи">
      <button aria-pressed={view === 'plan'} onClick={() => changeView('plan')}><Box />Сцена</button>
      <button aria-pressed={view === 'feed'} disabled={!project.cameras.length}
        title={project.cameras.length ? 'Огляд із камер' : 'Спочатку додай камеру в сцену'}
        onClick={() => changeView('feed')}><Video />Камери</button>
      <button aria-pressed={view === 'coverage'} onClick={() => changeView('coverage')}><ScanLine />Покриття</button>
    </nav>
    <div className="actions">
      <button className="icon-btn" disabled={!props.canUndo} onClick={props.undo} aria-label="Скасувати останню зміну" title="Скасувати зміну (Ctrl+Z)"><Undo2 /></button>
      <button className="quiet report-btn" aria-label="Звіт" title="Звіт" onClick={props.report}><FileText /><span>Звіт</span></button>
      <button className="primary" aria-label="Зберегти JSON" title="Зберегти проєкт у JSON" onClick={props.save}><ArrowDownToLine /><span>Зберегти</span></button>
    </div>
  </header>
}

const additions = [
  ['camera', Camera, 'Камера'], ['wall', Square, 'Стіна'], ['room', House, 'Кімната'],
  ['door', DoorOpen, 'Двері'], ['fence', Fence, 'Огорожа'], ['box', Box, 'Перешкода'], ['post', MapPinned, 'Опора'],
] as const
const viewpoints = [
  ['exterior', House, 'Зовні'], ['interior', DoorOpen, 'Без даху'], ['top', Map, 'Згори'],
] as const

type ToolProps = {
  tool: Tool; prepare: (tool: Tool) => void; importModel: () => void
  mode: SceneMode; setMode: (mode: SceneMode) => void
  lighting: Lighting; switchLight: () => void; cones: boolean; switchCones: () => void
  reset: () => void; fullScreen: () => void
}

export function SceneTools(props: ToolProps) {
  const { tool, mode, lighting } = props
  const current = viewpoints.find(([key]) => key === mode)!
  const Icon = current[1]
  return <div className="scene-tools">
    {tool === 'select' ? <Menu name="Додати" label={<><Plus />Додати</>} accent>
      {additions.map(([id, AddIcon, label]) =>
        <button key={id} onClick={() => props.prepare(id)}><AddIcon />{label}</button>)}
      <hr />
      <button onClick={props.importModel}><Move3D />Модель GLB</button>
    </Menu> : <div className="placement" role="status">
      <span>{tool === 'move' ? 'Вкажи нове положення' : tool === 'camera'
        ? 'Натисни на поверхню для встановлення камери' : 'Вкажи місце у сцені'}</span>
      <button className="icon-btn" onClick={() => props.prepare('select')} aria-label="Скасувати розміщення" title="Скасувати (Esc)"><X /></button>
    </div>}
    <Menu name="Ракурс і вигляд" align="right" label={<><Icon />{current[2]}</>}>
      {viewpoints.map(([key, ViewIcon, label]) =>
        <button key={key} onClick={() => props.setMode(key)}><ViewIcon />{label}{mode === key && <Check className="tick" />}</button>)}
      <hr />
      <button onClick={props.switchLight}>{lighting === 'dusk' ? <Sun /> : <Moon />}{lighting === 'dusk' ? 'Денне світло' : 'Вечірнє світло'}</button>
      <button onClick={props.switchCones}><Focus />Сектор вибраної камери{props.cones && <Check className="tick" />}</button>
      <button onClick={props.reset}><RotateCcw />Початковий ракурс</button>
      {document.fullscreenEnabled && <button onClick={props.fullScreen}><Expand />{document.fullscreenElement ? 'Вийти з повного екрана' : 'Повний екран'}</button>}
    </Menu>
  </div>
}
