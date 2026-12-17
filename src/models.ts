import { Box3, Vector3, type Object3D } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { makeObstacle, validateGlb, type Obstacle } from './project'

export function modelBounds(scene: Object3D) {
  const bounds = new Box3().setFromObject(scene, true)
  return { size: bounds.getSize(new Vector3()), center: bounds.getCenter(new Vector3()), bottom: bounds.min.y }
}

export async function importModel(file: File): Promise<Obstacle> {
  if (file.size > 8 * 1024 * 1024) throw new Error('Файл GLB має бути до 8 МБ.')
  const bytes = await file.arrayBuffer()
  validateGlb(bytes)
  const { scene } = await new GLTFLoader().parseAsync(bytes, '')
  const { size } = modelBounds(scene)
  if (size.x <= 0 || size.y <= 0 || size.z <= 0 || !Number.isFinite(size.length())
    || size.x > 80 || size.y > 30 || size.z > 80) {
    throw new Error('Потрібна об’ємна модель в межах 80 × 30 × 80 м.')
  }
  const glb = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = reject
    reader.readAsDataURL(new Blob([bytes], { type: 'application/octet-stream' }))
  })
  return {
    ...makeObstacle('box', 1), name: file.name.replace(/\.glb$/i, '').slice(0, 70).trim() || 'Модель GLB',
    kind: 'model', glb, width: Math.max(0.05, size.x), height: Math.max(0.05, size.y), depth: Math.max(0.05, size.z),
  }
}
