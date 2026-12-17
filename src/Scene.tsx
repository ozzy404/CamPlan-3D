import { Component, Suspense, useLayoutEffect, useMemo, useRef, type ReactNode } from 'react'
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { Grid, Line, OrbitControls, useGLTF } from '@react-three/drei'
import { DoubleSide, MathUtils, PerspectiveCamera, Vector3 } from 'three'
import { cameraAngles, isRoof, NEAR_PLANE, orientation, type Camera, type Obstacle, type Project } from './project'
import { modelBounds } from './models'
import { Architecture } from './Architecture'
import { isSurface } from './blueprint'
import type { Lighting } from './EstateObjects'
export type { Lighting } from './EstateObjects'

export type Placement = { point: Vector3; normal?: Vector3 }
type Common = { project: Project; selected?: string; select?: (id: string) => void; place?: (location: Placement) => void }

function ImportedMesh({ item }: { item: Obstacle }) {
  const { scene } = useGLTF(item.glb!, false, false)
  const { copy, size, center, bottom } = useMemo(() => ({ copy: scene.clone(true), ...modelBounds(scene) }), [scene])
  return <group scale={[item.width / size.x, item.height / size.y, item.depth / size.z]}>
    <group position={[-center.x, -bottom, -center.z]}><primitive object={copy} /></group>
  </group>
}

class ModelBoundary extends Component<{ children: ReactNode; fallback: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() { return this.state.failed ? this.props.fallback : this.props.children }
}

function ElementMesh({ item, selected, select, place, lighting }: {
  item: Obstacle; selected: boolean; select?: (id: string) => void; place?: Common['place']; lighting: Lighting
}) {
  const click = (event: ThreeEvent<MouseEvent>) => {
    if (event.delta > 6 || (!select && !place)) return
    event.stopPropagation()
    if (!place) { select?.(item.id); return }
    const normal = event.face?.normal.clone().transformDirection(event.object.matrixWorld)
    const point = event.point.clone()
    if (isSurface(item.role)) point.y = 0
    place({ point, normal })
  }
  const box = <mesh castShadow receiveShadow position={[0, item.height / 2, 0]}>
    <boxGeometry args={[item.width, item.height, item.depth]} />
    <meshStandardMaterial color={item.color} roughness={0.78} />
  </mesh>
  return <group position={[item.x, item.y, item.z]} rotation-y={MathUtils.degToRad(item.yaw)} onClick={click}>
    {item.kind === 'model' ? <ModelBoundary key={item.glb} fallback={box}>
      <Suspense fallback={box}><ImportedMesh item={item} /></Suspense>
    </ModelBoundary> : item.role ? <Architecture item={item} lighting={lighting} /> : box}
    {item.kind === 'wall' && !item.role && <mesh position={[0, 0.045, 0]}>
      <boxGeometry args={[item.width, 0.09, item.depth + 0.03]} /><meshStandardMaterial color="#b9c8cf" />
    </mesh>}
    {item.kind === 'door' && <mesh position={[item.width * 0.3, item.height * 0.48, item.depth * 0.6]}>
      <boxGeometry args={[0.09, 0.025, 0.045]} /><meshStandardMaterial color="#e5d4a8" />
    </mesh>}
    {selected && <mesh position={[0, item.height / 2, 0]} raycast={() => null}>
      <boxGeometry args={[item.width + 0.04, item.height + 0.04, item.depth + 0.04]} />
      <meshBasicMaterial color="#ffb454" wireframe transparent opacity={0.8} />
    </mesh>}
  </group>
}

function CameraMarker({ camera, active, cone, open }: {
  camera: Camera; active: boolean; cone: boolean; open: () => void
}) {
  const { tanX, tanY } = cameraAngles(camera)
  const depth = Math.min(camera.range ?? Infinity, 3.0, 12 / tanX, 9 / tanY)
  const x = depth * tanX, y = depth * tanY
  const corners: [number, number, number][] = [[-x, -y, -depth], [x, -y, -depth], [x, y, -depth], [-x, y, -depth]]
  const points = new Float32Array(corners.flatMap((corner, i) => [0, 0, 0, ...corner, ...corners[(i + 1) % 4]]))
  return <group position={[camera.x, camera.height, camera.z]} quaternion={orientation(camera)}>
    <group onClick={e => { if (e.delta < 6) { e.stopPropagation(); open() } }}>
      <mesh position={[0, 0, 0.14]} castShadow>
        <boxGeometry args={[0.31, 0.23, 0.39]} />
        <meshStandardMaterial color={active ? camera.color : '#e4eff4'} roughness={0.5} />
      </mesh>
      <mesh rotation-x={Math.PI / 2}>
        <cylinderGeometry args={[0.115, 0.115, 0.16, 20]} />
        <meshStandardMaterial color="#17252e" roughness={0.4} />
      </mesh>
      <mesh rotation-x={Math.PI / 2} position={[0, 0, -0.082]}>
        <cylinderGeometry args={[0.073, 0.073, 0.008, 20]} />
        <meshBasicMaterial color={camera.color} />
      </mesh>
      <mesh visible={false} position={[0, 0, 0.1]}><boxGeometry args={[0.72, 0.64, 0.73]} /><meshBasicMaterial /></mesh>
    </group>
    {cone && <group>
      <mesh raycast={() => null}>
        <bufferGeometry><bufferAttribute attach="attributes-position" args={[points, 3]} /></bufferGeometry>
        <meshBasicMaterial color={camera.color} transparent opacity={active ? 0.13 : 0.055} depthWrite={false} side={DoubleSide} />
      </mesh>
      {corners.map((corner, i) => <Line key={i} points={[[0, 0, 0], corner, corners[(i + 1) % 4]]}
        color={camera.color} lineWidth={active ? 1.3 : 0.85} transparent opacity={active ? 0.62 : 0.31}
        raycast={() => null} />)}
    </group>}
  </group>
}

