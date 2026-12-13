import {
  EMPTY, STONE, WOOD, METAL, ICE, SAND, GUNPOWDER, WATER, OIL, LAVA, FIRE,
} from './materials.js'

function buildVolcano(w) {
  const { W, H } = w
  w.fillRect(0, H - 18, W - 1, H - 1, STONE)

  const peakX = Math.round(W * 0.44)
  const topY = Math.round(H * 0.34)
  const baseY = H - 18

  for (let y = topY; y <= baseY; y++) {
    const t = (y - topY) / (baseY - topY)
    const halfL = Math.round(14 + Math.pow(t, 1.15) * (W * 0.34))
    const halfR = Math.round(14 + Math.pow(t, 1.12) * (W * 0.28))
    w.fillRect(peakX - halfL, y, peakX + halfR, y, STONE)
  }

  for (let y = topY; y <= baseY - 10; y++) {
    const t = (y - topY) / (baseY - topY)
    const ventHalf = Math.round(7 + t * 9)
    w.fillRect(peakX - ventHalf, y, peakX + ventHalf, y, EMPTY)
  }

  w.fillRect(peakX - 22, baseY - 26, peakX + 22, baseY - 4, LAVA, 1, 1420)
  w.fillRect(peakX - 9, topY + 6, peakX + 9, baseY - 25, LAVA, 1, 1390)
  w.fillRect(peakX + 6, topY - 1, peakX + 22, topY + 9, EMPTY)
  for (let x = peakX - 4; x <= peakX + 6; x += 5) {
    w.setSource(x, topY + 3, LAVA)
  }
  w.line(peakX + 10, topY + 6, peakX + 46, topY + 38, 4, LAVA)

  const lakeLeft = Math.round(W * 0.65)
  w.fillRect(lakeLeft, H - 54, W - 12, H - 19, WATER, 1, 18)
  w.fillRect(W - 11, H - 62, W - 1, H - 18, STONE)

  const treeXs = [28, 52, 76]
  for (const tx of treeXs) {
    const ground = groundAt(w, tx)
    w.fillRect(tx - 1, ground - 16, tx + 1, ground - 1, WOOD)
    w.fillCircle(tx, ground - 20, 6, WOOD)
  }

  w.fillRect(14, groundAt(w, 20) - 7, 24, groundAt(w, 20) - 1, SAND, 0.85)
}

function groundAt(w, x) {
  for (let y = 0; y < w.H; y++) {
    if (w.type[w.idx(x, y)] !== EMPTY) return y
  }
  return w.H - 18
}

function buildOilFire(w) {
  const { W, H } = w
  const cx = Math.round(W * 0.5)
  const by = H - 24

  w.fillRect(cx - 78, by - 46, cx + 78, by + 6, METAL)
  w.fillRect(cx - 74, by - 46, cx + 74, by, EMPTY)

  w.fillRect(cx - 73, by - 22, cx + 73, by, WATER, 1, 20)
  w.fillRect(cx - 73, by - 34, cx + 73, by - 23, OIL, 1, 250)
  w.fillRect(cx - 48, by - 36, cx + 48, by - 35, FIRE)

  w.fillRect(cx - 20, 26, cx + 20, 44, METAL)
  w.fillRect(cx - 17, 26, cx + 17, 41, WATER, 1, 16)
  w.fillRect(cx - 2, 42, cx + 2, 44, EMPTY)
  w.setSource(cx, 28, WATER)

  w.fillRect(26, H - 64, 86, H - 20, METAL)
  w.fillRect(29, H - 61, 83, H - 23, EMPTY)
  w.fillRect(34, H - 36, 78, H - 24, WOOD, 1, 330)
  w.fillRect(38, H - 39, 74, H - 37, FIRE)
}

function buildWaterCycle(w) {
  const { W, H } = w
  w.fillRect(0, H - 14, W - 1, H - 1, STONE)
  w.fillRect(36, H - 24, 154, H - 13, LAVA, 1, 1380)
  w.fillRect(32, H - 27, 158, H - 25, METAL)
  w.fillRect(28, H - 68, 31, H - 14, STONE)
  w.fillRect(159, H - 52, 163, H - 14, STONE)
  w.fillRect(32, H - 62, 158, H - 28, WATER, 1, 88)

  w.fillRect(46, 12, W - 40, 28, ICE, 1, -32)
  w.line(162, H - 52, W - 26, H - 24, 5, STONE)
  w.line(W - 26, H - 24, W - 26, H - 66, 5, STONE)
  w.fillRect(195, H - 44, W - 30, H - 28, WATER, 1, 18)
}

