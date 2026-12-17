import { buildPlan, type Blueprint, type Shape } from './blueprint'
import { makeCamera, type PlanRole } from './project'

type Line = NonNullable<Shape['line']>
type Rect = NonNullable<Shape['rect']>
type Style = Pick<Shape, 'height' | 'elevation' | 'color' | 'thickness'>
const floor = 0.12
const eaves = 2.92
const stone = '#dcd0ab', oak = '#a07851'
const line = (role: PlanRole, name: string, coordinates: Line, style: Style = {}): Shape =>
  ({ ...style, role, name, line: coordinates })
const rect = (role: PlanRole, name: string, coordinates: Rect, style: Style = {}): Shape =>
  ({ ...style, role, name, rect: coordinates })
const wall = (name: string, coordinates: Line, color = stone, thickness = 0.26): Shape =>
  line('wall', name, coordinates, { elevation: floor, height: eaves - floor, color, thickness })

function opening(name: string, coordinates: Line, role: 'door' | 'window', color = stone): Shape[] {
  const sill = role === 'door' ? floor : 0.85, lintel = 2.33
  return [
    ...(sill > floor ? [line('wall', `${name} · підвіконня`, coordinates, { elevation: floor, height: sill - floor, color, thickness: 0.26 })] : []),
    line(role, name, coordinates, { elevation: sill, height: lintel - sill, color: role === 'door' ? '#a27453' : '#a2b8bc' }),
    line('wall', `${name} · перемичка`, coordinates, { elevation: lintel, height: eaves - lintel, color, thickness: 0.26 }),
  ]
}

const conifers: Shape[] = [
  ...Array.from({ length: 11 }, (_, i) => [-10.7 + 1.72 * i, -10.04, 1.40 + (i % 3) * 0.28]),
  ...Array.from({ length: 9 }, (_, i) => [-11.15, -8.55 + i * 2.03, 1.48 + (i % 3) * 0.17]),
  ...Array.from({ length: 8 }, (_, i) => [11.13, -7.7 + i * 2.22, 1.48 + (i % 4) * 0.16]),
].map(([x, z, height], i) => rect('conifer', `Хвойна посадка ${i + 1}`, [x - 0.48, z - 0.45, 0.96, 0.90],
  { height, color: i % 2 ? '#526e31' : '#3c5b32' }))

const flowerBeds: Shape[] = [
  [-9.56, -9.30], [-6.88, -9.40], [-7.23, -4.76], [0.20, -8.99], [1.50, -8.12], [3.17, -7.62],
  [10.21, -7.05], [9.92, -3.81], [-5.35, 4.51], [-2.98, 5.35], [3.3, 4.91], [4.41, 5.21],
  [5.31, 2.31], [8.9, 8.35], [4.39, 9.23], [-9.98, 8.68], [6.58, -5.91],
].map(([x, z], i) => rect('flowers', `Квітник ${i + 1}`, [x, z, 0.88 + (i % 3) * 0.17, 0.74],
  { height: 0.48 + (i % 3) * 0.13, color: ['#d5cead', '#c8a473', '#a27183'][i % 3] }))

const pathLights: Shape[] = [
  [-5.8, 8.45], [-5.8, 6.13], [-4.92, 5.59], [-2.22, 5.72], [-0.58, 7.9], [1.30, 9.06],
  [4.98, 5.48], [6.23, 4.47], [7.47, 1.21], [8.91, -1.47], [6.70, -4.34], [5.26, -6.07],
  [-10.42, -6.16], [-6.21, -5.66], [-9.92, -8.87], [-2.18, -7.81], [10.38, 7.9], [5.14, 8.7],
].map(([x, z], i) => rect('lamp', `Ліхтар доріжки ${i + 1}`, [x, z, 0.15, 0.15], { height: 0.46 }))

