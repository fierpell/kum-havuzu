import '@fontsource/bricolage-grotesque/700.css'
import '@fontsource/dm-sans/400.css'
import '@fontsource/dm-sans/500.css'
import '@fontsource/dm-sans/700.css'
import './styles.css'

import { SAND } from './engine/materials.js'
import { SCENES, loadScene } from './engine/scenes.js'
import { TOOL_ADD, TOOL_ERASE, World } from './engine/world.js'
import { SWATCH_HEX, VIEW_ENGINE, VIEW_NORMAL, VIEW_THERMAL } from './render/colors.js'
import { createRenderer } from './render/gl.js'
import { renderOverlay } from './render/overlay.js'
import { mountApp } from './ui/app.js'

const GRID_W = 352
const GRID_H = 220

function parseBootParams() {
  const p = new URLSearchParams(window.location.search)
  const rawScene = p.get('sahne') || p.get('scene') || 'volcano'
  const sceneId = SCENES.some((s) => s.id === rawScene) ? rawScene : 'volcano'
  const rawView = (p.get('gorunum') || p.get('view') || 'normal').toLowerCase()
  const view =
    rawView === 'isi' || rawView === 'thermal'
      ? VIEW_THERMAL
      : rawView === 'motor' || rawView === 'engine'
        ? VIEW_ENGINE
        : VIEW_NORMAL
  const lang = p.get('lang') === 'en' ? 'en' : 'tr'
  const seed = Math.max(1, Number.parseInt(p.get('tohum') || p.get('seed') || '1337', 10) || 1337)
  const bootSteps = Math.min(1500, Math.max(0, Number.parseInt(p.get('adim') || p.get('steps') || '0', 10) || 0))
  return { sceneId, view, lang, seed, bootSteps }
}

function syncUrl(state) {
  const p = new URLSearchParams()
  if (state.sceneId !== 'volcano') p.set('sahne', state.sceneId)
  if (state.view === VIEW_THERMAL) p.set('gorunum', 'isi')
  else if (state.view === VIEW_ENGINE) p.set('gorunum', 'motor')
  if (state.lang === 'en') p.set('lang', 'en')
  const q = p.toString()
  const next = q ? `${window.location.pathname}?${q}` : window.location.pathname
  window.history.replaceState(null, '', next)
}

const boot = parseBootParams()
const world = new World(GRID_W, GRID_H, boot.seed)
loadScene(world, boot.sceneId, boot.seed)
for (let i = 0; i < boot.bootSteps; i++) world.step()

const state = {
  world,
  sceneId: boot.sceneId,
  seed: boot.seed,
  view: boot.view,
  lang: boot.lang,
  running: true,
  speed: 1,
  material: SAND,
  tool: TOOL_ADD,
  radius: 6,
  pointer: { x: GRID_W >> 1, y: GRID_H >> 1, inside: false, down: false, button: 0, lastX: 0, lastY: 0 },
}

let ui = null

const actions = {
  selectScene(id) {
    state.sceneId = loadScene(world, id, state.seed)
    syncUrl(state)
    ui.rebuildChrome()
  },
  togglePlay() {
    state.running = !state.running
    ui.rebuildChrome()
  },
  singleStep() {
    state.running = false
    world.step()
    ui.rebuildChrome()
  },
  resetScene() {
    loadScene(world, state.sceneId, state.seed)
    ui.rebuildChrome()
  },
  setSpeed(val) {
    state.speed = val
    ui.rebuildChrome()
  },
  setView(v) {
    state.view = v
    syncUrl(state)
    ui.rebuildChrome()
  },
  toggleLang() {
    state.lang = state.lang === 'tr' ? 'en' : 'tr'
    syncUrl(state)
    ui.rebuildChrome()
  },
  selectMaterial(matId) {
    state.material = matId
    if (state.tool !== TOOL_ADD && state.tool !== 4) state.tool = TOOL_ADD
    ui.rebuildChrome()
  },
  selectTool(toolId) {
    state.tool = toolId
    ui.rebuildChrome()
  },
  setRadius(r) {
    state.radius = Math.max(1, Math.min(28, r))
    ui.rebuildChrome()
  },
}

ui = mountApp(document.getElementById('app'), state, actions)
const renderer = createRenderer(ui.glCanvas, GRID_W, GRID_H)

