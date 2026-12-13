import { CHUNK } from '../engine/world.js'
import { VIEW_ENGINE } from './colors.js'

export function renderOverlay(canvas, world, pointer, radius, view, swatchColor) {
  const ctx = canvas.getContext('2d')
  const cw = canvas.width
  const ch = canvas.height
  ctx.clearRect(0, 0, cw, ch)

  const sx = cw / world.W
  const sy = ch / world.H

  if (view === VIEW_ENGINE) {
    ctx.lineWidth = 1
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)'
    for (let x = 0; x <= world.W; x += CHUNK) {
      const px = Math.round(x * sx) + 0.5
      ctx.beginPath()
      ctx.moveTo(px, 0)
      ctx.lineTo(px, ch)
      ctx.stroke()
    }
    for (let y = 0; y <= world.H; y += CHUNK) {
      const py = Math.round(y * sy) + 0.5
      ctx.beginPath()
      ctx.moveTo(0, py)
      ctx.lineTo(cw, py)
      ctx.stroke()
    }

    for (let cy = 0; cy < world.ch; cy++) {
      for (let cx = 0; cx < world.cw; cx++) {
        const c = cy * world.cw + cx
        if (world.tActive[c]) {
          const x0 = cx * CHUNK * sx
          const y0 = cy * CHUNK * sy
          const w = Math.min(CHUNK, world.W - cx * CHUNK) * sx
          const h = Math.min(CHUNK, world.H - cy * CHUNK) * sy
          ctx.strokeStyle = 'rgba(245, 158, 11, 0.34)'
          ctx.strokeRect(x0 + 1, y0 + 1, w - 2, h - 2)
        }
        if (world.active[c]) {
          const rx = world.rx0[c] * sx
          const ry = world.ry0[c] * sy
          const rw = (world.rx1[c] - world.rx0[c] + 1) * sx
          const rh = (world.ry1[c] - world.ry0[c] + 1) * sy
          ctx.fillStyle = 'rgba(16, 185, 129, 0.11)'
          ctx.fillRect(rx, ry, rw, rh)
          ctx.strokeStyle = 'rgba(16, 185, 129, 0.82)'
          ctx.strokeRect(rx + 0.5, ry + 0.5, Math.max(1, rw - 1), Math.max(1, rh - 1))
        }
      }
    }
  }

  if (pointer && pointer.inside) {
    const px = (pointer.x + 0.5) * sx
    const py = (pointer.y + 0.5) * sy
    const r = Math.max(sx * 0.65, (radius + 0.4) * sx)
    ctx.beginPath()
    ctx.arc(px, py, r, 0, Math.PI * 2)
    ctx.strokeStyle = swatchColor || 'rgba(239, 243, 245, 0.85)'
    ctx.lineWidth = 1.5
    ctx.stroke()

    ctx.beginPath()
    ctx.arc(px, py, r + 1.5, 0, Math.PI * 2)
    ctx.strokeStyle = 'rgba(12, 15, 20, 0.7)'
    ctx.lineWidth = 1
    ctx.stroke()
  }
}
