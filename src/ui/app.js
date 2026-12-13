import { EMPTY, PALETTE } from '../engine/materials.js'
import { SCENES } from '../engine/scenes.js'
import { TOOL_ADD, TOOL_COOL, TOOL_ERASE, TOOL_HEAT, TOOL_SOURCE } from '../engine/world.js'
import { SWATCH_HEX, VIEW_ENGINE, VIEW_NORMAL, VIEW_THERMAL } from '../render/colors.js'
import { STRINGS } from './i18n.js'
import { icon } from './icons.js'

const BRUSH_SIZES = [1, 3, 6, 11, 18]
const SPEEDS = [
  { val: 0.5, label: '½×' },
  { val: 1, label: '1×' },
  { val: 2, label: '2×' },
]

function el(tag, attrs = null, ...children) {
  const node = document.createElement(tag)
  if (attrs) {
    for (const [k, v] of Object.entries(attrs)) {
      if (v === null || v === undefined || v === false) continue
      if (k === 'className') node.className = v
      else if (k.startsWith('on') && typeof v === 'function') {
        node.addEventListener(k.slice(2).toLowerCase(), v)
      } else if (k === 'selected' || k === 'disabled') {
        node[k] = Boolean(v)
      } else if (k === 'value') {
        node.value = String(v)
      } else {
        node.setAttribute(k, String(v))
      }
    }
  }
  for (const child of children.flat(Infinity)) {
    if (child === null || child === undefined || child === false) continue
    node.appendChild(child instanceof Node ? child : document.createTextNode(String(child)))
  }
  return node
}

