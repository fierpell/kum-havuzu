import { mulberry32 } from './rng.js'
import {
  EMPTY, BORDER, STONE, WOOD, METAL, ICE, GUNPOWDER, ASH, SMOKE, FIRE, SOURCE,
  MATERIAL_COUNT, STATIC, POWDER, LIQUID, GAS, AMBIENT, BURNING, OXY_MAX, OXY_LIMIT,
  PHASE, CAP, INVCAP, RELAX, SPAWN_TEMP, SPREAD, FLUID, SLIP, PAINT_DENSITY, LIFE_MIN, LIFE_MAX,
  UP_AT, UP_TO, UP_LATENT, DOWN_AT, DOWN_TO, DOWN_LATENT, IGNITE, FLAME, BURN_HEAT, FUEL_MIN,
  FUEL_MAX, BURN_SPAWN, ASH_P, SMOKE_P, EXTINGUISH, EXPLOSIVE, CATCH, RULE_LO, RULE_HI, KPAIR, DISPLACE,
} from './materials.js'

export const CHUNK_SHIFT = 5
export const CHUNK = 1 << CHUNK_SHIFT

export const TOOL_ADD = 0
export const TOOL_ERASE = 1
export const TOOL_HEAT = 2
export const TOOL_COOL = 3
export const TOOL_SOURCE = 4

const GRAVITY = 3
const MAX_SPEED = 128
const SINK_SPEED = 20
const FIRE_MIN_TEMP = 260
const FIRE_HEAT = 45
const FIRE_MAX_TEMP = 1100
const CONVECTION = 0.18
const OXY_DIFFUSION = 0.26
const OXY_USE = 0.55
const BURNT_AIR = 7.5
const SMOKE_AIR = 7.2
const MIN_TEMP = -120
const MAX_TEMP = 3000
const TOOL_STEP = 14
const MAX_PARTICLES = 6000
const PARTICLE_GRAVITY = 0.2
const PARTICLE_DRAG = 0.985

const SOURCE_DOWN = [0, 1, -1, 1, 1, 1, -1, 0, 1, 0]
const SOURCE_UP = [0, -1, -1, -1, 1, -1, -1, 0, 1, 0]

function clampByte(v) {
  return v < 0 ? 0 : v > 255 ? 255 : v | 0
}

export class World {
  constructor(width, height, seed = 1) {
    this.W = width | 0
    this.H = height | 0
    this.S = this.W + 2
    this.N = this.S * (this.H + 2)
    const N = this.N
    this.type = new Uint8Array(N)
    this.temp = new Float32Array(N).fill(AMBIENT)
    this.latent = new Float32Array(N)
    this.life = new Uint16Array(N)
    this.shade = new Uint8Array(N)
    this.vel = new Uint8Array(N)
    this.flags = new Uint8Array(N)
    this.stamp = new Uint16Array(N)

    this.cw = Math.ceil(this.W / CHUNK)
    this.ch = Math.ceil(this.H / CHUNK)
    const C = this.cw * this.ch
    this.chunkCount = C
    this.active = new Uint8Array(C)
    this.rx0 = new Int16Array(C)
    this.rx1 = new Int16Array(C)
    this.ry0 = new Int16Array(C)
    this.ry1 = new Int16Array(C)
    this.nActive = new Uint8Array(C)
    this.nrx0 = new Int16Array(C)
    this.nrx1 = new Int16Array(C)
    this.nry0 = new Int16Array(C)
    this.nry1 = new Int16Array(C)
    this.tActive = new Uint8Array(C)
    this.ntActive = new Uint8Array(C)

    this.px = new Float32Array(MAX_PARTICLES)
    this.py = new Float32Array(MAX_PARTICLES)
    this.pvx = new Float32Array(MAX_PARTICLES)
    this.pvy = new Float32Array(MAX_PARTICLES)
    this.ptemp = new Float32Array(MAX_PARTICLES)
    this.ptype = new Uint8Array(MAX_PARTICLES)
    this.pshade = new Uint8Array(MAX_PARTICLES)
    this.pflags = new Uint8Array(MAX_PARTICLES)
    this.plife = new Uint16Array(MAX_PARTICLES)
    this.particleCount = 0

    this.explosions = []
    this.tick = 0
    this.steps = 0
    this.seed = seed >>> 0
    this.rnd = mulberry32(this.seed)
    this.timing = { move: 0, heat: 0, particles: 0 }

    this.buildBorder()
    this.wakeAll()
  }

  buildBorder() {
    const { S, H, type } = this
    for (let x = 0; x < S; x++) {
      type[x] = BORDER
      type[(H + 1) * S + x] = BORDER
    }
    for (let y = 0; y < H + 2; y++) {
      type[y * S] = BORDER
      type[y * S + S - 1] = BORDER
    }
  }

  reset(seed = this.seed) {
    this.type.fill(EMPTY)
    this.temp.fill(AMBIENT)
    this.latent.fill(0)
    this.life.fill(0)
    this.shade.fill(0)
    this.vel.fill(0)
    this.flags.fill(0)
    this.stamp.fill(0)
    this.particleCount = 0
    this.explosions.length = 0
    this.tick = 0
    this.steps = 0
    this.seed = seed >>> 0
    this.rnd = mulberry32(this.seed)
    this.buildBorder()
    this.wakeAll()
  }

  idx(x, y) {
    return (y + 1) * this.S + x + 1
  }