function eventToCell(e) {
  const rect = ui.overlayCanvas.getBoundingClientRect()
  const nx = (e.clientX - rect.left) / Math.max(1, rect.width)
  const ny = (e.clientY - rect.top) / Math.max(1, rect.height)
  const x = Math.max(0, Math.min(GRID_W - 1, Math.floor(nx * GRID_W)))
  const y = Math.max(0, Math.min(GRID_H - 1, Math.floor(ny * GRID_H)))
  return { x, y }
}

function activeTool() {
  return state.pointer.button === 2 ? TOOL_ERASE : state.tool
}

ui.overlayCanvas.addEventListener('contextmenu', (e) => e.preventDefault())

ui.overlayCanvas.addEventListener('pointerdown', (e) => {
  ui.overlayCanvas.setPointerCapture(e.pointerId)
  const { x, y } = eventToCell(e)
  state.pointer.inside = true
  state.pointer.down = true
  state.pointer.button = e.button
  state.pointer.x = x
  state.pointer.y = y
  state.pointer.lastX = x
  state.pointer.lastY = y
  world.paint(x, y, state.radius, state.material, activeTool())
})

ui.overlayCanvas.addEventListener('pointermove', (e) => {
  const { x, y } = eventToCell(e)
  state.pointer.inside = true
  state.pointer.x = x
  state.pointer.y = y
  if (state.pointer.down) {
    world.paintLine(state.pointer.lastX, state.pointer.lastY, x, y, state.radius, state.material, activeTool())
    state.pointer.lastX = x
    state.pointer.lastY = y
  }
})

function endPointer() {
  state.pointer.down = false
}

ui.overlayCanvas.addEventListener('pointerup', endPointer)
ui.overlayCanvas.addEventListener('pointercancel', endPointer)
ui.overlayCanvas.addEventListener('pointerleave', () => {
  state.pointer.inside = false
})

ui.overlayCanvas.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault()
    const delta = e.deltaY < 0 ? 1 : -1
    actions.setRadius(state.radius + delta)
  },
  { passive: false },
)

window.addEventListener('keydown', (e) => {
  const tag = document.activeElement && document.activeElement.tagName
  if (tag === 'SELECT' || tag === 'INPUT') return
  if (e.code === 'Space') {
    e.preventDefault()
    actions.togglePlay()
  } else if (e.key === '.' || e.key.toLowerCase() === 'n') {
    actions.singleStep()
  } else if (e.key.toLowerCase() === 'r') {
    actions.resetScene()
  } else if (e.key === '1') {
    actions.setView(VIEW_NORMAL)
  } else if (e.key === '2') {
    actions.setView(VIEW_THERMAL)
  } else if (e.key === '3') {
    actions.setView(VIEW_ENGINE)
  } else if (e.key === '[') {
    actions.setRadius(state.radius - 1)
  } else if (e.key === ']') {
    actions.setRadius(state.radius + 1)
  }
})

let lastTs = performance.now()
let acc = 0
let fpsSmooth = 60
let hudClock = 0

function frame(now) {
  const dt = Math.min(50, Math.max(0.1, now - lastTs))
  lastTs = now
  fpsSmooth = fpsSmooth * 0.92 + (1000 / dt) * 0.08

  if (state.running) {
    if (state.pointer.down) {
      world.paint(state.pointer.x, state.pointer.y, state.radius, state.material, activeTool())
    }
    acc += (dt / 16.6667) * state.speed
    let ticks = Math.min(4, Math.floor(acc))
    acc -= ticks
    while (ticks-- > 0) world.step()
  }

  const r0 = performance.now()
  renderer.render(world, state.view)
  renderOverlay(
    ui.overlayCanvas,
    world,
    state.pointer,
    state.radius,
    state.view,
    state.tool === TOOL_ERASE ? '#F87171' : SWATCH_HEX[state.material],
  )
  const renderMs = performance.now() - r0

  hudClock += dt
  if (hudClock >= 120) {
    hudClock = 0
    ui.updateHud(fpsSmooth, renderMs)
  }

  window.requestAnimationFrame(frame)
}

ui.updateHud(60, 0.3)
window.requestAnimationFrame(frame)
