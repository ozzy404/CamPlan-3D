import { useLayoutEffect, useMemo, useRef } from 'react'
import { AdditiveBlending, Color, DoubleSide, Object3D, Shape, type InstancedMesh } from 'three'
import { seeded, texture, type Surface } from './surfaces'
import type { Obstacle } from './project'

type Vec = [number, number, number]
export type Lighting = 'dusk' | 'day'

export function Solid({ position, size, color, surface, repeats, rotation, shadow = true }: {
  position: Vec; size: Vec; color: string; surface?: Surface; repeats?: [number, number]; rotation?: Vec; shadow?: boolean
}) {
  return <mesh castShadow={shadow} receiveShadow position={position} rotation={rotation}>
    <boxGeometry args={size} />
    <meshStandardMaterial color={color} map={surface ? texture(surface, ...(repeats ?? [1, 1])) : undefined}
      roughness={surface === 'roof' ? 0.65 : 0.88} />
  </mesh>
}

export function PoolLight({ y, w, d, color = '#ffc273', strength = 0.64, x = 0, z = 0 }: {
  y: number; w: number; d: number; color?: string; strength?: number; x?: number; z?: number
}) {
  return <mesh position={[x, y, z]} rotation-x={-Math.PI / 2} raycast={() => null} renderOrder={3}>
    <planeGeometry args={[w, d]} />
    <meshBasicMaterial map={texture('glow')} color={color} transparent opacity={strength}
      depthWrite={false} blending={AdditiveBlending} toneMapped={false} polygonOffset polygonOffsetFactor={-1} />
  </mesh>
}

export function Gable({ item }: { item: Obstacle }) {
  const { width: w, height: h, depth: d, color } = item
  const slope = Math.hypot(w / 2, h), angle = Math.atan2(h, w / 2)
  const triangle = useMemo(() => {
    const shape = new Shape()
    // Recess the gable infill under the slight eave overhang.
    shape.moveTo(-w * 0.474, 0); shape.lineTo(0, h * 0.97); shape.lineTo(w * 0.474, 0); shape.closePath()
    return shape
  }, [w, h])
  return <>
    {[1, -1].map(side => <group key={side} position={[side * w / 4, h / 2, 0]} rotation-z={-side * angle}>
      <mesh castShadow receiveShadow>
        <boxGeometry args={[slope + 0.05, 0.16, d]} />
        {[color, color, '#64758b', '#bfb2a1', color, color].map((faceColor, i) =>
          <meshStandardMaterial key={i} attach={`material-${i}`} color={faceColor}
            map={i === 2 ? texture('roof', Math.max(1, Math.round(slope / 2.1)), Math.max(1, Math.round(d / 6))) : undefined}
            roughness={0.63} />)}
      </mesh>
      <Solid position={[side * slope / 2, -0.05, 0]} size={[0.10, 0.23, d + 0.03]} color="#303a47" />
    </group>)}
    {[-1, 1].map(side => <mesh key={side} castShadow receiveShadow position={[0, 0, side * d * 0.467]}>
      <shapeGeometry args={[triangle]} />
      <meshStandardMaterial color="#a88155" map={texture('wood', 2, 1)} side={DoubleSide} />
    </mesh>)}
    <Solid position={[0, h + 0.078, 0]} size={[0.17, 0.11, d + 0.075]} color="#586677" />
  </>
}

export function Foliage({ item }: { item: Obstacle }) {
  const cluster = useRef<InstancedMesh>(null)
  const { width: w, height: h, depth: d, color, role } = item
  const pine = role === 'conifer', flower = role === 'flowers'
  const count = pine ? 57 : flower ? 55 : 68
  useLayoutEffect(() => {
    const mesh = cluster.current
    if (!mesh) return
    const rand = seeded(item.id.split('').reduce((sum, value) => sum + value.charCodeAt(0) * 23, 347))
    const dummy = new Object3D(), base = new Color(flower ? '#50753c' : color)
    for (let i = 0; i < count; i++) {
      const knot = rand() * Math.PI * 2
      const height = rand()
      const radius = Math.sqrt(rand()) * (pine ? 1 - height * 0.86 : Math.sin(0.38 + height * 2.38))
      const y = h * (pine ? 0.17 + 0.75 * height : flower ? 0.20 + 0.62 * height : 0.44 + 0.48 * height)
      const bloom = flower && i > count * 0.65
      const s = (0.10 + rand() * 0.09) * (pine ? 1 - height * 0.55 : 1) * (bloom ? 0.48 : 1)
      dummy.position.set(Math.cos(knot) * w * radius * 0.36, y, Math.sin(knot) * d * radius * 0.36)
      dummy.scale.set(s * w, (bloom ? 0.1 : pine ? 0.21 : 0.15) * h * (0.8 + rand() * 0.51), s * d)
      dummy.rotation.set(rand() * 2, knot, rand() * 2)
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
      const tint = bloom ? new Color(color).lerp(new Color('#f5dfba'), rand() * 0.6) : base.clone()
      mesh.setColorAt(i, tint.multiplyScalar((bloom ? 0.76 : 0.54) + rand() * 0.73))
    }
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    mesh.computeBoundingSphere()
  }, [count, w, h, d, color, flower, pine, item.id])
  return <>
    {!flower && <mesh position={[0, h * 0.36, 0]} castShadow>
      <cylinderGeometry args={[w * (pine ? 0.029 : 0.048), w * (pine ? 0.047 : 0.065), h * 0.72, 8]} />
      <meshStandardMaterial color="#6b4c30" map={texture('wood')} roughness={1} />
    </mesh>}
    <instancedMesh ref={cluster} args={[undefined, undefined, count]} castShadow receiveShadow>
      <icosahedronGeometry args={[1, 1]} />
      <meshStandardMaterial roughness={0.94} flatShading />
    </instancedMesh>
  </>
}

