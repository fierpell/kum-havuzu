import test from 'node:test'
import assert from 'node:assert/strict'
import {
  EMPTY, STONE, WOOD, METAL, ICE, SAND, GUNPOWDER, WATER, OIL, LAVA, STEAM, FIRE, BURNING,
} from '../src/engine/materials.js'
import { World } from '../src/engine/world.js'

test('deterministic simulation produces identical world hash for identical seeds', () => {
  const runSim = (seed) => {
    const w = new World(80, 60, seed)
    w.fillRect(20, 5, 40, 15, SAND)
    w.fillRect(25, 25, 55, 35, WATER)
    w.fillRect(30, 18, 45, 23, OIL)
    for (let i = 0; i < 140; i++) w.step()
    return w.hash()
  }
  const h1 = runSim(4242)
  const h2 = runSim(4242)
  const h3 = runSim(9999)
  assert.equal(h1, h2)
  assert.notEqual(h1, h3)
})

test('sand settles into pile, conserves exact grain count, and puts chunks to sleep', () => {
  const w = new World(96, 64, 7)
  w.fillRect(36, 8, 55, 19, SAND)
  const initialSand = w.countMaterials()[SAND]
  assert.equal(initialSand, 20 * 12)

  for (let i = 0; i < 240; i++) w.step()

  const finalSand = w.countMaterials()[SAND]
  assert.equal(finalSand, initialSand)
  assert.equal(w.activeChunks(), 0)
})

test('wide mixed oil and water pool separates cleanly with oil floating above water', () => {
  const w = new World(100, 60, 11)
  w.fillRect(15, 25, 85, 52, STONE)
  w.fillRect(17, 25, 83, 50, EMPTY)
  for (let y = 34; y <= 50; y++) {
    for (let x = 17; x <= 83; x++) {
      w.set(x, y, (x + y) % 2 === 0 ? OIL : WATER)
    }
  }
  const before = w.countMaterials()
  const oil0 = before[OIL]
  const water0 = before[WATER]

  for (let i = 0; i < 220; i++) w.step()

  const after = w.countMaterials()
  assert.equal(after[OIL], oil0)
  assert.equal(after[WATER], water0)

  let oilYSum = 0
  let waterYSum = 0
  for (let y = 25; y <= 50; y++) {
    for (let x = 17; x <= 83; x++) {
      const t = w.type[w.idx(x, y)]
      if (t === OIL) oilYSum += y
      else if (t === WATER) waterYSum += y
    }
  }
  const avgOilY = oilYSum / oil0
  const avgWaterY = waterYSum / water0
  assert.ok(avgOilY < avgWaterY - 5, `expected oil (${avgOilY}) well above water (${avgWaterY})`)
})

test('lava meeting water solidifies into stone and boils water into steam', () => {
  const w = new World(64, 64, 21)
  w.fillRect(15, 30, 48, 52, METAL)
  w.fillRect(17, 30, 46, 50, EMPTY)
  w.fillRect(17, 42, 46, 50, WATER)
  w.fillRect(24, 32, 38, 38, LAVA)

  for (let i = 0; i < 180; i++) w.step()

  const counts = w.countMaterials()
  assert.ok(counts[STONE] > 15, `expected stone > 15, got ${counts[STONE]}`)
  assert.ok(counts[STEAM] > 10, `expected steam > 10, got ${counts[STEAM]}`)
})

test('latent heat holds boiling water at 100 C plateau before phase transition', () => {
  const w = new World(32, 32, 3)
  w.fillRect(15, 16, 17, 18, METAL, 1, 420)
  w.set(16, 16, WATER, 96)

  let sawPlateau = false
  for (let i = 0; i < 80; i++) {
    w.step()
    const c = w.cellAt(16, 16)
    if (c.type === WATER && c.progress > 0.05 && c.progress < 0.95) {
      assert.ok(Math.abs(c.temp - 100) < 0.5, `expected 100 C plateau, got ${c.temp}`)
      sawPlateau = true
      break
    }
  }
  assert.equal(sawPlateau, true)
})