  inside(x, y) {
    return x >= 0 && y >= 0 && x < this.W && y < this.H
  }

  randRange(a, b) {
    return a + ((this.rnd() * (b - a + 1)) | 0)
  }

  wakeAll() {
    const { cw, ch, W, H } = this
    for (let cy = 0; cy < ch; cy++) {
      for (let cx = 0; cx < cw; cx++) {
        const c = cy * cw + cx
        this.nActive[c] = 1
        this.tActive[c] = 1
        this.ntActive[c] = 1
        this.nrx0[c] = cx << CHUNK_SHIFT
        this.nry0[c] = cy << CHUNK_SHIFT
        this.nrx1[c] = Math.min(W - 1, (cx << CHUNK_SHIFT) + CHUNK - 1)
        this.nry1[c] = Math.min(H - 1, (cy << CHUNK_SHIFT) + CHUNK - 1)
      }
    }
  }

  mark(c, x0, y0, x1, y1) {
    this.ntActive[c] = 1
    if (this.nActive[c] === 0) {
      this.nActive[c] = 1
      this.nrx0[c] = x0
      this.nrx1[c] = x1
      this.nry0[c] = y0
      this.nry1[c] = y1
      return
    }
    if (x0 < this.nrx0[c]) this.nrx0[c] = x0
    if (x1 > this.nrx1[c]) this.nrx1[c] = x1
    if (y0 < this.nry0[c]) this.nry0[c] = y0
    if (y1 > this.nry1[c]) this.nry1[c] = y1
  }

  wake(x, y) {
    const W = this.W
    const H = this.H
    const xa = x > 0 ? x - 1 : 0
    const xb = x < W - 1 ? x + 1 : W - 1
    const ya = y > 0 ? y - 1 : 0
    const yb = y < H - 1 ? y + 1 : H - 1
    const cxa = xa >> CHUNK_SHIFT
    const cxb = xb >> CHUNK_SHIFT
    const cya = ya >> CHUNK_SHIFT
    const cyb = yb >> CHUNK_SHIFT
    if (cxa === cxb && cya === cyb) {
      this.mark(cya * this.cw + cxa, xa, ya, xb, yb)
      return
    }
    for (let cy = cya; cy <= cyb; cy++) {
      const by0 = cy << CHUNK_SHIFT
      const by1 = by0 + CHUNK - 1
      const ly0 = ya > by0 ? ya : by0
      const ly1 = yb < by1 ? yb : by1
      for (let cx = cxa; cx <= cxb; cx++) {
        const bx0 = cx << CHUNK_SHIFT
        const bx1 = bx0 + CHUNK - 1
        this.mark(cy * this.cw + cx, xa > bx0 ? xa : bx0, ly0, xb < bx1 ? xb : bx1, ly1)
      }
    }
  }

  keep(x, y) {
    this.mark((y >> CHUNK_SHIFT) * this.cw + (x >> CHUNK_SHIFT), x, y, x, y)
  }

  wakeIndex(i) {
    this.wake((i % this.S) - 1, ((i / this.S) | 0) - 1)
  }

  swap(a, b) {
    const type = this.type
    const temp = this.temp
    const latent = this.latent
    const life = this.life
    const shade = this.shade
    const vel = this.vel
    const flags = this.flags
    let u = type[a]; type[a] = type[b]; type[b] = u
    let f = temp[a]; temp[a] = temp[b]; temp[b] = f
    f = latent[a]; latent[a] = latent[b]; latent[b] = f
    u = life[a]; life[a] = life[b]; life[b] = u
    u = shade[a]; shade[a] = shade[b]; shade[b] = u
    u = vel[a]; vel[a] = vel[b]; vel[b] = u
    u = flags[a]; flags[a] = flags[b]; flags[b] = u
  }

  patternShade(m, x, y) {
    const r = this.rnd()
    if (m === WOOD) return clampByte(128 + 46 * Math.sin(y * 0.55 + Math.sin(x * 0.07) * 2.2) + (r - 0.5) * 44)
    if (m === METAL) return clampByte(132 + 30 * Math.sin((x + y * 0.35) * 0.22) + (r - 0.5) * 18)
    if (m === ICE) return clampByte(130 + 34 * Math.sin((x - y) * 0.35) + (r - 0.5) * 40)
    if (m === STONE) return r < 0.05 ? (r * 500) | 0 : clampByte(60 + r * 170)
    return (r * 256) | 0
  }

  place(i, x, y, m, temperature = SPAWN_TEMP[m]) {
    this.type[i] = m
    this.temp[i] = temperature
    this.latent[i] = 0
    this.flags[i] = 0
    this.vel[i] = 0
    this.life[i] = LIFE_MAX[m] ? this.randRange(LIFE_MIN[m], LIFE_MAX[m]) : 0
    this.shade[i] = this.patternShade(m, x, y)
    this.wake(x, y)
  }

  clearCell(i, keepTemp, airDeficit = 0) {
    this.type[i] = EMPTY
    this.latent[i] = airDeficit
    this.life[i] = 0
    this.flags[i] = 0
    this.vel[i] = 0
    if (!keepTemp) this.temp[i] = AMBIENT
  }

  setFire(i, temperature, life) {
    this.type[i] = FIRE
    this.temp[i] = temperature
    this.latent[i] = 0
    this.life[i] = life
    this.flags[i] = 0
    this.vel[i] = 0
    this.shade[i] = (this.rnd() * 256) | 0
  }

