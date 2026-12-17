import { RoundedBox } from '@react-three/drei'
import { DoubleSide } from 'three'
import { PoolLight, Solid, type Lighting } from './EstateObjects'
import type { Obstacle } from './project'

export function GardenRoom({ item, lighting }: { item: Obstacle; lighting: Lighting }) {
  const { width: w, height: h, depth: d } = item
  const eave = h * 0.72, rise = h - eave
  const slope = Math.hypot(w / 2, rise), angle = Math.atan2(rise, w / 2)
  const frame = '#677578', dusk = lighting === 'dusk'
  const glazing = <meshStandardMaterial color={dusk ? '#adbda7' : '#b4d2cf'} metalness={0.37}
    roughness={0.25} transparent opacity={0.24} depthWrite={false} side={DoubleSide} />
  return <>
    <Solid position={[0, 0.07, 0]} size={[w, 0.14, d]} color="#baa383" surface="stone" />
    {[-1, 1].map(side => <group key={side}>
      <mesh position={[side * w / 2, eave / 2, 0]} rotation-y={Math.PI / 2}>
        <planeGeometry args={[d, eave]} />{glazing}
      </mesh>
      <mesh position={[side * w / 4, eave + rise / 2, 0]} rotation={[0, 0, -side * angle]}>
        <mesh rotation-x={-Math.PI / 2}><planeGeometry args={[slope, d]} />{glazing}</mesh>
      </mesh>
      {[-1, 0, 1].map(z => <Solid key={z} position={[side * w / 2, eave / 2, z * d / 2]}
        size={[0.045, eave, 0.045]} color={frame} shadow={false} />)}
      <Solid position={[side * w / 2, eave, 0]} size={[0.05, 0.05, d]} color={frame} />
      {[-1, 0, 1].map(z => <Solid key={z} position={[side * w / 4, eave + rise / 2, z * d / 2]}
        rotation={[0, 0, -side * angle]} size={[slope, 0.053, 0.047]} color={frame} />)}
      <mesh position={[0, eave / 2, side * d / 2]}>
        <planeGeometry args={[w, eave]} />{glazing}
      </mesh>
      <Solid position={[0, eave, side * d / 2]} size={[w, 0.051, 0.046]} color={frame} />
    </group>)}
    <Solid position={[0, h, 0]} size={[0.055, 0.05, d]} color={frame} />
    {[-1, 1].map(side => <Solid key={side} position={[side * w * 0.27, 0.49, 0]}
      size={[w * 0.28, 0.16, d * 0.77]} color="#497241" />)}
    {dusk && <PoolLight y={0.153} w={w * 1.8} d={d * 1.5} strength={1.12} />}
  </>
}

export function Vehicle({ item }: { item: Obstacle }) {
  const { width: w, height: h, depth: d, color } = item
  return <>
    <RoundedBox args={[w, h * 0.47, d]} radius={0.14} smoothness={3} position={[0, h * 0.38, 0]} castShadow receiveShadow>
      <meshStandardMaterial color={color} metalness={0.49} roughness={0.30} />
    </RoundedBox>
    <RoundedBox args={[w * 0.82, h * 0.43, d * 0.54]} radius={0.13} smoothness={3} position={[0, h * 0.72, -d * 0.04]} castShadow>
      <meshStandardMaterial color="#1f2c3a" metalness={0.57} roughness={0.24} />
    </RoundedBox>
    <RoundedBox args={[w * 0.73, 0.11, d * 0.32]} radius={0.05} smoothness={2} position={[0, h * 0.95, -d * 0.07]}>
      <meshStandardMaterial color={color} metalness={0.45} roughness={0.32} />
    </RoundedBox>
    {[-1, 1].map(side => <group key={side}>
      {[-1, 1].map(z => <mesh key={z} position={[side * w * 0.43, h * 0.21, z * d * 0.32]} rotation-z={Math.PI / 2} castShadow>
        <cylinderGeometry args={[h * 0.22, h * 0.22, w * 0.17, 16]} />
        <meshStandardMaterial color="#1f2226" roughness={0.94} />
      </mesh>)}
      <Solid position={[side * w * 0.35, h * 0.44, d * 0.486]} size={[w * 0.22, 0.082, 0.04]} color="#f2dfb8" />
      <Solid position={[side * w * 0.35, h * 0.42, -d * 0.486]} size={[w * 0.20, 0.074, 0.042]} color="#bd493e" />
    </group>)}
    <Solid position={[0, h * 0.30, d * 0.495]} size={[w * 0.45, h * 0.14, 0.025]} color="#2c3339" />
  </>
}