function Environment({ project, selected, select, place, plan = false, cutaway = false, lighting }: Common & {
  plan?: boolean; cutaway?: boolean; lighting: Lighting
}) {
  const { width, depth } = project.area
  const dusk = lighting === 'dusk'
  const lamps = dusk ? project.items.filter(item => item.role === 'lamp' && item.y > 0.4).slice(0, 4) : []
  const interiorLight = dusk ? project.items.filter(item => item.role === 'window').slice(0, 3) : []
  return <>
    <color attach="background" args={[dusk ? '#282933' : plan ? '#d4dbd1' : '#bdcfc9']} />
    <hemisphereLight args={dusk ? ['#b6bfdc', '#8f725f', 1.46] : ['#fff3db', '#6a786c', 2.0]} />
    <directionalLight castShadow={plan} position={[-11, 17, 8]} intensity={dusk ? 1.15 : 2.1}
      color={dusk ? '#c6cde4' : '#fff5dc'}
      shadow-mapSize={[2048, 2048]} shadow-camera-left={-26} shadow-camera-right={26}
      shadow-camera-top={26} shadow-camera-bottom={-26} shadow-normalBias={0.022} />
    {lamps.map(lamp => <pointLight key={lamp.id} position={[lamp.x, lamp.y + 0.14, lamp.z + 0.28]}
      color="#ffbb6c" intensity={17} decay={2} distance={6.2} />)}
    {interiorLight.map(window => <pointLight key={window.id}
      position={[window.x - Math.sin(MathUtils.degToRad(window.yaw)) * 0.5,
        window.y + window.height * 0.58, window.z - Math.cos(MathUtils.degToRad(window.yaw)) * 0.5]}
      color="#ffbc7a" intensity={12} decay={2} distance={5.6} />)}
    <mesh position={[0, -0.59, 0]} rotation-x={-Math.PI / 2} receiveShadow>
      <planeGeometry args={[220, 220]} /><meshStandardMaterial color={dusk ? '#45434a' : plan ? '#bcc6b8' : '#8d9d7a'} roughness={1} />
    </mesh>
    <mesh receiveShadow position={[0, -0.19, 0]} onClick={event => {
      if (!place || event.delta > 6) return
      event.stopPropagation()
      place({ point: event.point.clone().setY(0) })
    }}>
      <boxGeometry args={[width, 0.38, depth]} /><meshStandardMaterial color={dusk ? '#6b655f' : '#aca58d'} roughness={0.88} />
    </mesh>
    {plan && !dusk && <Grid args={[width, depth]} position={[0, 0.009, 0]} raycast={() => null}
      cellSize={1} cellThickness={0.28} cellColor="#a59e81" sectionSize={2} sectionColor="#d1ccae"
      sectionThickness={0.52} fadeDistance={160} fadeStrength={0.65} />}
    {plan && <Grid args={[60, 60]} position={[0, -0.57, 0]} raycast={() => null} cellSize={1} sectionSize={5}
      cellColor={dusk ? '#394150' : '#a3b2a3'} sectionColor={dusk ? '#414b60' : '#9ba99a'}
      cellThickness={0.36} sectionThickness={0.67}
      fadeDistance={50} fadeStrength={1.2} />}
    {project.items.filter(item => !cutaway || !isRoof(item.role)).map(item => <ElementMesh key={item.id} item={item} selected={selected === item.id}
      select={select} place={place} lighting={lighting} />)}
  </>
}

export type SceneMode = 'exterior' | 'interior' | 'top'

