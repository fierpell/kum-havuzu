export const EMPTY = 0
export const BORDER = 1
export const STONE = 2
export const WOOD = 3
export const METAL = 4
export const ICE = 5
export const SAND = 6
export const GUNPOWDER = 7
export const ASH = 8
export const WATER = 9
export const OIL = 10
export const LAVA = 11
export const STEAM = 12
export const SMOKE = 13
export const FIRE = 14
export const SOURCE = 15
export const MATERIAL_COUNT = 16

export const NONE = 0
export const STATIC = 1
export const POWDER = 2
export const LIQUID = 3
export const GAS = 4

export const AMBIENT = 20
export const BURNING = 1

export const OXY_MAX = 8
export const OXY_LIMIT = 6

const KSCALE = 0.1

const DEFS = [
  { id: EMPTY, key: 'air', phase: NONE, density: 1.2, cond: 0.085, cap: 0.28, relax: 0.022 },
  { id: BORDER, key: 'border', phase: STATIC, density: Infinity, cond: 0, cap: 1 },
  {
    id: STONE, key: 'stone', phase: STATIC, density: Infinity, cond: 0.22, cap: 1,
    up: { at: 1000, to: 'lava', latent: 280 },
  },
  {
    id: WOOD, key: 'wood', phase: STATIC, density: Infinity, cond: 0.05, cap: 1.2,
    burn: { ignite: 280, flame: 760, heat: 28, fuel: [260, 420], spawn: 0.3, ash: 0.45, smoke: 0.3, out: 200, catch: 16 },
  },
  { id: METAL, key: 'metal', phase: STATIC, density: Infinity, cond: 0.8, cap: 0.8 },
  {
    id: ICE, key: 'ice', phase: STATIC, density: Infinity, cond: 0.48, cap: 1, spawnTemp: -10,
    up: { at: 0, to: 'water', latent: 46 },
  },
  { id: SAND, key: 'sand', phase: POWDER, density: 1600, cond: 0.12, cap: 0.8, slip: 0.9 },
  {
    id: GUNPOWDER, key: 'gunpowder', phase: POWDER, density: 1100, cond: 0.12, cap: 0.8, slip: 0.85,
    burn: { ignite: 150, flame: 950, heat: 80, fuel: [2, 6], spawn: 0.55, ash: 0, smoke: 0, out: 0, catch: 145, explosive: true },
  },
  { id: ASH, key: 'ash', phase: POWDER, density: 700, cond: 0.05, cap: 0.6, slip: 0.95 },
  {
    id: WATER, key: 'water', phase: LIQUID, density: 1000, cond: 0.25, cap: 4, spread: 5, fluidity: 1,
    up: { at: 100, to: 'steam', latent: 900 },
    down: { at: 0, to: 'ice', latent: 46 },
  },
  {
    id: OIL, key: 'oil', phase: LIQUID, density: 850, cond: 0.1, cap: 1.8, spread: 3, fluidity: 0.75,
    burn: { ignite: 230, flame: 860, heat: 40, fuel: [100, 170], spawn: 0.45, ash: 0, smoke: 0.4, out: 180, catch: 22 },
  },
  {
    id: LAVA, key: 'lava', phase: LIQUID, density: 2600, cond: 0.3, cap: 1.2, spread: 2, fluidity: 0.22,
    spawnTemp: 1350,
    down: { at: 1000, to: 'stone', latent: 280 },
  },
  {
    id: STEAM, key: 'steam', phase: GAS, density: 0.6, cond: 0.05, cap: 0.6, relax: 0.05, spawnTemp: 105,
    down: { at: 100, to: 'water', latent: 900 },
  },
  { id: SMOKE, key: 'smoke', phase: GAS, density: 0.9, cond: 0.02, cap: 0.3, relax: 0.02, life: [160, 320] },
  { id: FIRE, key: 'fire', phase: GAS, density: 0.4, cond: 0.4, cap: 0.5, spawnTemp: 900, life: [20, 42] },
  { id: SOURCE, key: 'source', phase: STATIC, density: Infinity, cond: 0, cap: 1 },
]

const byKey = Object.fromEntries(DEFS.map((d) => [d.key, d.id]))

export const KEYS = DEFS.map((d) => d.key)
export const PHASE = new Uint8Array(MATERIAL_COUNT)
export const DENSITY = new Float64Array(MATERIAL_COUNT)
export const COND = new Float32Array(MATERIAL_COUNT)
export const CAP = new Float32Array(MATERIAL_COUNT)
export const INVCAP = new Float32Array(MATERIAL_COUNT)
export const RELAX = new Float32Array(MATERIAL_COUNT)
export const SPAWN_TEMP = new Float32Array(MATERIAL_COUNT)
export const SPREAD = new Uint8Array(MATERIAL_COUNT)
export const FLUID = new Float32Array(MATERIAL_COUNT)
export const SLIP = new Float32Array(MATERIAL_COUNT)
export const PAINT_DENSITY = new Float32Array(MATERIAL_COUNT)
export const LIFE_MIN = new Uint16Array(MATERIAL_COUNT)
export const LIFE_MAX = new Uint16Array(MATERIAL_COUNT)
export const UP_AT = new Float32Array(MATERIAL_COUNT)
export const UP_TO = new Uint8Array(MATERIAL_COUNT)
export const UP_LATENT = new Float32Array(MATERIAL_COUNT)
export const DOWN_AT = new Float32Array(MATERIAL_COUNT)
export const DOWN_TO = new Uint8Array(MATERIAL_COUNT)
export const DOWN_LATENT = new Float32Array(MATERIAL_COUNT)
export const IGNITE = new Float32Array(MATERIAL_COUNT)
export const FLAME = new Float32Array(MATERIAL_COUNT)
export const BURN_HEAT = new Float32Array(MATERIAL_COUNT)
export const FUEL_MIN = new Uint16Array(MATERIAL_COUNT)
export const FUEL_MAX = new Uint16Array(MATERIAL_COUNT)
export const BURN_SPAWN = new Float32Array(MATERIAL_COUNT)
export const ASH_P = new Float32Array(MATERIAL_COUNT)
export const SMOKE_P = new Float32Array(MATERIAL_COUNT)
export const EXTINGUISH = new Float32Array(MATERIAL_COUNT)
export const CATCH = new Float32Array(MATERIAL_COUNT)
export const EXPLOSIVE = new Uint8Array(MATERIAL_COUNT)
export const RULE = new Uint8Array(MATERIAL_COUNT)
export const RULE_LO = new Float32Array(MATERIAL_COUNT)
export const RULE_HI = new Float32Array(MATERIAL_COUNT)
export const KPAIR = new Float32Array(MATERIAL_COUNT * MATERIAL_COUNT)
export const DISPLACE = new Float32Array(MATERIAL_COUNT * MATERIAL_COUNT)

