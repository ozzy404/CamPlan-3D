import { itemKind, MAX_OBJECTS, planRole, projectSchema, type PlanRole, type Project } from './project'

type Quad = [number, number, number, number]
type ShapeBase = { role: PlanRole; name?: string; height?: number; elevation?: number; thickness?: number; color?: string }
export type Shape = ShapeBase & ({ line: Quad; rect?: never } | { rect: Quad; line?: never })
export type Blueprint = { name: string; area: Project['area']; shapes: Shape[] }

const materials: Record<PlanRole, [string, number, string, number?]> = {
  wall: ['Стіна', 2.8, '#ddd4c2', 0.21], door: ['Двері', 2.15, '#805339', 0.10],
  window: ['Вікно', 1.30, '#80a8af', 0.13], fence: ['Огорожа', 1.30, '#6d6456', 0.14],
  post: ['Опора', 2.8, '#4c5651', 0.19], roof: ['Дах', 0.25, '#3c4949'],
  floor: ['Підлога', 0.08, '#c0a783'], paving: ['Мощення', 0.05, '#b1a69a'],
  lawn: ['Газон', 0.05, '#78915e'], hedge: ['Живопліт', 0.85, '#496942', 0.68],
  tree: ['Дерево', 3.4, '#668447'], object: ['Об’єкт', 0.75, '#8a785f'],
  gable: ['Скатний дах', 2.2, '#303746'],
  deck: ['Дерев’яний настил', 0.12, '#a6794f'], pool: ['Басейн', 0.24, '#16767f'],
  pergola: ['Пергола', 2.65, '#846146'], conifer: ['Хвойне дерево', 2.25, '#46613b'],
  flowers: ['Квітник', 0.62, '#b292ab'], lamp: ['Світильник', 0.57, '#36302a'],
  greenhouse: ['Теплиця', 2.38, '#60706a'], car: ['Автомобіль', 1.42, '#a5adba'],
  sofa: ['Диван', 0.85, '#6b7765'], bed: ['Ліжко', 0.74, '#bca98c'],
  table: ['Стіл', 0.76, '#a06a43'], brazier: ['Вогнище', 0.43, '#7f675b'],
  lounge: ['Шезлонг', 0.62, '#ccc7b7'], gate: ['Ворота', 1.45, '#384047', 0.13],
  umbrella: ['Парасоля', 2.24, '#ddcfba'],
}

export function planLabel(role: PlanRole) { return materials[role][0] }
export const isSurface = (role?: PlanRole) => role === 'floor' || role === 'paving' || role === 'lawn' || role === 'deck'
export const isTransparentToAnalysis = (role?: PlanRole) => isSurface(role) ||
  role === 'window' || role === 'pool' || role === 'greenhouse' || role === 'pergola' || role === 'umbrella'

export function buildPlan(blueprint: Blueprint): Project {
  if (!blueprint.shapes.length) throw new Error('У плані немає геометрії CamPlan.')
  if (blueprint.shapes.length > MAX_OBJECTS) throw new Error(`У плані може бути не більше ${MAX_OBJECTS} елементів.`)
  const items = blueprint.shapes.map((shape, i) => {
    const [label, defaultHeight, color, thickness] = materials[shape.role]
    let x: number, z: number, width: number, depth: number, yaw = 0
    if (shape.line) {
      const [x1, z1, x2, z2] = shape.line
      if (!thickness) throw new Error(`Елемент «${label}» потрібно задати прямокутником.`)
      x = (x1 + x2) / 2
      z = (z1 + z2) / 2
      width = Math.hypot(x2 - x1, z2 - z1)
      if (width < 0.05) throw new Error(`Лінія «${shape.name ?? label}» має замалу довжину.`)
      depth = shape.thickness ?? thickness
      yaw = z2 === z1 && x2 > x1 ? 0 : -Math.atan2(z2 - z1, x2 - x1) * 180 / Math.PI
    } else {
      const [left, top, w, d] = shape.rect
      x = left + w / 2
      z = top + d / 2
      width = w
      depth = d
    }
    const angle = yaw * Math.PI / 180
    const dx = Math.abs(Math.cos(angle)) * width / 2 + Math.abs(Math.sin(angle)) * depth / 2
    const dz = Math.abs(Math.sin(angle)) * width / 2 + Math.abs(Math.cos(angle)) * depth / 2
    if (Math.abs(x) + dx > blueprint.area.width / 2 + 0.001 || Math.abs(z) + dz > blueprint.area.depth / 2 + 0.001) {
      throw new Error(`«${shape.name ?? label}» виходить за межі ділянки.`)
    }
    const kind = itemKind.safeParse(shape.role)
    return { id: `plan-${i + 1}`, name: shape.name?.trim() || `${label} ${i + 1}`, role: shape.role,
      kind: kind.success ? kind.data : 'box', color: shape.color ?? color,
      x, z, y: shape.elevation ?? (['roof', 'gable'].includes(shape.role) ? 2.8 : shape.role === 'window' ? 0.85 : 0),
      width, depth, height: shape.height ?? defaultHeight, yaw }
  })
  const result = projectSchema.safeParse({ version: 1, name: blueprint.name, area: blueprint.area, items, cameras: [] })
  if (!result.success) throw new Error('Перевір розмір ділянки (2–40 м), габарити та висоти елементів плану.')
  return result.data
}

