// Offline material bake for the landing page mesh. Run from web with Node and
// sharp installed. Only the baked texture is shipped to the browser.
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

const sharp = createRequire(import.meta.url)('sharp')
const asset = name => fileURLToPath(new URL('../public/landing/' + name, import.meta.url))
const source = await sharp(asset('standing.webp')).removeAlpha().raw().toBuffer()
const side = 896
const resolution = 4096
const scale = resolution / side
const field = () => new Float32Array(side * side)
const clamp = x => Math.max(0, Math.min(1, x))
const smooth = x => clamp(x) ** 2 * (3 - 2 * clamp(x))
let seed = 3971
function random() {
  seed = Math.imul(1664525, seed) + 1013904223 | 0
  return (seed >>> 0) / 4294967296
}

// Separable filtering in model coordinates. The silhouette and illumination
// are independent fields so white background samples cannot bleed into skin.
function blur(input, sigma) {
  const radius = Math.ceil(2.7 * sigma)
  const weights = Array.from({ length: radius * 2 + 1 }, (_, i) => Math.exp(-.5 * ((i - radius) / sigma) ** 2))
  const sum = weights.reduce((a, b) => a + b)
  const pass = (values, stride) => {
    const result = field()
    for (let y = radius; y < side - radius; y++) {
      for (let x = radius; x < side - radius; x++) {
        const i = y * side + x
        let value = 0
        for (let j = -radius; j <= radius; j++) value += weights[j + radius] * values[i + stride * j]
        result[i] = value / sum
      }
    }
    return result
  }
  return pass(pass(input, 1), side)
}

function sample(map, x, y) {
  const i = Math.floor(y) * side + Math.floor(x)
  const u = x - Math.floor(x), v = y - Math.floor(y)
  return (map[i] * (1 - u) + map[i + 1] * u) * (1 - v) + (map[i + side] * (1 - u) + map[i + side + 1] * u) * v
}

const coverage = field(), grey = field(), ember = field(), guide = field()
for (let i = 0; i < coverage.length; i++) {
  const x = i % side + 64
  const y = Math.floor(i / side)
  if (y > 598 && x > 305 && x < 695) continue
  const p = (y * 1024 + x) * 3
  const r = source[p], g = source[p + 1], b = source[p + 2]
  coverage[i] = smooth((224 - g) / 96)
  grey[i] = (.8 * b + .2 * g) * coverage[i]
  ember[i] = Math.max(0, r - b) * coverage[i]
  guide[i] = Math.log(1 + (r * .5 + g * .5) / 12) * coverage[i]
}

const edge = blur(coverage, 2.08)
const density = blur(coverage, 1.46)
const tone = blur(grey, 1.46)
const heat = blur(ember, 1.46)
const signal = blur(guide, .72)
const axis = field(), diagonal = field()
// The local structure tensor points along the anatomical fibres. Double
// angles let parallel strands blend continuously even across the angle seam.
for (let i = side; i < signal.length - side; i++) {
  const dx = signal[i + 1] - signal[i - 1]
  const dy = signal[i + side] - signal[i - side]
  axis[i] = dy * dy - dx * dx
  diagonal[i] = -2 * dx * dy
}
const u = blur(axis, 3.85), v = blur(diagonal, 3.85)
// Integrate short streamline segments directly on the high-resolution grid.
// A tapered tip and subpixel splatting keep the filaments smooth as they turn.
const strands = new Float32Array(resolution * resolution)
function splat(x, y, power) {
  const i = Math.floor(y) * resolution + Math.floor(x)
  const fx = x - Math.floor(x), fy = y - Math.floor(y)
  strands[i] += power * (1 - fx) * (1 - fy)
  strands[i + 1] += power * fx * (1 - fy)
  strands[i + resolution] += power * (1 - fx) * fy
  strands[i + resolution + 1] += power * fx * fy
}

function strand(x, y) {
  const length = 28 + 70 * random()
  const brightness = .35 + 1.85 * random() ** 3
  const spacing = 2.1 + 2 * random()
  for (const sign of [-1, 1]) {
    let px = x, py = y
    let dx = sign, dy = 0
    for (let step = 0; step < length; step++) {
      const a = sample(u, px, py), b = sample(v, px, py)
      const angle = .5 * Math.atan2(b, a)
      const ax = Math.cos(angle), ay = Math.sin(angle)
      const direction = ax * dx + ay * dy < 0 ? -1 : 1
      dx = ax * direction
      dy = ay * direction
      if (sample(edge, px, py) < .42) break
      const glint = .82 + .18 * Math.cos(step / spacing)
      const strength = brightness * glint * (1 - (step / length) ** 2)
      splat((px + .5) * scale - .5, (py + .5) * scale - .5, strength)
      px += dx * .73 / scale
      py += dy * .73 / scale
    }
  }
}

for (let i = 0; i < coverage.length; i++) {
  if (edge[i] > .5 && random() < .32) strand(i % side + random(), Math.floor(i / side) + random())
}

const output = Buffer.alloc(resolution * resolution * 3, 255)
function pixel(i, r, g, b) {
  output[i * 3] = Math.max(0, Math.min(255, r))
  output[i * 3 + 1] = Math.max(0, Math.min(255, g))
  output[i * 3 + 2] = Math.max(0, Math.min(255, b))
}

for (let y = 2; y < resolution - 2; y++) {
  const py = (y + .5) / scale - .5
  for (let x = 2; x < resolution - 2; x++) {
    const px = (x + .5) / scale - .5
    const weight = sample(edge, px, py)
    if (weight < .35) continue
    const alpha = smooth((weight - .395) / .098)
    const area = Math.max(.25, sample(density, px, py))
    const light = sample(tone, px, py) / area
    const orange = sample(heat, px, py) / area
    const i = x + y * resolution
    const strand = Math.min(3.2, strands[i])
    const scatter = random() ** 7
    const filament = .53 + .68 * strand + .38 * scatter
    const hot = Math.max(0, orange - 7) * (.50 + .41 * filament) + Math.max(0, orange - 28) * strand * .19
    const lum = 2 + light * (.28 + .57 * filament) + (strand + scatter) * 3.8
    const white = 255 * (1 - alpha)
    pixel(i, white + alpha * (lum + hot), white + alpha * (lum + hot * .32),
      white + alpha * (lum * 1.025 + Math.max(0, hot - 187) * .18))
  }
}

for (const width of [2048, 4096]) {
  const material = sharp(output, { raw: { width: resolution, height: resolution, channels: 3 } })
  const stats = await material.resize(width).webp({ quality: 94, effort: 5, smartSubsample: true })
    .toFile(asset(`body-${width}.webp`))
  console.log(width, stats.size)
}