export function Furniture({ item }: { item: Obstacle }) {
  const { width: w, height: h, depth: d, role, color } = item
  if (role === 'table') return <>
    <Solid position={[0, h - 0.046, 0]} size={[w, 0.092, d]} color={color} surface="wood" />
    {[-1, 1].flatMap(x => [-1, 1].map(z => <Solid key={`${x}/${z}`}
      position={[x * w * 0.41, h / 2, z * d * 0.36]} size={[0.09, h - 0.04, 0.09]} color={color} />))}
  </>
  if (role === 'bed') return <>
    <Solid position={[0, h * 0.25, 0]} size={[w, h * 0.39, d]} color="#8a6351" surface="wood" />
    <RoundedBox position={[0, h * 0.58, 0]} args={[w * 0.95, h * 0.38, d * 0.95]} radius={0.048} smoothness={2} castShadow>
      <meshStandardMaterial color={color} roughness={1} />
    </RoundedBox>
    <Solid position={[0, h * 0.71, -d * 0.47]} size={[w, h * 0.58, 0.082]} color="#81614e" surface="wood" />
    {[-1, 1].map(side => <RoundedBox key={side} position={[w * side * 0.22, h * 0.82, -d * 0.30]}
      args={[w * 0.37, 0.12, d * 0.23]} radius={0.05} smoothness={2}><meshStandardMaterial color="#e5d5ba" /></RoundedBox>)}
    <Solid position={[0, h * 0.785, d * 0.21]} size={[w * 0.96, 0.038, d * 0.52]} color="#7c8d7d" />
  </>
  if (role === 'lounge') return <>
    <Solid position={[0, 0.14, 0]} size={[w, 0.19, d]} color="#806449" surface="wood" />
    <RoundedBox position={[0, 0.265, d * 0.14]} args={[w * 0.9, 0.14, d * 0.61]} radius={0.05} smoothness={2}>
      <meshStandardMaterial color={color} />
    </RoundedBox>
    <Solid position={[0, h * 0.72, -d * 0.29]} size={[w * 0.90, 0.13, d * 0.44]}
      rotation={[-0.53, 0, 0]} color={color} />
  </>
  return <>
    <RoundedBox position={[0, h * 0.27, 0]} args={[w, h * 0.42, d]} radius={0.065} smoothness={2} castShadow>
      <meshStandardMaterial color={color} roughness={1} />
    </RoundedBox>
    <RoundedBox position={[0, h * 0.68, -d * 0.34]} args={[w * 0.93, h * 0.63, d * 0.28]}
      radius={0.08} smoothness={2} castShadow><meshStandardMaterial color={color} /></RoundedBox>
    {[-1, 1].map(side => <RoundedBox key={side} position={[side * w * 0.438, h * 0.51, d * 0.04]}
      args={[w * 0.12, h * 0.51, d * 0.87]} radius={0.05} smoothness={2} castShadow><meshStandardMaterial color={color} /></RoundedBox>)}
    {[-1, 0, 1].map(side => <RoundedBox key={side} position={[side * w * 0.248, h * 0.50, d * 0.11]}
      args={[w * 0.235, 0.13, d * 0.64]} radius={0.048} smoothness={2}><meshStandardMaterial color="#a9a68f" /></RoundedBox>)}
  </>
}

export function FirePit({ item, lighting }: { item: Obstacle; lighting: Lighting }) {
  const { width: w, depth: d, height: h, color } = item
  const size = Math.min(w, d), dusk = lighting === 'dusk'
  return <>
    <mesh position={[0, h * 0.40, 0]} castShadow receiveShadow>
      <cylinderGeometry args={[size * 0.46, size * 0.49, h * 0.8, 40]} /><meshStandardMaterial color={color} roughness={0.86} />
    </mesh>
    <mesh position={[0, h * 0.84, 0]} rotation-x={Math.PI / 2}>
      <torusGeometry args={[size * 0.39, size * 0.075, 8, 36]} /><meshStandardMaterial color="#988a79" />
    </mesh>
    <mesh position={[0, h * 0.83, 0]}><cylinderGeometry args={[size * 0.31, size * 0.31, 0.036, 20]} /><meshStandardMaterial color="#32302b" /></mesh>
    {dusk && <>
      <PoolLight y={0.08} w={3.8} d={3.8} strength={0.98} />
      {[-1, 0, 1].map((side, i) => <mesh key={side} position={[side * 0.12, h + 0.09, i % 2 * 0.06]}
        rotation-z={side * 0.20} scale={[0.11, i === 1 ? 0.31 : 0.19, 0.115]}>
        <coneGeometry args={[1, 2, 8]} /><meshBasicMaterial color={i === 1 ? '#ffe4a2' : '#fda138'} toneMapped={false} />
      </mesh>)}
    </>}
  </>
}