  set(x, y, m, temperature) {
    if (!this.inside(x, y)) return
    const i = this.idx(x, y)
    if (m === EMPTY) {
      this.clearCell(i, false)
      this.wake(x, y)
      return
    }
    this.place(i, x, y, m, temperature ?? SPAWN_TEMP[m])
  }

  setSource(x, y, emits) {
    if (!this.inside(x, y)) return
    const i = this.idx(x, y)
    this.place(i, x, y, SOURCE, AMBIENT)
    this.life[i] = emits
  }

  fillRect(x0, y0, x1, y1, m, chance = 1, temperature) {
    const xa = Math.max(0, Math.min(x0, x1) | 0)
    const xb = Math.min(this.W - 1, Math.max(x0, x1) | 0)
    const ya = Math.max(0, Math.min(y0, y1) | 0)
    const yb = Math.min(this.H - 1, Math.max(y0, y1) | 0)
    for (let y = ya; y <= yb; y++) {
      for (let x = xa; x <= xb; x++) {
        if (chance < 1 && this.rnd() >= chance) continue
        this.set(x, y, m, temperature)
      }
    }
  }

  fillCircle(cx, cy, r, m, chance = 1, temperature) {
    const r2 = r * r + r * 0.8
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (dx * dx + dy * dy > r2) continue
        if (chance < 1 && this.rnd() >= chance) continue
        this.set(Math.round(cx + dx), Math.round(cy + dy), m, temperature)
      }
    }
  }

  line(x0, y0, x1, y1, thickness, m) {
    const len = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1)
    const r = Math.max(0, (thickness - 1) / 2)
    for (let s = 0; s <= len; s++) {
      const x = x0 + ((x1 - x0) * s) / len
      const y = y0 + ((y1 - y0) * s) / len
      if (r < 0.5) this.set(Math.round(x), Math.round(y), m)
      else this.fillCircle(x, y, Math.round(r), m)
    }
  }

  paint(cx, cy, radius, m, tool = TOOL_ADD) {
    const r = Math.max(0, radius | 0)
    const r2 = r * r + r * 0.8
    const density = r <= 1 ? 1 : PAINT_DENSITY[m]
    for (let dy = -r; dy <= r; dy++) {
      const y = cy + dy
      if (y < 0 || y >= this.H) continue
      for (let dx = -r; dx <= r; dx++) {
        const x = cx + dx
        if (x < 0 || x >= this.W || dx * dx + dy * dy > r2) continue
        const i = this.idx(x, y)
        const t = this.type[i]
        if (tool === TOOL_ADD) {
          if (t === EMPTY && (density >= 1 || this.rnd() < density)) this.place(i, x, y, m)
        } else if (tool === TOOL_ERASE) {
          if (t !== EMPTY) {
            this.clearCell(i, false)
            this.wake(x, y)
          }
        } else if (tool === TOOL_HEAT) {
          const v = this.temp[i] + TOOL_STEP
          this.temp[i] = v > MAX_TEMP ? MAX_TEMP : v
          this.wake(x, y)
        } else if (tool === TOOL_COOL) {
          const v = this.temp[i] - TOOL_STEP
          this.temp[i] = v < MIN_TEMP ? MIN_TEMP : v
          this.wake(x, y)
        } else if (tool === TOOL_SOURCE) {
          if (t === EMPTY || t === SOURCE) {
            this.place(i, x, y, SOURCE, AMBIENT)
            this.life[i] = m
          }
        }
      }
    }
  }

  paintLine(x0, y0, x1, y1, radius, m, tool = TOOL_ADD) {
    const dist = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))
    const stepSize = Math.max(1, radius * 0.5)
    const steps = Math.max(1, Math.ceil(dist / stepSize))
    for (let s = 1; s <= steps; s++) {
      const x = Math.round(x0 + ((x1 - x0) * s) / steps)
      const y = Math.round(y0 + ((y1 - y0) * s) / steps)
      this.paint(x, y, radius, m, tool)
    }
  }

  step() {
    this.tick = (this.tick + 1) & 0xffff
    if (this.tick === 0) this.tick = 1
    this.steps++
    let a = this.active
    this.active = this.nActive
    this.nActive = a
    this.nActive.fill(0)
    let r = this.rx0; this.rx0 = this.nrx0; this.nrx0 = r
    r = this.rx1; this.rx1 = this.nrx1; this.nrx1 = r
    r = this.ry0; this.ry0 = this.nry0; this.nry0 = r
    r = this.ry1; this.ry1 = this.nry1; this.nry1 = r
    let ta = this.tActive
    this.tActive = this.ntActive
    this.ntActive = ta
    this.ntActive.fill(0)

    const t0 = performance.now()
    this.updateMovement()
    const t1 = performance.now()
    this.updateThermal()
    if (this.explosions.length) this.processExplosions()
    const t2 = performance.now()
    if (this.particleCount) this.updateParticles()
    const t3 = performance.now()
    this.timing.move = t1 - t0
    this.timing.heat = t2 - t1
    this.timing.particles = t3 - t2
  }

  updateMovement() {
    const { cw, ch, H, active, rx0, rx1, ry0, ry1 } = this
    const parity = this.tick & 1
    for (let cy = ch - 1; cy >= 0; cy--) {
      const yTop = cy << CHUNK_SHIFT
      const yBottom = Math.min(H - 1, yTop + CHUNK - 1)
      const rowBase = cy * cw
      for (let y = yBottom; y >= yTop; y--) {
        const ltr = ((y ^ parity) & 1) === 0
        for (let k = 0; k < cw; k++) {
          const c = rowBase + (ltr ? k : cw - 1 - k)
          if (active[c] === 0 || y < ry0[c] || y > ry1[c]) continue
          const xa = rx0[c]
          const xb = rx1[c]
          if (ltr) for (let x = xa; x <= xb; x++) this.updateCell(x, y)
          else for (let x = xb; x >= xa; x--) this.updateCell(x, y)
        }
      }
    }
  }

  updateCell(x, y) {
    const i = (y + 1) * this.S + x + 1
    const t = this.type[i]
    if (t === EMPTY || this.stamp[i] === this.tick) return
    const ph = PHASE[t]
    if (ph === POWDER) this.updateFalling(i, x, y, t, false)
    else if (ph === LIQUID) this.updateFalling(i, x, y, t, true)
    else if (ph === GAS) {
      if (t === FIRE) this.updateFire(i, x, y)
      else this.updateGas(i, x, y, t)
    } else if (t === SOURCE) this.updateSource(i, x, y)
    else if (this.flags[i] & BURNING) this.burn(i, x, y, t)
  }

  passable(t) {
    return t === EMPTY || PHASE[t] === GAS
  }

  canFlow(i, t) {
    const type = this.type
    const S = this.S
    const below = type[i + S]
    if (below === EMPTY || PHASE[below] === GAS || DISPLACE[(t << 4) | below] > 0) return true
    const l = type[i - 1]
    const r = type[i + 1]
    return l === EMPTY || r === EMPTY || PHASE[l] === GAS || PHASE[r] === GAS
  }

  updateFalling(i, x, y, t, liquid) {
    const S = this.S
    const type = this.type
    const rnd = this.rnd
    const burning = this.flags[i] & BURNING

    if (liquid && FLUID[t] < 1 && rnd() > FLUID[t]) {
      if (this.canFlow(i, t)) this.keep(x, y)
      if (burning) this.burn(i, x, y, t)
      return
    }

    let v = this.vel[i] + GRAVITY
    if (v > MAX_SPEED) v = MAX_SPEED
    let steps = v >> 4
    if (steps < 1) steps = 1
    let cur = i
    let cy = y
    for (let s = 0; s < steps; s++) {
      const b = cur + S
      const tb = type[b]
      if (tb === EMPTY || PHASE[tb] === GAS) {
        this.swap(cur, b)
        cur = b
        cy++
        continue
      }
      const p = DISPLACE[(t << 4) | tb]
      if (p > 0) {
        if (rnd() < p) {
          this.swap(cur, b)
          cur = b
          cy++
          if (v > SINK_SPEED) v = SINK_SPEED
        } else if (cur === i) {
          this.keep(x, y)
        }
      }
      break
    }
    if (cur !== i) {
      this.vel[cur] = v
      this.stamp[cur] = this.tick
      this.wake(x, y)
      this.wake(x, cy)
      if (burning) this.burn(cur, x, cy, t)
      return
    }

    this.vel[i] = 0
    if (!liquid && SLIP[t] < 1 && rnd() > SLIP[t]) {
      if (burning) this.burn(i, x, y, t)
      return
    }

    const dir = rnd() < 0.5 ? -1 : 1
    for (let n = 0; n < 2; n++) {
      const dx = n === 0 ? dir : -dir
      const d = i + S + dx
      const td = type[d]
      let ok = td === EMPTY || PHASE[td] === GAS
      if (!ok) {
        const p = DISPLACE[(t << 4) | td]
        if (p > 0) {
          ok = rnd() < p
          if (!ok) this.keep(x, y)
        }
      }
      if (!ok) continue
      const side = type[i + dx]
      if (side !== EMPTY && PHASE[side] !== GAS && PHASE[side] !== LIQUID) continue
      this.swap(i, d)
      this.stamp[d] = this.tick
      this.wake(x, y)
      this.wake(x + dx, y + 1)
      if (burning) this.burn(d, x + dx, y + 1, t)
      return
    }

    if (liquid) {
      const dirUp = dir
      const u = i - S
      const tu = type[u]
      const pu = DISPLACE[(tu << 4) | t]
      if (pu > 0 && this.stamp[u] !== this.tick) {
        if (rnd() < pu) {
          this.swap(i, u)
          this.stamp[u] = this.tick
          this.stamp[i] = this.tick
          this.wake(x, y)
          this.wake(x, y - 1)
          if (burning) this.burn(u, x, y - 1, t)
          return
        }
        this.keep(x, y)
      }
      for (let n = 0; n < 2; n++) {
        const dx = n === 0 ? dirUp : -dirUp
        const ud = i - S + dx
        const tud = type[ud]
        const pud = DISPLACE[(tud << 4) | t]
        if (pud > 0 && this.stamp[ud] !== this.tick) {
          if (rnd() < pud * 0.85) {
            this.swap(i, ud)
            this.stamp[ud] = this.tick
            this.stamp[i] = this.tick
            this.wake(x, y)
            this.wake(x + dx, y - 1)
            if (burning) this.burn(ud, x + dx, y - 1, t)
            return
          }
          this.keep(x, y)
        }
      }
      const moved = this.spread(i, x, y, t, dir)
      if (moved >= 0) {
        if (burning) this.burn(moved, (moved % S) - 1, y, t)
        return
      }
    }
    if (burning) this.burn(i, x, y, t)
  }

  spread(i, x, y, t, dir) {
    const S = this.S
    const type = this.type
    const above = type[i - S]
    const supported = PHASE[above] === LIQUID
    const reach = SPREAD[t]
    for (let n = 0; n < 2; n++) {
      const dx = n === 0 ? dir : -dir
      const behind = type[i - dx]
      if (!supported && PHASE[behind] !== LIQUID) continue
      let dest = -1
      let off = 0
      for (let k = 1; k <= reach; k++) {
        const j = i + dx * k
        const tj = type[j]
        if (tj === EMPTY || PHASE[tj] === GAS) {
          dest = j
          off = dx * k
          const under = type[j + S]
          if (under === EMPTY || PHASE[under] === GAS) break
          continue
        }
        if (PHASE[tj] === LIQUID && tj !== t) {
          const p = DISPLACE[(t << 4) | tj]
          if (p > 0) {
            if (this.rnd() < p * 0.5) {
              dest = j
              off = dx * k
            } else {
              this.keep(x, y)
            }
          }
        }
        break
      }
      if (dest >= 0) {
        this.swap(i, dest)
        this.stamp[dest] = this.tick
        this.wake(x, y)
        this.wake(x + off, y)
        return dest
      }
    }
    return -1
  }

  updateGas(i, x, y, t) {
    const S = this.S
    const type = this.type
    const rnd = this.rnd
    if (t === SMOKE) {
      const l = this.life[i]
      if (l <= 1) {
        this.clearCell(i, true, SMOKE_AIR)
        this.wake(x, y)
        return
      }
      this.life[i] = l - 1
    }
    let dest = -1
    let nx = x
    let ny = y
    if (rnd() < 0.78) {
      const u = i - S
      const tu = type[u]
      const p = tu === EMPTY ? 1 : DISPLACE[(t << 4) | tu]
      if (p >= 1 || (p > 0 && rnd() < p)) {
        dest = u
        ny = y - 1
      } else {
        const dx = rnd() < 0.5 ? -1 : 1
        if (type[u + dx] === EMPTY) {
          dest = u + dx
          nx = x + dx
          ny = y - 1
        } else if (type[u - dx] === EMPTY) {
          dest = u - dx
          nx = x - dx
          ny = y - 1
        }
      }
    }
    if (dest < 0) {
      const dx = rnd() < 0.5 ? -1 : 1
      if (type[i + dx] === EMPTY) {
        dest = i + dx
        nx = x + dx
      }
    }
    if (dest >= 0) {
      this.swap(i, dest)
      this.stamp[dest] = this.tick
      this.wake(x, y)
      this.wake(nx, ny)
    } else {
      this.keep(x, y)
    }
  }

  updateFire(i, x, y) {
    const S = this.S
    const type = this.type
    const rnd = this.rnd
    const l = this.life[i]
    if (l <= 1 || this.temp[i] < FIRE_MIN_TEMP) {
      if (rnd() < 0.3) {
        this.type[i] = SMOKE
        this.life[i] = this.randRange(120, 240)
        this.latent[i] = 0
      } else {
        this.clearCell(i, true, BURNT_AIR)
      }
      this.wake(x, y)
      return
    }
    this.life[i] = l - 1
    if (this.temp[i] < FIRE_MAX_TEMP) this.temp[i] += FIRE_HEAT
    const rise = this.heatFuel(i) ? 0.22 : 0.62
    let dest = -1
    let nx = x
    let ny = y
    const r = rnd()
    if (r < rise) {
      const u = i - S
      if (type[u] === EMPTY) {
        dest = u
        ny = y - 1
      }
    } else if (r < rise + 0.26) {
      const dx = rnd() < 0.5 ? -1 : 1
      const u = i - S + dx
      if (type[u] === EMPTY) {
        dest = u
        nx = x + dx
        ny = y - 1
      }
    } else if (r < rise + 0.38) {
      const dx = rnd() < 0.5 ? -1 : 1
      if (type[i + dx] === EMPTY) {
        dest = i + dx
        nx = x + dx
      }
    }
    if (dest >= 0) {
      this.swap(i, dest)
      this.stamp[dest] = this.tick
      this.wake(x, y)
      this.wake(nx, ny)
    } else {
      this.keep(x, y)
    }
  }

  heatFuel(i) {
    const type = this.type
    const S = this.S
    let touching = false
    for (let n = 0; n < 4; n++) {
      const j = n === 0 ? i - S : n === 1 ? i + S : n === 2 ? i - 1 : i + 1
      const t = type[j]
      if (IGNITE[t] > 0) {
        touching = true
        if ((this.flags[j] & BURNING) === 0) this.temp[j] += CATCH[t]
      }
    }
    return touching
  }

  updateSource(i, x, y) {
    const m = this.life[i]
    if (m > BORDER && m < MATERIAL_COUNT && m !== SOURCE && this.rnd() < 0.5) {
      const dirs = PHASE[m] === GAS ? SOURCE_UP : SOURCE_DOWN
      for (let n = 0; n < dirs.length; n += 2) {
        const dx = dirs[n]
        const dy = dirs[n + 1]
        const j = i + dy * this.S + dx
        if (this.type[j] === EMPTY) {
          this.place(j, x + dx, y + dy, m)
          break
        }
      }
    }
    this.keep(x, y)
  }

  airNeighbor(i) {
    const type = this.type
    const latent = this.latent
    const S = this.S
    let j = i - S
    if (type[j] === EMPTY && latent[j] < OXY_LIMIT) return j
    const flip = this.rnd() < 0.5
    j = flip ? i - 1 : i + 1
    if (type[j] === EMPTY && latent[j] < OXY_LIMIT) return j
    j = flip ? i + 1 : i - 1
    if (type[j] === EMPTY && latent[j] < OXY_LIMIT) return j
    j = i + S
    if (type[j] === EMPTY && latent[j] < OXY_LIMIT) return j
    return -1
  }

  emptyNeighbor(i) {
    const type = this.type
    const S = this.S
    if (type[i - S] === EMPTY) return i - S
    const flip = this.rnd() < 0.5
    if (type[flip ? i - 1 : i + 1] === EMPTY) return flip ? i - 1 : i + 1
    if (type[flip ? i + 1 : i - 1] === EMPTY) return flip ? i + 1 : i - 1
    if (type[i + S] === EMPTY) return i + S
    return -1
  }

  burn(i, x, y, t) {
    const temp = this.temp
    const rnd = this.rnd
    if (EXPLOSIVE[t]) {
      const l = this.life[i]
      if (l <= 1) {
        this.life[i] = 0
        this.flags[i] = 0
        this.explosions.push(x, y)
        this.keep(x, y)
        return
      }
      this.life[i] = l - 1
      if (temp[i] < FLAME[t]) temp[i] = FLAME[t]
      if (rnd() < BURN_SPAWN[t]) {
        const j = this.emptyNeighbor(i)
        if (j >= 0) {
          this.setFire(j, FLAME[t], this.randRange(4, 10))
          this.wakeIndex(j)
        }
      }
      this.keep(x, y)
      return
    }
    if (temp[i] < EXTINGUISH[t]) {
      this.flags[i] &= ~BURNING
      this.wake(x, y)
      return
    }
    const air = this.airNeighbor(i)
    if (air < 0) {
      temp[i] -= 18
      if (temp[i] < IGNITE[t] || rnd() < 0.22) {
        this.flags[i] &= ~BURNING
        this.wake(x, y)
      } else {
        this.keep(x, y)
      }
      return
    }
    this.latent[air] += OXY_USE
    if (temp[i] < FLAME[t]) {
      const v = temp[i] + BURN_HEAT[t]
      temp[i] = v > FLAME[t] ? FLAME[t] : v
    }
    if (rnd() < BURN_SPAWN[t]) {
      this.setFire(air, Math.max(temp[air], FLAME[t]), this.randRange(8, 24))
      this.wakeIndex(air)
    }
    const l = this.life[i]
    if (l <= 1) {
      const r = rnd()
      if (r < ASH_P[t]) {
        this.place(i, x, y, ASH, temp[i])
      } else if (r < ASH_P[t] + SMOKE_P[t]) {
        this.place(i, x, y, SMOKE, temp[i])
      } else {
        this.clearCell(i, true, BURNT_AIR)
        this.wake(x, y)
      }
      return
    }
    this.life[i] = l - 1
    this.keep(x, y)
  }

  wakeThermalChunk(cx, cy) {
    const { cw, ch, ntActive } = this
    ntActive[cy * cw + cx] = 1
    if (cx > 0) ntActive[cy * cw + cx - 1] = 1
    if (cx < cw - 1) ntActive[cy * cw + cx + 1] = 1
    if (cy > 0) ntActive[(cy - 1) * cw + cx] = 1
    if (cy < ch - 1) ntActive[(cy + 1) * cw + cx] = 1
  }

  updateThermal() {
    const { W, H, S, cw, ch, type, temp, latent, flags, active, tActive } = this
    const airRelax = RELAX[EMPTY]
    for (let cy = 0; cy < ch; cy++) {
      const y0 = cy << CHUNK_SHIFT
      const y1 = Math.min(H, y0 + CHUNK)
      const rowBase = cy * cw
      for (let cx = 0; cx < cw; cx++) {
        const c = rowBase + cx
        if (tActive[c] === 0 && active[c] === 0) continue
        const x0 = cx << CHUNK_SHIFT
        const x1 = Math.min(W, x0 + CHUNK)
        let hot = 0
        for (let y = y0; y < y1; y++) {
          let i = (y + 1) * S + x0 + 1
          const edgeY = y === 0
          for (let x = x0; x < x1; x++, i++) {
            const ti = type[i]
            const r = i + 1
            const tr = type[r]
            let k = KPAIR[(ti << 4) | tr]
            if (k > 0) {
              const dt = temp[r] - temp[i]
              if (dt > 0.0005 || dt < -0.0005) {
                const q = k * dt
                temp[i] += q * INVCAP[ti]
                temp[r] -= q * INVCAP[tr]
              }
            }
            const d = i + S
            const td = type[d]
            k = KPAIR[(ti << 4) | td]
            if (k > 0) {
              const dt = temp[d] - temp[i]
              if (dt > 0.0005 || dt < -0.0005) {
                const q = k * dt
                temp[i] += q * INVCAP[ti]
                temp[d] -= q * INVCAP[td]
              }
            }
            if (ti === EMPTY) {
              if (tr === EMPTY) {
                const dl = latent[r] - latent[i]
                if (dl > 0.0005 || dl < -0.0005) {
                  const o = dl * OXY_DIFFUSION
                  latent[i] += o
                  latent[r] -= o
                }
              }
              if (td === EMPTY) {
                const dl = latent[d] - latent[i]
                if (dl > 0.0005 || dl < -0.0005) {
                  const o = dl * OXY_DIFFUSION
                  latent[i] += o
                  latent[d] -= o
                }
                const dt = temp[d] - temp[i]
                if (dt > 0.02) {
                  const conv = dt * CONVECTION
                  temp[i] += conv
                  temp[d] -= conv
                }
              }
              if (edgeY || x === 0 || x === W - 1) {
                latent[i] *= 0.65
              }
              const dAmb = AMBIENT - temp[i]
              if (dAmb > 0.04 || dAmb < -0.04) {
                temp[i] += dAmb * airRelax
                hot = 1
              } else if (dAmb !== 0) {
                temp[i] = AMBIENT
              }
              if (latent[i] > 0.015) hot = 1
              else if (latent[i] !== 0) latent[i] = 0
            } else {
              const rl = RELAX[ti]
              if (rl > 0) temp[i] += (AMBIENT - temp[i]) * rl
              const T = temp[i]
              const L = latent[i]
              if (T > AMBIENT + 0.06 || T < AMBIENT - 0.06 || L !== 0 || (flags[i] & BURNING) !== 0) {
                hot = 1
              }
              if (T >= RULE_HI[ti] || T <= RULE_LO[ti] || L !== 0) this.thermalRule(i, x, y, ti)
            }
          }
        }
        if (hot) this.wakeThermalChunk(cx, cy)
      }
    }
  }

  thermalRule(i, x, y, t) {
    const T = this.temp[i]
    if (IGNITE[t] > 0) {
      if ((this.flags[i] & BURNING) === 0 && T >= IGNITE[t]) {
        if (EXPLOSIVE[t] || this.airNeighbor(i) >= 0) {
          this.flags[i] |= BURNING
          if (this.life[i] === 0) this.life[i] = this.randRange(FUEL_MIN[t], FUEL_MAX[t])
          this.wake(x, y)
        }
      }
      return
    }
    const L = this.latent[i]
    const up = UP_TO[t]
    if (up !== 0 && (T > UP_AT[t] || L > 0)) {
      const at = UP_AT[t]
      const e = (T - at) * CAP[t] + L
      if (e >= UP_LATENT[t]) this.transform(i, x, y, up, at + (e - UP_LATENT[t]) * INVCAP[up])
      else if (e > 0) {
        this.temp[i] = at
        this.latent[i] = e
      } else {
        this.temp[i] = at + e * INVCAP[t]
        this.latent[i] = 0
      }
      return
    }
    const down = DOWN_TO[t]
    if (down !== 0 && (T < DOWN_AT[t] || L < 0)) {
      const at = DOWN_AT[t]
      const e = (T - at) * CAP[t] + L
      if (e <= -DOWN_LATENT[t]) this.transform(i, x, y, down, at + (e + DOWN_LATENT[t]) * INVCAP[down])
      else if (e < 0) {
        this.temp[i] = at
        this.latent[i] = e
      } else {
        this.temp[i] = at + e * INVCAP[t]
        this.latent[i] = 0
      }
    }
  }

  transform(i, x, y, to, temperature) {
    this.type[i] = to
    this.temp[i] = temperature
    this.latent[i] = 0
    this.flags[i] = 0
    this.vel[i] = 0
    this.life[i] = LIFE_MAX[to] ? this.randRange(LIFE_MIN[to], LIFE_MAX[to]) : 0
    this.wake(x, y)
  }

  processExplosions() {
    const list = this.explosions
    for (let n = 0; n < list.length; n += 2) this.explode(list[n], list[n + 1])
    list.length = 0
  }

  explode(cx, cy) {
    const { W, H, S, type, rnd } = this
    let count = 0
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        const x = cx + dx
        const y = cy + dy
        if (x >= 0 && y >= 0 && x < W && y < H && type[(y + 1) * S + x + 1] === GUNPOWDER) count++
      }
    }
    const radius = 2 + Math.round(count / 3.5)
    const r2 = radius * radius + radius
    for (let dy = -radius; dy <= radius; dy++) {
      const y = cy + dy
      if (y < 0 || y >= H) continue
      for (let dx = -radius; dx <= radius; dx++) {
        const x = cx + dx
        const d2 = dx * dx + dy * dy
        if (x < 0 || x >= W || d2 > r2) continue
        const i = (y + 1) * S + x + 1
        const t = type[i]
        const dist = Math.sqrt(d2)
        const f = 1 - dist / (radius + 1)
        if (dx === 0 && dy === 0) {
          this.setFire(i, 1400, this.randRange(10, 20))
        } else if (t === EMPTY) {
          if (rnd() < 0.2 + 0.6 * f) this.setFire(i, 900 + 500 * f, this.randRange(5, 16))
          else this.temp[i] += 500 * f
        } else if (t === GUNPOWDER) {
          if (this.temp[i] < 600) this.temp[i] = 600
        } else if (t !== BORDER && t !== SOURCE) {
          const ph = PHASE[t]
          if ((ph === POWDER || ph === LIQUID) && rnd() < 0.85 * f + 0.1) {
            const power = 2.2 + 3.5 * f
            const inv = 1 / (dist || 1)
            this.launch(
              i, x, y,
              dx * inv * power + (rnd() - 0.5) * 0.8,
              dy * inv * power - 1.2 * f - rnd() * 0.6,
            )
          } else if (ph !== GAS) {
            this.temp[i] += 350 * f
          }
        }
        this.wake(x, y)
      }
    }
  }

  launch(i, x, y, vx, vy) {
    if (this.particleCount >= MAX_PARTICLES) {
      this.temp[i] += 200
      return
    }
    const p = this.particleCount++
    this.px[p] = x
    this.py[p] = y
    this.pvx[p] = vx
    this.pvy[p] = vy
    this.ptype[p] = this.type[i]
    this.ptemp[p] = this.temp[i]
    this.pshade[p] = this.shade[i]
    this.pflags[p] = this.flags[i]
    this.plife[p] = this.life[i]
    this.clearCell(i, true, 0)
  }

  updateParticles() {
    const { W, H, S, type } = this
    let p = 0
    while (p < this.particleCount) {
      let vx = this.pvx[p] * PARTICLE_DRAG
      let vy = (this.pvy[p] + PARTICLE_GRAVITY) * PARTICLE_DRAG
      const x0 = this.px[p]
      const y0 = this.py[p]
      const n = Math.max(1, Math.ceil(Math.max(Math.abs(vx), Math.abs(vy))))
      let free = -1
      let fx = 0
      let fy = 0
      let hit = false
      for (let s = 1; s <= n; s++) {
        const cx = Math.round(x0 + (vx * s) / n)
        const cy = Math.round(y0 + (vy * s) / n)
        if (cx < 0 || cy < 0 || cx >= W || cy >= H) {
          hit = true
          break
        }
        const j = (cy + 1) * S + cx + 1
        const tj = type[j]
        if (tj !== EMPTY && PHASE[tj] !== GAS) {
          hit = true
          break
        }
        free = j
        fx = cx
        fy = cy
      }
      if (hit) {
        if (free < 0) {
          const cx = Math.round(x0)
          const cy = Math.round(y0)
          if (cx >= 0 && cy >= 0 && cx < W && cy < H) {
            const j = (cy + 1) * S + cx + 1
            if (type[j] === EMPTY || PHASE[type[j]] === GAS) {
              free = j
              fx = cx
              fy = cy
            }
          }
        }
        if (free >= 0) this.land(p, free, fx, fy)
        this.removeParticle(p)
        continue
      }
      this.px[p] = x0 + vx
      this.py[p] = y0 + vy
      this.pvx[p] = vx
      this.pvy[p] = vy
      p++
    }
  }

  land(p, j, x, y) {
    this.type[j] = this.ptype[p]
    this.temp[j] = this.ptemp[p]
    this.shade[j] = this.pshade[p]
    this.flags[j] = this.pflags[p]
    this.life[j] = this.plife[p]
    this.latent[j] = 0
    this.vel[j] = 32
    this.wake(x, y)
  }

  removeParticle(p) {
    const last = --this.particleCount
    if (p === last) return
    this.px[p] = this.px[last]
    this.py[p] = this.py[last]
    this.pvx[p] = this.pvx[last]
    this.pvy[p] = this.pvy[last]
    this.ptemp[p] = this.ptemp[last]
    this.ptype[p] = this.ptype[last]
    this.pshade[p] = this.pshade[last]
    this.pflags[p] = this.pflags[last]
    this.plife[p] = this.plife[last]
  }

  cellAt(x, y) {
    if (!this.inside(x, y)) return null
    const i = this.idx(x, y)
    const t = this.type[i]
    let progress = 0
    let change = 0
    const L = this.latent[i]
    if (t !== EMPTY) {
      if (L > 0 && UP_TO[t]) {
        progress = L / UP_LATENT[t]
        change = UP_TO[t]
      } else if (L < 0 && DOWN_TO[t]) {
        progress = -L / DOWN_LATENT[t]
        change = DOWN_TO[t]
      }
    }
    return {
      type: t,
      temp: this.temp[i],
      burning: (this.flags[i] & BURNING) !== 0,
      emits: t === SOURCE ? this.life[i] : 0,
      progress,
      change,
      oxygen: t === EMPTY ? Math.max(0, 1 - L / OXY_MAX) : 1,
    }
  }

  countMaterials(out = new Uint32Array(MATERIAL_COUNT)) {
    out.fill(0)
    const { W, H, S, type } = this
    for (let y = 0; y < H; y++) {
      let i = (y + 1) * S + 1
      for (let x = 0; x < W; x++, i++) out[type[i]]++
    }
    for (let p = 0; p < this.particleCount; p++) out[this.ptype[p]]++
    return out
  }

  activeChunks() {
    let n = 0
    for (let c = 0; c < this.chunkCount; c++) n += this.active[c]
    return n
  }

  thermalEnergy() {
    const { W, H, S, type, temp, latent } = this
    let e = 0
    for (let y = 0; y < H; y++) {
      let i = (y + 1) * S + 1
      for (let x = 0; x < W; x++, i++) {
        const t = type[i]
        e += CAP[t] * temp[i]
        if (t !== EMPTY) e += latent[i]
      }
    }
    return e
  }

  hash() {
    const { W, H, S, type, temp } = this
    let h = 2166136261
    for (let y = 0; y < H; y++) {
      let i = (y + 1) * S + 1
      for (let x = 0; x < W; x++, i++) {
        h = Math.imul(h ^ type[i], 16777619)
        h = Math.imul(h ^ (Math.round(temp[i] * 4) & 0xffff), 16777619)
      }
    }
    return h >>> 0
  }
}
