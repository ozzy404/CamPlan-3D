import { cameraAngles, coverageInputs, type Project } from './project'
import { sliceHeights, COVERAGE_STEP, type Coverage } from './coverage'
import { CoverageMap } from './CoverageMap'
import { format, formatAngle } from './format'

export function Report({ project, result }: { project: Project; result: Coverage }) {
  const { width, depth } = project.area
  const included = coverageInputs(project).cameras.length
  return <article className="report">
    <header><strong>CamPlan 3D</strong><span>Схема розміщення камер</span></header>
    <h1>{project.name}</h1>
    <p>Ділянка {format(width)} × {format(depth)} м · Площа {format(width * depth)} м² · У розрахунку камер {included} з {project.cameras.length}</p>
    <div className="report-map">
      <CoverageMap project={project} result={result} print />
      <div>
        <h2>Покриття</h2>
        <strong>{format(result.percent)} %</strong>
        <p>{result.visibleCount} із {result.cells.length} клітинок</p>
        <p className="metric"><i />Видно {format(result.covered)} м²</p>
        <p className="metric"><i className="blind" />Сліпі зони {format(result.blind)} м²</p>
        <p>{project.useObstacles === false ? 'Перешкоди вимкнено' : 'З урахуванням перешкод'}</p>
      </div>
    </div>
    <h2>Параметри камер</h2>
    {project.cameras.length ? <div className="table-scroll">
      <table><thead><tr><th>№</th><th>Назва</th><th>X / Y / Z, м</th><th>Поворот / нахил</th>
        <th>Кути H × V</th><th>Кадр, px</th><th>Межа, м</th><th>У розрахунку</th></tr></thead>
        <tbody>{project.cameras.map((cam, index) => {
          const angles = cameraAngles(cam)
          return <tr key={cam.id}><td>{index + 1}</td><td>{cam.name}</td>
            <td>{[cam.x, cam.height, cam.z].map(format).join(' / ')}</td>
            <td>{formatAngle(cam.yaw)}° / {formatAngle(cam.tilt)}°</td>
            <td>{formatAngle(angles.horizontal)}° × {formatAngle(angles.vertical)}°</td>
            <td>{cam.width} × {cam.pixelsY}</td><td>{cam.range === undefined ? 'Немає' : format(cam.range)}</td>
            <td>{cam.includeInCoverage === false ? 'Ні' : 'Так'}</td></tr>
        })}</tbody>
      </table>
    </div> : <p>Камер у проєкті немає.</p>}
    <p className="report-note">Покриття оцінено за центрами клітинок на висоті {sliceHeights(project.slice).map(format).join(' / ')} м, із кроком до {format(COVERAGE_STEP)} м.
      Кожна клітинка врахована один раз, якщо її видно хоча б на одному вибраному рівні.
      Межа глибини діє, якщо її задано. Враховано всю площу прямокутника. Габарити об’єктів наближені. На схемі верх відповідає напряму −Z, правий бік — +X.</p>
  </article>
}