export function mountApp(root, state, actions) {
  const glCanvas = el('canvas', {
    className: 'kh-gl-canvas',
    width: state.world.W,
    height: state.world.H,
  })
  const overlayCanvas = el('canvas', {
    className: 'kh-overlay-canvas',
    width: state.world.W * 2,
    height: state.world.H * 2,
  })

  const hudDot = el('span', { className: 'kh-hud-dot' })
  const hudMetricsText = el('span', { className: 'tabular' }, '')
  const hudTop = el('div', { className: 'kh-hud-top' }, hudDot, hudMetricsText)

  const hudInspectorSwatch = el('span', { className: 'kh-swatch' })
  const hudInspectorText = el('span', { className: 'tabular' }, '')
  const hudBottom = el('div', { className: 'kh-hud-bottom' }, hudInspectorSwatch, hudInspectorText)

  const thermalLegend = el(
    'div',
    { className: 'kh-thermal-legend tabular' },
    el('span', null, '-60°C'),
    el('div', { className: 'kh-thermal-bar' }),
    el('span', null, '1500°C'),
  )

  const frame = el(
    'div',
    { className: 'kh-canvas-frame' },
    glCanvas,
    overlayCanvas,
    hudTop,
    hudBottom,
    thermalLegend,
  )
  const stage = el('main', { className: 'kh-stage' }, frame)

  let topbarEl = el('header', { className: 'kh-topbar' })
  let sidebarEl = el('aside', { className: 'kh-sidebar' })

  const shell = el(
    'div',
    { className: 'kh-shell' },
    topbarEl,
    el('div', { className: 'kh-workspace' }, sidebarEl, stage),
  )
  root.replaceChildren(shell)

  function rebuildChrome() {
    const s = STRINGS[state.lang]
    document.documentElement.lang = state.lang

    const newTopbar = el(
      'header',
      { className: 'kh-topbar' },
      el(
        'div',
        { className: 'kh-brand' },
        el('img', { src: './logo.webp', alt: s.title, className: 'kh-logo', width: 34, height: 34 }),
        el(
          'div',
          { className: 'kh-brand-text' },
          el('span', { className: 'kh-title' }, s.title),
          el('span', { className: 'kh-subtitle' }, s.subtitle),
        ),
      ),
      el(
        'div',
        { className: 'kh-top-controls' },
        el(
          'div',
          { className: 'kh-select-wrap' },
          el(
            'select',
            {
              className: 'kh-select',
              'aria-label': 'Scene',
              onChange: (e) => actions.selectScene(e.currentTarget.value),
            },
            SCENES.map((sc) =>
              el('option', { value: sc.id, selected: sc.id === state.sceneId }, s.scenes[sc.id] || sc.id),
            ),
          ),
        ),
        el(
          'button',
          {
            type: 'button',
            className: 'kh-btn kh-btn--pine',
            onClick: () => actions.togglePlay(),
          },
          icon(state.running ? 'pause' : 'play', 14),
          state.running ? s.pause : s.play,
        ),
        el(
          'button',
          {
            type: 'button',
            className: 'kh-btn kh-btn--icon',
            title: s.step,
            'aria-label': s.step,
            onClick: () => actions.singleStep(),
          },
          icon('step', 15),
        ),
        el(
          'button',
          {
            type: 'button',
            className: 'kh-btn kh-btn--icon',
            title: s.reset,
            'aria-label': s.reset,
            onClick: () => actions.resetScene(),
          },
          icon('reset', 15),
        ),
        el(
          'div',
          { className: 'kh-segmented', role: 'group' },
          SPEEDS.map((sp) =>
            el(
              'button',
              {
                type: 'button',
                className: state.speed === sp.val ? 'kh-seg-btn is-active tabular' : 'kh-seg-btn tabular',
                onClick: () => actions.setSpeed(sp.val),
              },
              sp.label,
            ),
          ),
        ),
        el(
          'div',
          { className: 'kh-segmented', role: 'group' },
          [
            [VIEW_NORMAL, s.viewNormal, false],
            [VIEW_THERMAL, s.viewThermal, true],
            [VIEW_ENGINE, s.viewEngine, false],
          ].map(([v, label, brass]) =>
            el(
              'button',
              {
                type: 'button',
                className: [
                  'kh-seg-btn',
                  state.view === v ? 'is-active' : '',
                  brass && state.view === v ? 'is-brass' : '',
                ].filter(Boolean).join(' '),
                onClick: () => actions.setView(v),
              },
              label,
            ),
          ),
        ),
        el(
          'button',
          {
            type: 'button',
            className: 'kh-btn',
            onClick: () => actions.toggleLang(),
          },
          state.lang.toUpperCase(),
        ),
      ),
    )

    const groupLabels = {
      solid: s.groupSolid,
      powder: s.groupPowder,
      liquid: s.groupLiquid,
      gas: s.groupGas,
    }

    const toolDefs = [
      [TOOL_ADD, s.toolDraw, 'brush', ''],
      [TOOL_ERASE, s.toolErase, 'eraser', 'is-erase'],
      [TOOL_HEAT, s.toolHeat, 'heat', 'is-heat'],
      [TOOL_COOL, s.toolCool, 'cool', ''],
      [TOOL_SOURCE, s.toolSource, 'source', ''],
    ]

    const newSidebar = el(
      'aside',
      { className: 'kh-sidebar' },
      PALETTE.map((grp) =>
        el(
          'div',
          { className: 'kh-section' },
          el('span', { className: 'kh-section-label' }, groupLabels[grp.group]),
          el(
            'div',
            { className: 'kh-mat-grid' },
            grp.items.map((matId) =>
              el(
                'button',
                {
                  type: 'button',
                  className:
                    state.material === matId && (state.tool === TOOL_ADD || state.tool === TOOL_SOURCE)
                      ? 'kh-mat-btn is-active'
                      : 'kh-mat-btn',
                  onClick: () => actions.selectMaterial(matId),
                },
                el('span', { className: 'kh-swatch', style: `background:${SWATCH_HEX[matId]}` }),
                el('span', null, s.materials[matId]),
              ),
            ),
          ),
        ),
      ),
      el(
        'div',
        { className: 'kh-section' },
        el('span', { className: 'kh-section-label' }, s.tools),
        el(
          'div',
          { className: 'kh-tool-grid' },
          toolDefs.map(([toolId, label, ic, mod]) =>
            el(
              'button',
              {
                type: 'button',
                className: ['kh-tool-btn', state.tool === toolId ? 'is-active' : '', mod].filter(Boolean).join(' '),
                onClick: () => actions.selectTool(toolId),
              },
              icon(ic, 14),
              label,
            ),
          ),
        ),
      ),
      el(
        'div',
        { className: 'kh-section' },
        el('span', { className: 'kh-section-label' }, `${s.brushSize} (${state.radius}px)`),
        el(
          'div',
          { className: 'kh-brush-row' },
          BRUSH_SIZES.map((sz) =>
            el(
              'button',
              {
                type: 'button',
                className: state.radius === sz ? 'kh-size-pill is-active tabular' : 'kh-size-pill tabular',
                onClick: () => actions.setRadius(sz),
              },
              sz,
            ),
          ),
        ),
      ),
      el('div', { className: 'kh-hint-card' }, s.hint),
    )

    topbarEl.replaceWith(newTopbar)
    topbarEl = newTopbar
    sidebarEl.replaceWith(newSidebar)
    sidebarEl = newSidebar
    thermalLegend.style.display = state.view === VIEW_THERMAL ? 'flex' : 'none'
    hudDot.className = state.running ? 'kh-hud-dot' : 'kh-hud-dot is-paused'
  }

  function fmtMs(v) {
    return v < 1 ? v.toFixed(2) : v.toFixed(1)
  }

  function updateHud(fps, renderMs) {
    const s = STRINGS[state.lang]
    const w = state.world
    const activeC = w.activeChunks()
    const shownFps = Math.min(120, Math.max(1, Math.round(fps)))
    hudMetricsText.textContent =
      `${shownFps} ${s.fps} · ${s.move} ${fmtMs(w.timing.move)} / ${s.heat} ${fmtMs(w.timing.heat)} / ${s.draw} ${fmtMs(renderMs)} ms · ${activeC}/${w.chunkCount} ${s.chunks}`

    const px = state.pointer.inside ? state.pointer.x : (w.W >> 1)
    const py = state.pointer.inside ? state.pointer.y : (w.H >> 1)
    const info = w.cellAt(px, py)
    if (!info) return

    hudInspectorSwatch.style.background = SWATCH_HEX[info.type] || '#11161f'
    const parts = [
      s.materials[info.type] || '?',
      `${info.temp.toFixed(1)} °C`,
    ]
    if (info.burning) parts.push(s.burning)
    if (info.emits > 0) parts.push(s.emits(s.materials[info.emits] || ''))
    if (info.change > 0 && info.progress > 0.01) {
      parts.push(s.phaseTo(s.materials[info.change] || '', Math.round(info.progress * 100)))
    }
    if (info.type === EMPTY && info.oxygen < 0.96) {
      parts.push(s.oxygen(Math.round(info.oxygen * 100)))
    }
    parts.push(`(${px}, ${py})`)
    hudInspectorText.textContent = parts.join(' · ')
  }

  rebuildChrome()

  return {
    glCanvas,
    overlayCanvas,
    rebuildChrome,
    updateHud,
  }
}