export const demoBlueprint: Blueprint = {
  name: 'Будинок із подвір’ям', area: { width: 24, depth: 22 },
  shapes: [
    rect('lawn', 'Трав’яна ділянка', [-11.82, -10.84, 23.64, 21.68], { color: '#6b883b' }),
    rect('paving', 'Брукований під’їзд', [-10.97, -2.18, 5.04, 12.80], { color: '#c9b6a6', elevation: 0.014 }),
    rect('paving', 'Доріжка до входу', [-1.03, 5.07, 1.72, 5.55], { color: '#dcc7b0', elevation: 0.014 }),
    rect('paving', 'Перед будинком', [-6.00, 4.39, 11.12, 1.58], { color: '#d6bea3', elevation: 0.021 }),
    rect('paving', 'Доріжка до тераси', [4.64, 4.28, 4.66, 1.27], { color: '#d6bea3', elevation: 0.014 }),
    rect('paving', 'Доріжка до саду', [8.22, -3.5, 1.02, 7.83], { color: '#d6bea3', elevation: 0.016 }),
    rect('paving', 'Підхід до гостьового будинку', [5.04, -6.2, 4.20, 1.18], { color: '#c8b49c', elevation: 0.024 }),
    rect('paving', 'Майданчик теплиці', [7.39, 5.55, 3.53, 3.50], { color: '#b5a390', elevation: 0.024 }),
    rect('paving', 'Майданчик вогнища', [8.15, -3.46, 2.93, 3.04], { color: '#c1a28c', elevation: 0.020 }),
    rect('deck', 'Настил басейну', [-10.85, -9.43, 8.91, 4.15], { color: '#c29567', elevation: 0.04, height: 0.15 }),
    rect('pool', 'Басейн', [-10.36, -9.03, 5.50, 3.36], { elevation: 0.03, height: 0.25 }),
    rect('lounge', 'Шезлонг 1', [-4.49, -8.65, 0.72, 1.87], { elevation: 0.19 }),
    rect('lounge', 'Шезлонг 2', [-3.38, -8.65, 0.72, 1.87], { elevation: 0.19, color: '#c5baa7' }),
    rect('umbrella', 'Парасоля біля басейну', [-4.62, -9.37, 2.53, 2.54], { elevation: 0.19 }),
    line('fence', 'Західна огорожа', [-11.63, 10.53, -11.63, -10.6], { color: '#59616b' }),
    line('fence', 'Північна огорожа', [11.63, -10.60, -11.63, -10.60], { color: '#59616b' }),
    line('fence', 'Східна огорожа', [11.63, -10.6, 11.63, 10.53], { color: '#59616b' }),
    line('fence', 'Фронтальна огорожа · ліворуч', [-11.63, 10.53, -10.85, 10.53], { color: '#59616b' }),
    line('gate', 'Автомобільні ворота', [-10.85, 10.53, -6.07, 10.53], { height: 1.29 }),
    line('fence', 'Фронтальна огорожа · центр', [-6.07, 10.53, -1.03, 10.53], { color: '#59616b' }),
    line('gate', 'Хвіртка', [-1.03, 10.53, 0.67, 10.53], { height: 1.31 }),
    line('fence', 'Фронтальна огорожа · праворуч', [0.67, 10.53, 11.63, 10.53], { color: '#59616b' }),
    ...conifers, ...flowerBeds,
    rect('tree', 'Клен біля басейну', [-1.77, -10.12, 3.50, 3.16], { height: 4.52, color: '#758745' }),
    rect('tree', 'Дерево біля в’їзду', [-11.25, 6.21, 2.13, 2.63], { height: 3.41, color: '#4c753e' }),
    rect('tree', 'Дерево біля теплиці', [8.71, 2.95, 2.07, 2.35], { height: 3.11, color: '#76863e' }),
    rect('tree', 'Клен саду', [8.97, -9.73, 2.39, 2.56], { height: 3.36, color: '#5f7e44' }),
    rect('greenhouse', 'Скляна теплиця', [8.34, 6.06, 2.13, 2.67], { elevation: 0.055 }),
    rect('flowers', 'Грядка біля теплиці', [7.52, 6.15, 0.56, 2.21], { color: '#b6bb77', height: 0.34 }),
    rect('brazier', 'Кам’яне вогнище', [9.29, -2.37, 0.75, 0.75], { elevation: 0.05 }),
    rect('object', 'Лавка біля вогнища', [8.49, -3.32, 1.84, 0.42], { height: 0.45, elevation: 0.06, color: '#9c7753' }),
    rect('deck', 'Тераса біля будинку', [4.86, -1.87, 3.31, 5.33], { elevation: 0.045 }),
    rect('pergola', 'Дерев’яна пергола', [5.03, -1.69, 3.06, 4.93], { elevation: 0.16 }),
    rect('table', 'Стіл під перголою', [5.39, 0.15, 2.19, 1.01], { elevation: 0.16, color: '#c28e62' }),
    rect('object', 'Лава на терасі', [5.4, 1.51, 2.02, 0.43], { elevation: 0.16, height: 0.43, color: '#9f765a' }),
    rect('pergola', 'Опори навісу', [-10.76, -1.65, 4.96, 5.0], { elevation: 0.055, height: 2.56 }),
    rect('roof', 'Навіс для автомобіля', [-10.91, -1.86, 5.24, 5.33], { elevation: 2.64, height: 0.14, color: '#475567' }),
    rect('car', 'Автомобіль', [-9.54, -0.50, 1.79, 4.01], { elevation: 0.06, color: '#90a0ac' }),
    rect('floor', 'Підлога будинку', [-5.72, -4.57, 10.69, 8.99], { elevation: 0, height: floor, color: '#d6ae84' }),
    rect('floor', 'Камінь кухні', [1.28, -4.43, 3.51, 4.56], { height: 0.05, elevation: 0.075, color: '#a9a99a' }),
    rect('deck', 'Ґанок', [-1.49, 4.41, 2.83, 1.04], { elevation: 0.054, height: 0.18 }),
    rect('paving', 'Сходинка ґанку', [-1.63, 5.40, 3.11, 0.34], { elevation: 0.032, height: 0.12, color: '#e2c9af' }),
    wall('Задній фасад', [-5.72, -4.57, 4.97, -4.57]),
    wall('Лівий фасад', [-5.72, -4.57, -5.72, 4.42]),
    wall('Правий фасад · задній край', [4.97, -4.57, 4.97, -3.32]),
    ...opening('Кухонне вікно', [4.97, -3.32, 4.97, -1.35], 'window'),
    wall('Правий фасад · центр', [4.97, -1.35, 4.97, 0.22]),
    ...opening('Двері на терасу', [4.97, 0.22, 4.97, 1.33], 'door'),
    wall('Правий фасад · передній край', [4.97, 1.33, 4.97, 4.42]),
    wall('Фасад · лівий край', [-5.72, 4.42, -4.93, 4.42]),
    ...opening('Вікно вітальні', [-4.93, 4.42, -2.27, 4.42], 'window'),
    wall('Стіна біля входу', [-2.27, 4.42, -0.64, 4.42], oak),
    ...opening('Вхідні двері', [-0.64, 4.42, 0.67, 4.42], 'door', oak),
    wall('Фасад · праворуч від входу', [0.67, 4.42, 1.74, 4.42]),
    ...opening('Вікно кабінету', [1.74, 4.42, 4.24, 4.42], 'window'),
    wall('Фасад · правий край', [4.24, 4.42, 4.97, 4.42]),
    wall('Перегородка спальні', [-5.72, -0.88, -2.7, -0.88], '#dbc8a6', 0.15),
    wall('Перегородка спальні · біля проходу', [-1.57, -0.88, 0.65, -0.88], '#dbc8a6', 0.15),
    wall('Межа кухні', [0.65, -4.57, 0.65, -0.89], '#dbc8a6', 0.15),
    wall('Стіна кабінету', [1.02, 1.60, 1.02, 4.42], '#dbc8a6', 0.15),
    wall('Межа кабінету біля дверей', [2.35, 1.6, 4.97, 1.6], '#dbc8a6', 0.15),
    rect('bed', 'Ліжко', [-4.50, -4.22, 1.96, 2.18], { elevation: floor, color: '#dbbfab' }),
    rect('object', 'Шафа спальні', [-5.42, -4.27, 0.64, 1.49], { elevation: floor, height: 2.12, color: '#c09a69' }),
    rect('sofa', 'Диван вітальні', [-5.37, -0.39, 3.10, 0.92], { elevation: floor, color: '#6f8372' }),
    rect('table', 'Журнальний столик', [-4.53, 1.09, 1.55, 0.76], { height: 0.44, elevation: floor }),
    rect('object', 'Кухонна робоча поверхня', [1.30, -4.26, 3.43, 0.63], { height: 0.88, elevation: floor, color: '#849086' }),
    rect('table', 'Кухонний острів', [2.12, -2.48, 1.95, 0.86], { height: 0.86, elevation: floor, color: '#a97c54' }),
    rect('table', 'Робочий стіл у кабінеті', [1.97, 3.06, 1.82, 0.68], { elevation: floor }),
    rect('gable', 'Скатний дах будинку', [-6.03, -4.87, 11.31, 9.65], { elevation: eaves, height: 2.21 }),
    rect('roof', 'Димар', [-1.00, -2.09, 0.43, 0.59], { elevation: 4.86, height: 0.72, color: '#847f76' }),
    rect('gable', 'Фронтон ґанку', [-1.65, 4.27, 3.07, 1.54], { elevation: 2.66, height: 0.69, color: '#283140' }),
    rect('post', 'Ліва опора ґанку', [-1.50, 5.17, 0.20, 0.19], { elevation: 0.21, height: 2.45, color: '#89603b' }),
    rect('post', 'Права опора ґанку', [1.09, 5.17, 0.20, 0.19], { elevation: 0.21, height: 2.45, color: '#89603b' }),
    rect('floor', 'Підлога гостьового будинку', [3.29, -9.63, 4.13, 3.1], { height: 0.12 }),
    line('wall', 'Північна стіна гостьового будинку', [3.29, -9.63, 7.42, -9.63], { height: 2.42, color: '#a88258' }),
    line('wall', 'Ліва стіна гостьового будинку', [3.29, -9.63, 3.29, -6.53], { height: 2.42, color: '#a88258' }),
    line('wall', 'Права стіна гостьового будинку', [7.42, -9.63, 7.42, -6.53], { height: 2.42, color: '#a88258' }),
    line('wall', 'Фасад гостьового будинку · ліва секція', [3.29, -6.53, 4.61, -6.53], { height: 2.42, color: '#a88258' }),
    line('door', 'Двері гостьового будинку', [4.61, -6.53, 5.55, -6.53], { height: 2.42, color: '#74503b' }),
    line('wall', 'Фасад гостьового будинку · права секція', [5.55, -6.53, 7.42, -6.53], { height: 2.42, color: '#a88258' }),
    rect('gable', 'Дах гостьового будинку', [3.03, -9.86, 4.66, 3.63], { elevation: 2.42, height: 1.28 }),
    ...pathLights,
    rect('lamp', 'Бра ліворуч від дверей', [-1.12, 4.53, 0.14, 0.14], { elevation: 1.71, height: 0.33 }),
    rect('lamp', 'Бра праворуч від дверей', [0.88, 4.53, 0.14, 0.14], { elevation: 1.71, height: 0.33 }),
    rect('lamp', 'Ліхтар гостьового будинку', [5.67, -6.44, 0.13, 0.14], { elevation: 1.73, height: 0.35 }),
    rect('lamp', 'Ліхтар над навісом', [-5.85, -0.31, 0.14, 0.18], { elevation: 1.96, height: 0.24 }),
    rect('post', 'Опора біля воріт', [-6.26, 8.68, 0.16, 0.16], { height: 2.71, color: '#5b5f5d' }),
  ],
}

export const demoProject = {
  ...buildPlan(demoBlueprint),
  slice: 'multi' as const,
  cameras: [
    { ...makeCamera(1), id: 'cam-entry', name: 'Вхід', x: 1.10, z: 5.58, height: 2.47, yaw: -153, tilt: 18, fov: 94 },
    { ...makeCamera(2), id: 'cam-living', name: 'Вітальня', x: 0.72, z: 3.98, height: 2.56, yaw: -42, tilt: 23, fov: 96 },
    { ...makeCamera(3), id: 'cam-yard', name: 'Подвір’я', x: -6.08, z: 8.69, height: 2.79, yaw: 19, tilt: 18, fov: 94 },
  ],
}
