import {
  EMPTY, BORDER, STONE, WOOD, METAL, ICE, SAND, GUNPOWDER, ASH,
  WATER, OIL, LAVA, STEAM, SMOKE, FIRE, SOURCE, MATERIAL_COUNT, BURNING, AMBIENT,
} from '../engine/materials.js'

export const VIEW_NORMAL = 0
export const VIEW_THERMAL = 1
export const VIEW_ENGINE = 2

export const SWATCH_HEX = [
  '#11161f',
  '#1f2937',
  '#6b7280',
  '#9a6338',
  '#94a3b8',
  '#7dd3fc',
  '#eab308',
  '#475569',
  '#9ca3af',
  '#0ea5e9',
  '#ca8a04',
  '#f97316',
  '#cbd5e1',
  '#52525b',
  '#fb923c',
  '#10b981',
]

const BASE_LUT = new Uint8Array(MATERIAL_COUNT * 256 * 3)

function clampByte(v) {
  return v < 0 ? 0 : v > 255 ? 255 : v | 0
}

function setLut(m, s, r, g, b) {
  const o = (m * 256 + s) * 3
  BASE_LUT[o] = clampByte(r)
  BASE_LUT[o + 1] = clampByte(g)
  BASE_LUT[o + 2] = clampByte(b)
}

for (let s = 0; s < 256; s++) {
  const f = s / 255
  const n = f - 0.5
  setLut(EMPTY, s, 12, 16, 22)
  setLut(BORDER, s, 26, 32, 42)
  setLut(STONE, s, 86 + n * 38, 92 + n * 38, 102 + n * 42)
  setLut(WOOD, s, 134 + n * 44, 86 + n * 30, 48 + n * 20)
  setLut(METAL, s, 138 + n * 48, 150 + n * 50, 166 + n * 52)
  setLut(ICE, s, 138 + n * 44, 212 + n * 36, 248 + n * 14)
  setLut(SAND, s, 218 + n * 36, 176 + n * 34, 78 + n * 28)
  setLut(GUNPOWDER, s, 54 + n * 22, 58 + n * 22, 66 + n * 24)
  setLut(ASH, s, 126 + n * 34, 128 + n * 32, 132 + n * 32)
  setLut(WATER, s, 18 + n * 16, 134 + n * 28, 214 + n * 30)
  setLut(OIL, s, 138 + n * 26, 98 + n * 22, 24 + n * 14)
  setLut(LAVA, s, 245 + n * 18, 102 + n * 52, 18 + n * 20)
  setLut(STEAM, s, 184 + n * 36, 204 + n * 34, 222 + n * 28)
  setLut(SMOKE, s, 64 + n * 24, 68 + n * 24, 76 + n * 24)
  setLut(FIRE, s, 255, 148 + n * 70, 28 + n * 30)
  setLut(SOURCE, s, 16 + n * 12, 185 + n * 30, 129 + n * 24)
}

const THERMAL_STOPS = [
  [-60, 36, 110, 225],
  [-10, 56, 189, 248],
  [20, 18, 24, 34],
  [55, 16, 118, 98],
  [105, 16, 185, 129],
  [260, 217, 119, 6],
  [600, 249, 115, 22],
  [1050, 253, 204, 71],
  [1500, 255, 250, 230],
]

const THERMAL_MIN = -60
const THERMAL_MAX = 1500
const THERMAL_SIZE = 1024
const THERMAL_LUT = new Uint8Array(THERMAL_SIZE * 3)

for (let i = 0; i < THERMAL_SIZE; i++) {
  const t = THERMAL_MIN + ((THERMAL_MAX - THERMAL_MIN) * i) / (THERMAL_SIZE - 1)
  let s0 = THERMAL_STOPS[0]
  let s1 = THERMAL_STOPS[THERMAL_STOPS.length - 1]
  for (let k = 0; k < THERMAL_STOPS.length - 1; k++) {
    if (t >= THERMAL_STOPS[k][0] && t <= THERMAL_STOPS[k + 1][0]) {
      s0 = THERMAL_STOPS[k]
      s1 = THERMAL_STOPS[k + 1]
      break
    }
  }
  const span = s1[0] - s0[0] || 1
  const u = Math.max(0, Math.min(1, (t - s0[0]) / span))
  THERMAL_LUT[i * 3] = clampByte(s0[1] + (s1[1] - s0[1]) * u)
  THERMAL_LUT[i * 3 + 1] = clampByte(s0[2] + (s1[2] - s0[2]) * u)
  THERMAL_LUT[i * 3 + 2] = clampByte(s0[3] + (s1[3] - s0[3]) * u)
}