function PlanControls({ area, span, mode }: { area: Project['area']; span: number; mode: SceneMode }) {
  const camera = useThree(state => state.camera)
  const width = useThree(state => state.size.width)
  const height = useThree(state => state.size.height)
  const invalidate = useThree(state => state.invalidate)
  const controls = useRef<import('three-stdlib').OrbitControls>(null)
  useLayoutEffect(() => {
    if (!controls.current) return
    const narrow = height > 0 ? Math.max(1, Math.min(1.75, height / width * 1.06)) : 1
    controls.current.target.set(0, mode === 'exterior' ? Math.max(-0.65, 0.96 - span * 0.076) : 0, mode === 'interior' ? -area.depth * 0.10 : 0)
    if (mode === 'top') camera.position.set(0, span * 1.78 * narrow + 1, 0.02)
    else if (mode === 'interior') camera.position.set(span * 0.51 * narrow, span * 1.03 * narrow, span * 0.61 * narrow)
    else camera.position.set(span * -0.52 * narrow, span * 1.24 * narrow, span * 1.21 * narrow)
    controls.current.update()
    invalidate()
  }, [area.width, area.depth, span, camera, mode, width, height, invalidate])
  return <OrbitControls ref={controls} makeDefault enableDamping dampingFactor={0.14} minDistance={1.5}
    maxDistance={Math.max(90, span * 4)} maxPolarAngle={Math.PI * 0.49} />
}

// Keep buttons in the same React tree as the editor. Only their screen positions change on orbit.
function PinPositions({ cameras, layer }: {
  cameras: Camera[]; layer: React.RefObject<HTMLDivElement | null>
}) {
  const projected = useMemo(() => new Vector3(), [])
  useFrame(({ camera, size }) => {
    const buttons = layer.current?.children
    if (!buttons) return
    const placed: { x: number; y: number }[] = []
    cameras.forEach((cam, i) => {
      const button = buttons[i] as HTMLElement | undefined
      if (!button) return
      projected.set(cam.x, cam.height + 0.38, cam.z).project(camera)
      const x = (projected.x + 1) * size.width / 2
      let y = (1 - projected.y) * size.height / 2
      button.style.display = Math.abs(projected.z) > 1 || Math.abs(projected.x) > 1 || Math.abs(projected.y) > 1 ? 'none' : ''
      while (placed.some(p => Math.abs(x - p.x) < 30 && Math.abs(y - p.y) < 30)) y += 31
      placed.push({ x, y })
      button.style.left = x + 'px'
      button.style.top = y + 'px'
    })
  })
  return null
}

export function Plan({ project, selected, select, place, mode, cones, open, lighting }: Common & {
  mode: SceneMode; cones: boolean; open: (id: string) => void; lighting: Lighting
}) {
  const layer = useRef<HTMLDivElement>(null)
  const pins = place ? [] : project.cameras.filter(cam => project.cameras.length <= 8 || cam.id === selected)
  const span = Math.max(project.area.width, project.area.depth, ...project.cameras.map(cam => 2 * Math.max(Math.abs(cam.x), Math.abs(cam.z))))
  return <><Canvas shadows frameloop="demand" dpr={[1, 1.6]} camera={{ fov: 39, near: 0.05, far: Math.max(180, span * 6) }}
    aria-label="Тривимірний редактор" fallback={<p className="webgl-error">Для 3D потрібен браузер із WebGL 2.</p>}>
    <Environment project={project} selected={selected} select={select} place={place} plan cutaway={mode !== 'exterior'} lighting={lighting} />
    {project.cameras.map(camera => <group key={camera.id}>
      <CameraMarker camera={camera} active={camera.id === selected} cone={cones && camera.id === selected}
        open={() => { if (!place) open(camera.id) }} />
    </group>)}
    <PinPositions cameras={pins} layer={layer} />
    <PlanControls area={project.area} span={span} mode={mode} />
  </Canvas>
  <div className="pin-layer" ref={layer}>
    {pins.map(cam => <button key={cam.id} className="map-pin" style={{ borderColor: cam.color }}
      title={cam.name} aria-label={'Перегляд із камери «' + cam.name + '»'}
      onClick={() => open(cam.id)}>{project.cameras.indexOf(cam) + 1}</button>)}
  </div></>
}

function FeedProjection({ spec }: { spec: Camera }) {
  const camera = useThree(state => state.camera) as PerspectiveCamera
  const gl = useThree(state => state.gl)
  const invalidate = useThree(state => state.invalidate)
  const size = useThree(state => state.size)
  useLayoutEffect(() => {
    const { vertical, aspect } = cameraAngles(spec)
    camera.position.set(spec.x, spec.height, spec.z)
    camera.quaternion.copy(orientation(spec))
    camera.fov = vertical
    camera.aspect = aspect
    camera.near = NEAR_PLANE
    // The entire editable scene fits within this clipping plane.
    camera.far = spec.range ?? 512
    camera.updateProjectionMatrix()
    gl.setDrawingBufferSize(spec.width, spec.pixelsY, 1)
    invalidate()
  }, [spec, gl, camera, invalidate, size.width, size.height])
  return null
}

export function CameraFeed({ project, camera, lighting }: { project: Project; camera: Camera; lighting: Lighting }) {
  return <Canvas frameloop="demand" dpr={1} flat camera={{ manual: true, fov: 60 }}
    aria-label={`Симуляція: ${camera.name}`} fallback={<p className="webgl-error">WebGL 2 недоступний.</p>}>
    <Environment project={project} lighting={lighting} />
    <FeedProjection spec={camera} />
  </Canvas>
}