function buildConduction(w) {
  const { W, H } = w
  const x0 = 46
  const x1 = W - 56
  const rows = [
    { y: 56, mat: METAL },
    { y: 112, mat: STONE },
    { y: 168, mat: WOOD },
  ]

  w.fillRect(18, 34, x0, 192, METAL)
  w.fillRect(22, 38, x0 - 1, 188, LAVA, 1, 1480)
  w.setSource(30, 42, LAVA)

  for (const r of rows) {
    w.fillRect(x0, r.y - 5, x1, r.y + 5, r.mat)
    w.fillRect(x0 - 2, r.y - 4, x0 - 1, r.y + 4, LAVA, 1, 1480)
    w.fillRect(x1 + 1, r.y - 10, x1 + 18, r.y + 7, ICE, 1, -18)
    w.fillRect(x1 - 14, r.y - 12, x1 - 4, r.y - 6, GUNPOWDER)
  }
}

function buildHourglass(w) {
  const { W, H } = w
  const cx = Math.round(W * 0.5)
  const cy = Math.round(H * 0.48)

  w.line(cx - 72, 18, cx - 7, cy, 5, METAL)
  w.line(cx + 72, 18, cx + 7, cy, 5, METAL)
  w.line(cx - 7, cy, cx - 76, H - 18, 5, METAL)
  w.line(cx + 7, cy, cx + 76, H - 18, 5, METAL)
  w.fillRect(cx - 78, 14, cx + 78, 18, METAL)
  w.fillRect(cx - 80, H - 18, cx + 80, H - 13, METAL)

  for (let y = 22; y < cy - 5; y++) {
    const span = Math.max(3, Math.round(((cy - y) / (cy - 18)) * 60))
    w.fillRect(cx - span, y, cx + span, y, SAND, 0.94)
  }

  for (let y = H - 46; y <= H - 20; y++) {
    const span = Math.round(((y - cy) / (H - 18 - cy)) * 66)
    for (let x = cx - span; x <= cx + span; x++) {
      w.set(x, y, (x + y) % 2 === 0 ? OIL : WATER)
    }
  }
}

function buildGunpowder(w) {
  const { W, H } = w
  w.fillRect(0, H - 20, W - 1, H - 1, STONE)
  w.fillRect(30, H - 56, W - 30, H - 21, SAND, 0.32)
  w.fillRect(30, H - 30, W - 30, H - 21, STONE)

  const chambers = [
    { x: Math.round(W * 0.36), r: 12 },
    { x: Math.round(W * 0.58), r: 15 },
    { x: Math.round(W * 0.8), r: 18 },
  ]

  w.line(34, H - 34, chambers[2].x, H - 34, 3, GUNPOWDER)

  for (const c of chambers) {
    w.fillCircle(c.x, H - 38, c.r, GUNPOWDER)
    w.fillRect(c.x - c.r - 4, H - 40 - c.r - 10, c.x + c.r + 4, H - 38 - c.r, SAND, 0.92)
    w.fillRect(c.x - 10, H - 54 - c.r, c.x + 10, H - 51 - c.r, WOOD)
  }

  w.fillRect(chambers[1].x - 14, H - 62 - chambers[1].r, chambers[1].x + 14, H - 56 - chambers[1].r, OIL)
  w.fillRect(32, H - 37, 36, H - 35, FIRE)
}

export const SCENES = [
  { id: 'volcano', build: buildVolcano },
  { id: 'oil-fire', build: buildOilFire },
  { id: 'water-cycle', build: buildWaterCycle },
  { id: 'conduction', build: buildConduction },
  { id: 'hourglass', build: buildHourglass },
  { id: 'gunpowder', build: buildGunpowder },
  { id: 'empty', build: () => {} },
]

export function loadScene(world, sceneId, seed = 1337) {
  const found = SCENES.find((s) => s.id === sceneId) || SCENES[0]
  world.reset(seed)
  found.build(world)
  return found.id
}