function writeCellPixel(pixels, pOff, m, shade, temp, flags, life, yRatio, view, tick) {
  if (view === VIEW_THERMAL) {
    const norm = (temp - THERMAL_MIN) / (THERMAL_MAX - THERMAL_MIN)
    const idx = (norm <= 0 ? 0 : norm >= 1 ? THERMAL_SIZE - 1 : (norm * (THERMAL_SIZE - 1)) | 0) * 3
    let r = THERMAL_LUT[idx]
    let g = THERMAL_LUT[idx + 1]
    let b = THERMAL_LUT[idx + 2]
    if (m !== EMPTY) {
      const mod = 0.86 + (shade / 255) * 0.28
      r = clampByte(r * mod + 10)
      g = clampByte(g * mod + 10)
      b = clampByte(b * mod + 12)
    }
    const glow = temp > 500 ? Math.min(255, ((temp - 500) * 0.22) | 0) : 0
    pixels[pOff] = r
    pixels[pOff + 1] = g
    pixels[pOff + 2] = b
    pixels[pOff + 3] = glow
    return
  }

  if (m === EMPTY) {
    let r = 11 + yRatio * 6
    let g = 14 + yRatio * 8
    let b = 20 + yRatio * 11
    let glow = 0
    if (temp > AMBIENT + 18) {
      const h = Math.min(1, (temp - AMBIENT - 18) / 550)
      r += h * 58
      g += h * 24
      b += h * 6
      glow = (h * 45) | 0
    } else if (temp < AMBIENT - 8) {
      const c = Math.min(1, (AMBIENT - 8 - temp) / 60)
      r += c * 8
      g += c * 22
      b += c * 38
    }
    pixels[pOff] = r | 0
    pixels[pOff + 1] = g | 0
    pixels[pOff + 2] = b | 0
    pixels[pOff + 3] = glow
    return
  }

  const lutOff = (m * 256 + shade) * 3
  let r = BASE_LUT[lutOff]
  let g = BASE_LUT[lutOff + 1]
  let b = BASE_LUT[lutOff + 2]
  let glow = 0

  if (m === FIRE) {
    const flick = ((shade + tick * 19) & 63) / 63
    const hot = Math.min(1, Math.max(0, (temp - 320) / 780))
    r = 255
    g = clampByte(92 + hot * 128 + flick * 32)
    b = clampByte(14 + hot * hot * 115 + flick * 18)
    glow = clampByte(170 + hot * 85)
  } else if (m === LAVA) {
    const crust = Math.min(1, Math.max(0, (temp - 980) / 480))
    const pulse = ((shade + tick * 7) & 31) / 31
    r = clampByte(165 + crust * 90)
    g = clampByte(38 + crust * 116 + pulse * 18)
    b = clampByte(10 + crust * crust * 44)
    glow = clampByte(120 + crust * 125)
  } else if (m === SOURCE) {
    const emitOff = ((life > 1 && life < MATERIAL_COUNT ? life : SOURCE) * 256 + 160) * 3
    r = clampByte(BASE_LUT[emitOff] * 0.65 + 20)
    g = clampByte(BASE_LUT[emitOff + 1] * 0.65 + 95)
    b = clampByte(BASE_LUT[emitOff + 2] * 0.65 + 75)
    glow = 95
  } else if (m === STEAM || m === SMOKE) {
    const bgR = 11 + yRatio * 6
    const bgG = 14 + yRatio * 8
    const bgB = 20 + yRatio * 11
    const alpha = m === STEAM ? 0.42 : Math.min(0.58, 0.18 + (life / 320) * 0.4)
    r = clampByte(bgR + (r - bgR) * alpha)
    g = clampByte(bgG + (g - bgG) * alpha)
    b = clampByte(bgB + (b - bgB) * alpha)
  } else if (flags & BURNING) {
    const flick = ((shade + tick * 23) & 31) / 31
    r = clampByte(r * 0.35 + 215 + flick * 35)
    g = clampByte(g * 0.25 + 88 + flick * 52)
    b = clampByte(b * 0.2 + 16)
    glow = clampByte(145 + flick * 70)
  } else if (temp > 340) {
    const h = Math.min(1, (temp - 340) / 950)
    r = clampByte(r + (255 - r) * Math.min(1, h * 1.35))
    g = clampByte(g + (185 - g) * (h * h * 0.95))
    b = clampByte(b + (95 - b) * (h * h * h * 0.7))
    glow = clampByte(h * 195)
  } else if (m === WATER && temp > 75) {
    const boil = Math.min(1, (temp - 75) / 26)
    r = clampByte(r + boil * 38)
    g = clampByte(g + boil * 44)
    b = clampByte(b + boil * 32)
  }

  if (view === VIEW_ENGINE) {
    r = (r * 0.58) | 0
    g = (g * 0.58) | 0
    b = (b * 0.62) | 0
    glow = (glow * 0.35) | 0
  }

  pixels[pOff] = r
  pixels[pOff + 1] = g
  pixels[pOff + 2] = b
  pixels[pOff + 3] = glow
}

export function rasterizeWorld(world, pixels, view = VIEW_NORMAL) {
  const { W, H, S, type, shade, temp, flags, life, tick } = world
  let pOff = 0
  for (let y = 0; y < H; y++) {
    const yRatio = y / H
    let i = (y + 1) * S + 1
    for (let x = 0; x < W; x++, i++, pOff += 4) {
      writeCellPixel(pixels, pOff, type[i], shade[i], temp[i], flags[i], life[i], yRatio, view, tick)
    }
  }

  const n = world.particleCount
  for (let p = 0; p < n; p++) {
    const x = Math.round(world.px[p])
    const y = Math.round(world.py[p])
    if (x < 0 || y < 0 || x >= W || y >= H) continue
    const off = (y * W + x) * 4
    writeCellPixel(
      pixels,
      off,
      world.ptype[p],
      world.pshade[p],
      world.ptemp[p],
      world.pflags[p],
      world.plife[p],
      y / H,
      view,
      tick,
    )
    if (pixels[off + 3] < 110 && world.ptemp[p] > 220) pixels[off + 3] = 160
  }
}