const PAINT_BY_PHASE = [1, 1, 0.6, 0.8, 0.45]

for (const d of DEFS) {
  const i = d.id
  PHASE[i] = d.phase
  DENSITY[i] = d.density
  COND[i] = d.cond
  CAP[i] = d.cap
  INVCAP[i] = 1 / d.cap
  RELAX[i] = d.relax ?? 0
  SPAWN_TEMP[i] = d.spawnTemp ?? AMBIENT
  SPREAD[i] = d.spread ?? 0
  FLUID[i] = d.fluidity ?? 1
  SLIP[i] = d.slip ?? 1
  PAINT_DENSITY[i] = i === FIRE ? 0.5 : PAINT_BY_PHASE[d.phase]
  LIFE_MIN[i] = d.life?.[0] ?? 0
  LIFE_MAX[i] = d.life?.[1] ?? 0
  if (d.up) {
    UP_AT[i] = d.up.at
    UP_TO[i] = byKey[d.up.to]
    UP_LATENT[i] = d.up.latent
  }
  if (d.down) {
    DOWN_AT[i] = d.down.at
    DOWN_TO[i] = byKey[d.down.to]
    DOWN_LATENT[i] = d.down.latent
  }
  if (d.burn) {
    IGNITE[i] = d.burn.ignite
    FLAME[i] = d.burn.flame
    BURN_HEAT[i] = d.burn.heat
    FUEL_MIN[i] = d.burn.fuel[0]
    FUEL_MAX[i] = d.burn.fuel[1]
    BURN_SPAWN[i] = d.burn.spawn
    ASH_P[i] = d.burn.ash
    SMOKE_P[i] = d.burn.smoke
    EXTINGUISH[i] = d.burn.out
    CATCH[i] = d.burn.catch
    EXPLOSIVE[i] = d.burn.explosive ? 1 : 0
  }
  RULE[i] = d.up || d.down || d.burn ? 1 : 0
  RULE_LO[i] = d.down ? d.down.at : -Infinity
  RULE_HI[i] = Math.min(d.up ? d.up.at : Infinity, d.burn ? d.burn.ignite : Infinity)
}

function pairConductance(a, b) {
  const ka = COND[a]
  const kb = COND[b]
  if (ka <= 0 || kb <= 0) return 0
  let k
  if (a === FIRE || b === FIRE) {
    const other = a === FIRE ? b : a
    k = other === WATER ? 0.08 : other === FIRE ? 0.03 : 0.04
  } else {
    k = ((2 * ka * kb) / (ka + kb)) * KSCALE
  }
  return Math.min(k, 0.2 * Math.min(CAP[a], CAP[b]))
}

function displaceChance(a, b) {
  const pa = PHASE[a]
  const pb = PHASE[b]
  if (a === EMPTY || pa === STATIC) return 0
  if (b === EMPTY) return 1
  if (pb === STATIC) return 0
  if (pa === POWDER || pa === LIQUID) {
    if (pb === GAS) return 1
    if (pb === LIQUID && DENSITY[a] > DENSITY[b]) {
      const ratio = (DENSITY[a] - DENSITY[b]) / DENSITY[a]
      return Math.min(0.9, Math.max(0.08, ratio * 4.2 * FLUID[b]))
    }
    return 0
  }
  if (pa === GAS) {
    if (a === FIRE) return 0
    if (pb === GAS && b !== FIRE && DENSITY[a] < DENSITY[b]) return 0.5
    if (pb === LIQUID) return a === STEAM ? 0.35 : 0.15
  }
  return 0
}

for (let a = 0; a < MATERIAL_COUNT; a++) {
  for (let b = 0; b < MATERIAL_COUNT; b++) {
    KPAIR[(a << 4) | b] = pairConductance(a, b)
    DISPLACE[(a << 4) | b] = displaceChance(a, b)
  }
}

export const PALETTE = [
  { group: 'solid', items: [STONE, WOOD, METAL, ICE] },
  { group: 'powder', items: [SAND, GUNPOWDER, ASH] },
  { group: 'liquid', items: [WATER, OIL, LAVA] },
  { group: 'gas', items: [FIRE, STEAM, SMOKE] },
]

export function materialId(key) {
  return byKey[key] ?? -1
}
