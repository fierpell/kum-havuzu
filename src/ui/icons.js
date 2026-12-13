const NS = 'http://www.w3.org/2000/svg'

const SHAPES = {
  play: [['polygon', { points: '6 4 20 12 6 20 6 4' }]],
  pause: [
    ['rect', { x: '6', y: '4', width: '4', height: '16', rx: '1' }],
    ['rect', { x: '14', y: '4', width: '4', height: '16', rx: '1' }],
  ],
  step: [
    ['polygon', { points: '5 5 15 12 5 19 5 5' }],
    ['line', { x1: '19', y1: '5', x2: '19', y2: '19' }],
  ],
  reset: [
    ['path', { d: 'M3 12a9 9 0 1 0 3-6.7L3 8' }],
    ['polyline', { points: '3 3 3 8 8 8' }],
  ],
  brush: [
    ['path', { d: 'M18.4 2.6a2.1 2.1 0 0 1 3 3L10 17l-4 1 1-4Z' }],
  ],
  eraser: [
    ['path', { d: 'm7 21-4.3-4.3c-1-1-1-2.5 0-3.4l9.6-9.6c1-1 2.5-1 3.4 0l5.6 5.6c1 1 1 2.5 0 3.4L13 21' }],
    ['path', { d: 'M22 21H7' }],
  ],
  heat: [
    ['path', { d: 'M12 2c1 4 4 6 4 10a4 4 0 1 1-8 0c0-2.5 1.5-4.5 2-6.5.8 1.5 2 2 2-.5Z' }],
  ],
  cool: [
    ['line', { x1: '12', y1: '2', x2: '12', y2: '22' }],
    ['line', { x1: '2', y1: '12', x2: '22', y2: '12' }],
    ['line', { x1: '4.9', y1: '4.9', x2: '19.1', y2: '19.1' }],
    ['line', { x1: '19.1', y1: '4.9', x2: '4.9', y2: '19.1' }],
  ],
  source: [
    ['circle', { cx: '12', cy: '12', r: '3' }],
    ['path', { d: 'M12 2v3M12 19v3M2 12h3M19 12h3' }],
  ],
}

export function icon(name, size = 15) {
  const svg = document.createElementNS(NS, 'svg')
  svg.setAttribute('width', String(size))
  svg.setAttribute('height', String(size))
  svg.setAttribute('viewBox', '0 0 24 24')
  svg.setAttribute('fill', 'none')
  svg.setAttribute('stroke', 'currentColor')
  svg.setAttribute('stroke-width', '2')
  svg.setAttribute('stroke-linecap', 'round')
  svg.setAttribute('stroke-linejoin', 'round')
  svg.setAttribute('aria-hidden', 'true')

  const list = SHAPES[name] || []
  for (const [tag, attrs] of list) {
    const node = document.createElementNS(NS, tag)
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v)
    svg.appendChild(node)
  }
  return svg
}