type Source = { name: string; content: string }
type Decoded = { name: string; bounds: Quad; scale: number; shapes: Shape[] }
const layers: Record<string, PlanRole> = {
  walls: 'wall', doors: 'door', windows: 'window', fences: 'fence', posts: 'post', roofs: 'roof',
  floors: 'floor', paving: 'paving', lawn: 'lawn', hedges: 'hedge', trees: 'tree', objects: 'object',
  pools: 'pool', decks: 'deck', gables: 'gable', pergolas: 'pergola', conifers: 'conifer',
  flowers: 'flowers', lamps: 'lamp', greenhouses: 'greenhouse', cars: 'car', gates: 'gate',
}
export function objectGroup(role?: PlanRole) {
  if (!role) return 'other'
  return ['fence', 'paving', 'lawn', 'hedge', 'tree', 'post', 'deck', 'pool', 'pergola', 'conifer',
    'flowers', 'lamp', 'greenhouse', 'car', 'brazier', 'lounge', 'gate', 'umbrella'].includes(role) ? 'site' : 'building'
}
const numberAttr = (node: Element, name: string, fallback?: number) => {
  const raw = node.getAttribute(name)
  if (raw === null && fallback !== undefined) return fallback
  if (raw === null || !/^[+-]?(?:[0-9]+\.?[0-9]*|\.[0-9]+)(?:e[+-]?[0-9]+)?$/i.test(raw.trim())) {
    throw new Error(`Атрибут ${name} має бути числом без суфікса одиниці.`)
  }
  return Number(raw)
}

