import { CanvasTexture, ClampToEdgeWrapping, RepeatWrapping, SRGBColorSpace } from 'three'

export type Surface = 'grass' | 'stone' | 'wood' | 'stucco' | 'roof' | 'water' | 'glow'
const patterns = new Map<string, CanvasTexture>()

export function seeded(seed: number) {
  return () => {
    seed = (1664525 * seed + 1013904223) >>> 0
    return seed / 4294967296
  }
}

export function texture(type: Surface, rx = 1, ry = 1) {
  const key = `${type}/${rx}/${ry}`
  const cached = patterns.get(key)
  if (cached) return cached
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 256
  const ctx = canvas.getContext('2d')!
  const random = seeded(823602 + type.charCodeAt(0))
  ctx.fillStyle = ({ grass: '#a3a176', stone: '#605a55', wood: '#b6a190',
    stucco: '#d8d1bd', roof: '#a2aab4', water: '#649c9d', glow: '#000000' })[type]
  if (type !== 'glow') ctx.fillRect(0, 0, 256, 256)
  if (type === 'glow') {
    const gradient = ctx.createRadialGradient(128, 128, 0, 128, 128, 127)
    gradient.addColorStop(0, 'rgba(255,247,218,1)')
    gradient.addColorStop(0.18, 'rgba(255,231,160,.66)')
    gradient.addColorStop(0.43, 'rgba(255,185,84,.24)')
    gradient.addColorStop(0.75, 'rgba(255,158,52,.055)')
    gradient.addColorStop(1, 'rgba(255,137,45,0)')
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, 256, 256)
  } else if (type === 'grass') {
    for (let i = 0; i < 4500; i++) {
      const shade = Math.round(80 + random() * 146)
      ctx.fillStyle = `rgba(${shade},${shade + 9},${shade - 12},${0.11 + random() * 0.43})`
      ctx.fillRect(random() * 256, random() * 256, 0.5 + random() * 2, 1 + random() * 4)
    }
    for (let i = 0; i < 16; i++) {
      const x = random() * 256, y = random() * 256, radius = 8 + random() * 23
      const spot = ctx.createRadialGradient(x, y, 1, x, y, radius)
      spot.addColorStop(0, i % 2 ? '#e2d79d42' : '#3f462f48')
      spot.addColorStop(1, '#83894e00')
      ctx.fillStyle = spot
      ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2)
    }
  } else if (type === 'stone') {
    for (let j = 0; j < 10; j++) {
      for (let i = -1; i < 8; i++) {
        const x = i * 32 + (j % 2) * 16, y = j * 25.6
        const value = 139 + Math.floor(random() * 39)
        ctx.beginPath()
        ctx.roundRect(x + 0.8, y + 0.7, 30.6, 24.3, 1.5)
        ctx.fillStyle = `rgb(${value + 7},${value + 3},${value})`
        ctx.fill()
        ctx.strokeStyle = '#ddd5c431'
        ctx.stroke()
      }
    }
  } else if (type === 'wood' || type === 'roof') {
    const count = type === 'roof' ? 6 : 12
    const plank = 256 / count
    for (let i = 0; i < count; i++) {
      const value = type === 'roof' ? 175 + Math.floor(random() * 23) : 155 + Math.floor(random() * 54)
      ctx.fillStyle = type === 'roof' ? `rgb(${value - 12},${value - 7},${value})` : `rgb(${value + 12},${value},${value - 10})`
      ctx.fillRect(i * plank, 0, plank, 256)
      ctx.fillStyle = '#141718ae'
      ctx.fillRect(i * plank, 0, type === 'roof' ? 1.5 : 1.9, 256)
      ctx.fillStyle = '#ffffef4a'
      ctx.fillRect(i * plank + 1.5, 0, 1.5, 256)
    }
    for (let i = 0; i < 300; i++) {
      ctx.fillStyle = i % 2 ? '#3b2b291b' : '#f9e2bf23'
      ctx.fillRect(random() * 256, random() * 256, 0.8, 7 + random() * 65)
    }
  } else if (type === 'water') {
    const pixels = ctx.getImageData(0, 0, 256, 256)
    for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
      const n = Math.sin((x + 5 * Math.sin(y * 0.16)) * 0.27) +
        Math.sin((y - 8 * Math.sin(x * 0.09)) * 0.25) + Math.sin((x + y) * 0.19)
      const i = (y * 256 + x) * 4, a = Math.pow(Math.max(0, n / 3), 2)
      pixels.data[i] = 49 + 138 * a
      pixels.data[i + 1] = 130 + 102 * a
      pixels.data[i + 2] = 142 + 106 * a
    }
    ctx.putImageData(pixels, 0, 0)
  }
  if (type === 'stucco' || type === 'stone' || type === 'wood') {
    for (let i = 0; i < 8200; i++) {
      ctx.fillStyle = i % 2 ? '#28201813' : '#fffced24'
      ctx.fillRect(random() * 256, random() * 256, 1 + random() * 2, 1 + random() * 2)
    }
  }
  const result = new CanvasTexture(canvas)
  result.colorSpace = SRGBColorSpace
  result.wrapS = result.wrapT = type === 'glow' ? ClampToEdgeWrapping : RepeatWrapping
  result.repeat.set(rx, ry)
  result.anisotropy = 8
  if (patterns.size < 180) patterns.set(key, result)
  return result
}
