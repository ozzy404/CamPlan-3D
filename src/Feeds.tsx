import { CameraFeed, type Lighting } from './Scene'
import { cameraAngles, type Camera, type Project } from './project'
import { enclosingObstacle } from './coverage'
import { formatAngle } from './format'

function Feed({ project, camera, lighting }: { project: Project; camera: Camera; lighting: Lighting }) {
  const angles = cameraAngles(camera)
  const inside = enclosingObstacle(camera, project.items)
  return <section className="feed">
    <div className="feed-body">
      {inside ? <p className="empty">{camera.name} · Об’єктив усередині габаритів об’єкта «{inside.name}». Перемісти камеру в режимі «Сцена».</p> :
      <div className="feed-fit" style={{ '--aspect': angles.aspect } as React.CSSProperties}>
        <CameraFeed project={project} camera={camera} lighting={lighting} />
        <div className="feed-label"><i style={{ backgroundColor: camera.color }} />{camera.name}</div>
      </div>}
    </div>
    <div className="feed-info">
      <span>{camera.width} × {camera.pixelsY} px</span>
      {camera.range !== undefined && <span>Межа моделі {camera.range} м</span>}
      <span>H {formatAngle(angles.horizontal)}° · V {formatAngle(angles.vertical)}°</span>
    </div>
  </section>
}

export function Feeds({ project, cameras, lighting }: { project: Project; cameras: Camera[]; lighting: Lighting }) {
  return <div className={`feeds count-${cameras.length}`}>
    {cameras.map(camera => <Feed key={camera.id} project={project} camera={camera} lighting={lighting} />)}
    {!cameras.length && <p className="empty">Вибери камеру для перегляду.</p>}
  </div>
}