export function SwimmingPool({ item, lighting }: { item: Obstacle; lighting: Lighting }) {
  const { width: w, height: h, depth: d } = item
  const border = Math.min(0.17, w * 0.11, d * 0.11)
  const dusk = lighting === 'dusk'
  return <>
    {[-1, 1].map(side => <group key={side}>
      <Solid position={[0, h / 2, side * (d - border) / 2]} size={[w, h, border]} color="#ddd2bf" surface="stone" />
      <Solid position={[side * (w - border) / 2, h / 2, 0]} size={[border, h, d - border * 2]} color="#ddd2bf" surface="stone" />
    </group>)}
    <mesh rotation-x={-Math.PI / 2} position={[0, h * 0.78, 0]} receiveShadow>
      <planeGeometry args={[w - border * 2, d - border * 2]} />
      <meshStandardMaterial color={dusk ? '#1d99a2' : '#6cb8bf'} map={texture('water', 2, 1)}
        emissive="#16b0ba" emissiveMap={texture('water', 2, 1)} emissiveIntensity={dusk ? 0.70 : 0.12}
        roughness={0.26} metalness={0.15} />
    </mesh>
    {[-0.33, 0, 0.33].map(ratio => <group key={ratio} position={[w * ratio, 0, -d / 2 + border + 0.13]}>
      <mesh position={[0, h * 0.8, 0]}>
        <sphereGeometry args={[0.04, 10, 8]} /><meshBasicMaterial color={dusk ? '#bcffff' : '#6c8d8a'} />
      </mesh>
      {dusk && <PoolLight z={0.45} y={h * 0.79} w={Math.min(w / 2.3, 2.2)} d={Math.min(d * 0.7, 1.8)} color="#52e7e8" strength={0.78} />}
    </group>)}
  </>
}

export function Canopy({ item }: { item: Obstacle }) {
  const { width: w, height: h, depth: d, color } = item
  const count = Math.min(24, Math.max(3, Math.round(d / 0.27)))
  return <>
    {[-1, 1].flatMap(x => [-1, 1].map(z => <Solid key={`${x}/${z}`} position={[x * (w / 2 - 0.11), h / 2, z * (d / 2 - 0.13)]}
      size={[0.17, h, 0.17]} color={color} surface="wood" />))}
    {[-1, 1].map(side => <Solid key={side} position={[side * (w / 2 - 0.10), h - 0.12, 0]}
      size={[0.19, 0.19, d]} color={color} surface="wood" />)}
    {Array.from({ length: count }, (_, i) => <Solid key={i} position={[0, h, -d / 2 + (i + 0.5) * d / count]}
      size={[w, 0.12, 0.09]} color={color} surface="wood" />)}
  </>
}

export function Luminaire({ item, lighting }: { item: Obstacle; lighting: Lighting }) {
  const { width: w, height: h, depth: d, color } = item
  const dusk = lighting === 'dusk'
  const tall = item.y > 0.28
  const head = Math.min(h * 0.32, 0.14)
  return <>
    <Solid position={[0, h / 2, 0]} size={[w, h, d]} color={color} />
    <mesh position={[0, h - head / 2 - 0.015, 0]}>
      <boxGeometry args={[w * 1.025, head, d * 1.025]} />
      <meshBasicMaterial color={dusk ? '#ffe9a3' : '#e9ca87'} toneMapped={!dusk} />
    </mesh>
    <Solid position={[0, h + 0.004, 0]} size={[w * 1.16, 0.032, d * 1.15]} color={color} />
    {dusk && <>
      <PoolLight y={-item.y + 0.079} w={tall ? 4.6 : 3.35} d={tall ? 4.6 : 3.35} strength={tall ? 0.82 : 0.75} />
      {tall && <mesh position={[0, h * 0.43 - 0.19, -d * 0.51]} rotation-y={Math.PI} raycast={() => null}>
        <planeGeometry args={[1.4, 1.8]} />
        <meshBasicMaterial map={texture('glow')} color="#ffb15c" transparent opacity={0.8}
          toneMapped={false} blending={AdditiveBlending} depthWrite={false} side={DoubleSide} />
      </mesh>}
    </>}
  </>
}