function decode({ name, content }: Source): Decoded {
  if (/<!(?:doctype|entity)/i.test(content)) throw new Error('SVG має бути без декларацій DTD.')
  const root = new DOMParser().parseFromString(content, 'image/svg+xml').documentElement
  if (root.localName !== 'svg' || root.namespaceURI !== 'http://www.w3.org/2000/svg') throw new Error('Потрібен коректний файл SVG.')
  const bounds = root.getAttribute('viewBox')?.trim().split(/[\s,]+/).map(Number)
  if (!bounds || bounds.length !== 4 || !bounds.every(Number.isFinite) || bounds[2] <= 0 || bounds[3] <= 0) {
    throw new Error('У SVG потрібний viewBox із межами всієї ділянки.')
  }
  const scale = numberAttr(root, 'data-meters-per-unit', 1)
  if (!(scale > 0 && Number.isFinite(scale))) throw new Error('Масштаб SVG має бути більшим за нуль.')
  const centerX = bounds[0] + bounds[2] / 2, centerZ = bounds[1] + bounds[3] / 2
  const shapes: Shape[] = []
  function visit(node: Element, inherited?: PlanRole, transformed = false) {
    const explicit = node.getAttribute('data-camplan')
    const layer = node.getAttribute('id')?.toLowerCase()
    const role = explicit ? planRole.safeParse(explicit) : undefined
    if (role && !role.success) throw new Error(`Невідома роль плану «${explicit}».`)
    const active = role?.data ?? (layer ? layers[layer] : undefined) ?? inherited
    const hasTransform = transformed || node.hasAttribute('transform')
    if (node.localName === 'g' || node === root) {
      for (const child of node.children) visit(child, active, hasTransform)
      return
    }
    if (!active || ['title', 'desc', 'metadata', 'defs'].includes(node.localName)) return
    if (hasTransform) throw new Error('Застосуй трансформації до координат фігур перед імпортом. SVG transform не підтримується.')
    const common: ShapeBase = { role: active, name: node.getAttribute('data-name')?.slice(0, 70) || undefined }
    for (const key of ['height', 'elevation', 'thickness'] as const) {
      if (node.hasAttribute(`data-${key}`)) common[key] = numberAttr(node, `data-${key}`)
    }
    if (node.hasAttribute('data-color')) common.color = node.getAttribute('data-color')!
    if (node.localName === 'rect') shapes.push({ ...common, rect: [
      (numberAttr(node, 'x', 0) - centerX) * scale, (numberAttr(node, 'y', 0) - centerZ) * scale,
      numberAttr(node, 'width') * scale, numberAttr(node, 'height') * scale,
    ] })
    else if (node.localName === 'line') shapes.push({ ...common, line: [
      (numberAttr(node, 'x1', 0) - centerX) * scale, (numberAttr(node, 'y1', 0) - centerZ) * scale,
      (numberAttr(node, 'x2', 0) - centerX) * scale, (numberAttr(node, 'y2', 0) - centerZ) * scale,
    ] })
    else throw new Error(`У шарі «${active}» підтримуються прямокутники (rect) та лінії (line).`)
  }
  visit(root)
  if (!shapes.length) throw new Error(`У файлі «${name}» немає розпізнаних шарів. Спробуй зразок CamPlan.`)
  return { name: root.getAttribute('data-name')?.trim().slice(0, 70) || name.replace(/\.svg$/i, '').slice(0, 70), bounds: bounds as Quad, scale, shapes }
}

export function importBlueprint(sources: Source[]) {
  if (sources.length < 1 || sources.length > 2) throw new Error('Вибери один спільний SVG або два узгоджені файли SVG.')
  const [main, second] = sources.map(decode)
  if (second && (main.scale !== second.scale || main.bounds.some((value, i) => value !== second.bounds[i]))) {
    throw new Error('У двох SVG мають збігатися всі чотири координати viewBox і масштаб data-meters-per-unit.')
  }
  return buildPlan({ name: main.name || 'Імпортований план',
    area: { width: main.bounds[2] * main.scale, depth: main.bounds[3] * main.scale },
    shapes: [...main.shapes, ...(second?.shapes ?? [])] })
}

export function blueprintSvg(plan: Blueprint, group?: 'site' | 'building') {
  const escape = (text: string) => text.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[c]!)
  const shapes = plan.shapes.filter(shape => !group || objectGroup(shape.role) === group)
  const elements = shapes.map(shape => {
    const attrs = `data-camplan="${shape.role}"` + (shape.name ? ` data-name="${escape(shape.name)}"` : '') +
      (['height', 'elevation', 'thickness', 'color'] as const).map(key => shape[key] === undefined ? '' : ` data-${key}="${shape[key]}"`).join('')
    const fill = shape.color ?? materials[shape.role][2]
    if (shape.line) {
      const [x1, y1, x2, y2] = shape.line
      return `  <line ${attrs} x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${fill}" stroke-width="${shape.thickness ?? materials[shape.role][3] ?? 0.12}"/>`
    }
    const [x, y, width, height] = shape.rect
    return `  <rect ${attrs} x="${x}" y="${y}" width="${width}" height="${height}" fill="${fill}"/>`
  })
  const { width, depth } = plan.area
  // Roof remains in the import geometry while the 2D template shows the rooms below.
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width * 24}" height="${depth * 24}" viewBox="${-width / 2} ${-depth / 2} ${width} ${depth}" data-meters-per-unit="1" data-name="${escape(plan.name)}">\n` +
    [`  <rect x="${-width / 2}" y="${-depth / 2}" width="${width}" height="${depth}" fill="#e8e6dc"/>`,
      ...elements.map(element => /data-camplan="(?:roof|gable)"/.test(element) ? element.replace('/>', ' opacity="0.14"/>') : element)].join('\n') +
    '\n</svg>\n'
}