test('ice melts in room air and supercooled water freezes into ice', () => {
  const w = new World(48, 48, 9)
  w.fillRect(20, 20, 23, 23, ICE)
  const initialIce = w.countMaterials()[ICE]

  for (let i = 0; i < 420; i++) w.step()
  const afterMelt = w.countMaterials()
  assert.ok(afterMelt[WATER] > 0, 'expected melted water in ambient air')
  assert.ok(afterMelt[ICE] < initialIce, 'expected ice block to shrink in ambient air')

  const w2 = new World(32, 32, 9)
  w2.set(15, 15, WATER, 4)
  w2.fillRect(14, 16, 16, 17, METAL, 1, -90)
  for (let i = 0; i < 120; i++) w2.step()
  assert.equal(w2.cellAt(15, 15).type, ICE)
})

test('oxygen-limited combustion suffocates inside sealed metal box but burns in open cup', () => {
  const buildChamber = (sealed) => {
    const w = new World(64, 64, 15)
    w.fillRect(20, 24, 44, 48, METAL)
    w.fillRect(22, 26, 42, 46, EMPTY)
    if (!sealed) w.fillRect(23, 24, 41, 25, EMPTY)
    w.fillRect(25, 42, 39, 46, WOOD, 1, 340)
    w.fillRect(27, 40, 37, 41, FIRE)
    return w
  }

  const closed = buildChamber(true)
  const open = buildChamber(false)
  for (let i = 0; i < 240; i++) {
    closed.step()
    open.step()
  }

  let closedBurning = 0
  let openBurning = 0
  for (let i = 0; i < closed.N; i++) {
    if ((closed.flags[i] & BURNING) || closed.type[i] === FIRE) closedBurning++
    if ((open.flags[i] & BURNING) || open.type[i] === FIRE) openBurning++
  }

  assert.equal(closedBurning, 0, `expected sealed fire to suffocate completely, got ${closedBurning}`)
  assert.ok(openBurning > 5, `expected open fire to keep burning, got ${openBurning}`)
})

test('water poured onto oil fire sinks below burning oil without extinguishing it', () => {
  const w = new World(64, 64, 33)
  w.fillRect(16, 26, 48, 52, METAL)
  w.fillRect(18, 26, 46, 50, EMPTY)
  w.fillRect(18, 43, 46, 50, OIL, 1, 290)
  w.fillRect(22, 41, 42, 42, FIRE)
  for (let i = 0; i < 25; i++) w.step()

  w.fillRect(24, 30, 40, 34, WATER)
  for (let i = 0; i < 90; i++) w.step()

  let burningOil = 0
  for (let i = 0; i < w.N; i++) {
    if (w.type[i] === OIL && (w.flags[i] & BURNING)) burningOil++
  }
  assert.ok(burningOil > 0, 'expected oil floating on water to keep burning')
})

test('gunpowder fuse propagates chain explosion and launches debris particles', () => {
  const w = new World(100, 64, 77)
  w.fillRect(10, 52, 90, 56, STONE)
  w.fillRect(20, 50, 55, 51, GUNPOWDER)
  w.fillRect(55, 42, 68, 51, GUNPOWDER)
  w.fillRect(55, 36, 68, 41, SAND)
  const initialPowder = w.countMaterials()[GUNPOWDER]

  w.set(20, 49, FIRE)
  let peakParticles = 0
  for (let i = 0; i < 160; i++) {
    w.step()
    if (w.particleCount > peakParticles) peakParticles = w.particleCount
  }

  const remainingPowder = w.countMaterials()[GUNPOWDER]
  assert.ok(peakParticles > 10, `expected explosion debris particles, got ${peakParticles}`)
  assert.ok(remainingPowder < initialPowder * 0.2, `expected fuse to detonate pile, remaining=${remainingPowder}`)
})

test('400x250 simulation maintains fast thermal and movement step times', () => {
  const w = new World(400, 250, 101)
  w.fillRect(120, 190, 280, 235, STONE)
  w.fillRect(140, 160, 260, 189, WATER)
  w.fillRect(180, 110, 215, 130, LAVA)
  w.fillRect(60, 150, 100, 180, SAND)

  for (let i = 0; i < 20; i++) w.step()

  let totalMs = 0
  const runs = 40
  for (let i = 0; i < runs; i++) {
    const t0 = performance.now()
    w.step()
    totalMs += performance.now() - t0
  }
  const avgMs = totalMs / runs
  assert.ok(avgMs < 8, `expected < 8ms/step on 400x250, got ${avgMs.toFixed(2)}ms`)
})
