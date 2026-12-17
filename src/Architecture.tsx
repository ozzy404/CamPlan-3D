import { Color, DoubleSide } from 'three'
import { Canopy, Foliage, Gable, Luminaire, PoolLight, Solid, SwimmingPool, type Lighting } from './EstateObjects'
import { FirePit, Furniture, GardenRoom, Vehicle } from './EstateProps'
import { texture, type Surface } from './surfaces'
import type { Obstacle } from './project'

function Glazing({ item, lighting }: { item: Obstacle; lighting: Lighting }) {
  const { width: w, height: h, depth: d, color } = item
  const dusk = lighting === 'dusk', frame = '#39332c'
  const r = Math.min(0.063, w / 4, h / 4)
  const rail = Math.max(d, 0.11)
  return <>
    <mesh position={[0, h / 2, 0]} renderOrder={2}>
      <boxGeometry args={[w - 2 * r, h - 2 * r, 0.018]} />
      <meshStandardMaterial color={dusk ? '#f5bc72' : color} transparent opacity={dusk ? 0.39 : 0.29}
        emissive="#f29d48" emissiveIntensity={dusk ? 0.73 : 0} depthWrite={false} roughness={0.23} />
    </mesh>
    {[-1, 1].map(side => <Solid key={side} position={[side * (w - r) / 2, h / 2, 0]} size={[r, h, rail]} color={frame} />)}
    {[r / 2, h - r / 2].map(y => <Solid key={y} position={[0, y, 0]} size={[w, r, rail]} color={frame} />)}
    {w > 1.8 && <Solid position={[0, h / 2, 0]} size={[r, h, rail]} color={frame} />}
    <Solid position={[0, r / 2, rail * 0.38]} size={[w + 0.12, 0.045, rail + 0.12]} color="#857262" />
    {dusk && <>
      <PoolLight y={-item.y + 0.081} w={w + 1.1} d={3.1} z={0.72} strength={0.68} />
      <mesh position={[0, h / 2, rail * 0.4]} renderOrder={2} raycast={() => null}>
        <planeGeometry args={[w * 1.04, h * 1.15]} />
        <meshBasicMaterial map={texture('glow')} color="#ffc482" transparent opacity={0.25} depthWrite={false} side={DoubleSide} />
      </mesh>
    </>}
  </>
}

function Boundary({ item, lighting }: { item: Obstacle; lighting: Lighting }) {
  const { width: w, height: h, depth: d, role, color } = item
  const gate = role === 'gate'
  const bays = Math.max(1, Math.round(w / 2.2))
  const columns = Array.from({ length: gate ? 2 : bays + 1 }, (_, i) => -w / 2 + i * w / (gate ? 1 : bays))
  const columnWidth = Math.min(w * 0.25, 0.30)
  return <>
    <Solid position={[0, h / 2, 0]} size={[w, h, d]} color={color} surface="roof"
      repeats={[Math.max(1, Math.round(w * 0.65)), 1]} />
    {!gate && <Solid position={[0, h * 0.12, 0]} size={[w, h * 0.24, d + 0.075]} color="#aaa49a" surface="stone"
      repeats={[Math.max(1, Math.round(w / 2)), 1]} />}
    {columns.map((x, i) => <group key={i} position={[x, 0, 0]}>
      <Solid position={[0, h * 0.51, 0]} size={[columnWidth, h * 1.02, d + 0.23]} color="#aaa6a0" surface="stucco" />
      <Solid position={[0, h * 1.015, 0]} size={[columnWidth + 0.085, 0.11, d + 0.31]} color="#c2beb2" />
      {lighting === 'dusk' && (i % 2 === 0 || gate) && <>
        <mesh position={[0, h * 0.83, (d + 0.24) / 2]}><boxGeometry args={[0.10, 0.11, 0.06]} />
          <meshBasicMaterial color="#ffe0a0" toneMapped={false} /></mesh>
        <PoolLight y={-item.y + 0.081} z={0.31} w={2.65} d={2.65} color="#ffb35a" strength={0.55} />
        <mesh position={[0, h * 0.51, (d + 0.25) / 2]} raycast={() => null}>
          <planeGeometry args={[0.55, h * 0.81]} />
          <meshBasicMaterial map={texture('glow')} color="#ffc185" transparent opacity={0.59} depthWrite={false} side={DoubleSide} />
        </mesh>
      </>}
    </group>)}
    {gate && <Solid position={[0, h * 0.83, d * 0.56]} size={[w * 0.93, 0.055, 0.039]} color="#8b8b83" />}
  </>
}

export function Architecture({ item, lighting }: { item: Obstacle; lighting: Lighting }) {
  const { width: w, height: h, depth: d, color, role } = item
  switch (role) {
    case 'window': return <Glazing item={item} lighting={lighting} />
    case 'gable': return <Gable item={item} />
    case 'tree': case 'conifer': case 'flowers': return <Foliage item={item} />
    case 'umbrella': return <>
      <mesh position={[0, h / 2, 0]} castShadow><cylinderGeometry args={[0.042, 0.042, h, 10]} />
        <meshStandardMaterial color="#856f59" /></mesh>
      <mesh position={[0, h * 0.88, 0]} scale={[1, 1, d / w]} castShadow>
        <coneGeometry args={[w * 0.5, h * 0.26, 8]} />
        <meshStandardMaterial color={color} roughness={0.93} />
      </mesh>
    </>
    case 'lamp': return <Luminaire item={item} lighting={lighting} />
    case 'pool': return <SwimmingPool item={item} lighting={lighting} />
    case 'pergola': return <Canopy item={item} />
    case 'greenhouse': return <GardenRoom item={item} lighting={lighting} />
    case 'car': return <Vehicle item={item} />
    case 'sofa': case 'bed': case 'table': case 'lounge': return <Furniture item={item} />
    case 'brazier': return <FirePit item={item} lighting={lighting} />
    case 'fence': case 'gate': return <Boundary item={item} lighting={lighting} />
  }
  const surface: Surface | undefined = role === 'lawn' || role === 'hedge' ? 'grass' :
    role === 'paving' ? 'stone' : role === 'deck' || role === 'floor' || role === 'door' ? 'wood' :
    role === 'wall' ? 'stucco' : role === 'roof' ? 'roof' : undefined
  const tint = role === 'roof' ? '#' + new Color(color).lerp(new Color('#8094a5'), 0.28).getHexString() : color
  const repeats: [number, number] = role === 'wall' || role === 'door' ? [Math.max(1, Math.round(w / 2)), 1] :
    [Math.max(1, Math.round(w / (role === 'paving' ? 1.6 : 2.4))), Math.max(1, Math.round(d / 2))]
  return <Solid position={[0, h / 2, 0]} size={[w, h, d]} color={tint} surface={surface} repeats={repeats} />
}
