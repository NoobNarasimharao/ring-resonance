import { TAU, light, random, circle, comet } from './GlowEffects'

// Pixel-sized stars and fine strands are painted once per viewport.
function paint(c: CanvasRenderingContext2D, w: number, h: number, r: number) {
  const rand = random(564)
  c.fillStyle = '#070610'
  c.fillRect(-w / 2, -h / 2, w, h)
  c.globalCompositeOperation = 'lighter'
  light(c, 0, 0, r * 2.8, '#261059', 0.66)
  light(c, -w * 0.44, h * 0.05, w * 0.38, '#300e72', 0.42)
  light(c, w * 0.39, -h * 0.08, w * 0.35, '#421374', 0.48)
  for (let i = 0; i < (w * h) / 430; i++) {
    const x = (rand() - 0.5) * w,
      y = (rand() - 0.5) * h
    const s = rand() ** 5
    c.fillStyle = 'rgba(193,163,255,' + (0.14 + s * 0.66) + ')'
    c.fillRect(x, y, 0.5 + s * 1.2, 0.5 + s * 1.2)
    if (s > 0.94) light(c, x, y, 4, '#9360ff', 0.56)
  }
  // A flowing mesh on either side of the eclipse.
  for (const side of [-1, 1]) {
    c.save()
    c.scale(side, 1)
    const span = Math.max(100, w * 0.5 - r * 0.64)
    const amp = Math.min(h * 0.25, span * 0.38)
    for (let line = 0; line < 102; line++) {
      const z = line / 101
      const a = Math.sin(z * Math.PI)
      c.beginPath()
      for (let i = 0; i <= 280; i++) {
        const u = i / 280,
          x = r * 0.64 + span * u
        const phase = u * 6.15 + z * 2.55 + (side === 1 ? 0.43 : 0)
        const y =
          side *
            amp *
            (Math.sin(phase) * (0.32 + 0.31 * z) + 0.34 * Math.sin(u * 4 - z * 2.6) + 0.56 * z - 0.35) +
          amp * 0.16 * Math.sin(phase * 1.75)
        c.lineTo(x, y)
        if (rand() < 0.112) {
          const size = rand() ** 4 * 1.6 + 0.35
          c.fillStyle = 'rgba(172,114,255,' + (0.24 + rand() * 0.55) + ')'
          c.fillRect(x, y + (rand() - 0.5) * amp * rand() ** 2 * 1.8, size, size)
        }
      }
      c.strokeStyle = 'rgba(126,68,255,' + (0.085 + 0.18 * a ** 5) + ')'
      c.lineWidth = 0.5 + 1.2 * a ** 14
      c.stroke()
    }
    c.restore()
  }
  c.globalCompositeOperation = 'source-over'
  const halo = c.createRadialGradient(0, 0, r * 0.87, 0, 0, r * 1.62)
  ;['#110b25', '#8e4dff', '#6121f67a', '#5210ef2e', '#3c0c9a00'].forEach((col, i) =>
    halo.addColorStop([0, 0.17, 0.25, 0.46, 1][i], col),
  )
  c.fillStyle = halo
  circle(c, 0, 0, r * 1.62)
  c.fill()
  for (let j = 0; j < 88; j++) {
    c.beginPath()
    const p = rand() * TAU
    const offset = rand() ** 3 * 0.062
    for (let i = 0; i <= 320; i++) {
      const a = p + (i * TAU) / 320
      const rad =
        r * (1 + offset + 0.01 * Math.sin(a * 5 + p) + 0.007 * Math.cos(a * 11 - p) + 0.003 * rand())
      c.lineTo(Math.cos(a) * rad, Math.sin(a) * rad)
    }
    c.strokeStyle = 'rgba(186,132,255,' + (0.04 + 0.17 * rand()) + ')'
    c.lineWidth = 0.6
    c.stroke()
  }
  const disk = c.createRadialGradient(0, 0, r * 0.26, 0, 0, r)
  disk.addColorStop(0, '#080617')
  disk.addColorStop(0.8, '#100925')
  disk.addColorStop(0.964, '#231044')
  disk.addColorStop(1, '#45217d')
  c.fillStyle = disk
  circle(c, 0, 0, r)
  c.fill()
  c.strokeStyle = '#eadbff'
  c.lineWidth = 1.6
  c.stroke()
  for (let j = 0; j < 5; j++) {
    circle(c, 0, 0, r * [0.975, 1.048, 1.104, 1.18, 1.34][j])
    c.setLineDash(j === 3 ? [1, 5] : [])
    c.strokeStyle = ['#ba8aff48', '#d5aaff80', '#c076ff6b', '#dabaffa6', '#c58fff23'][j]
    c.lineWidth = j === 3 ? 1.5 : 0.85
    c.stroke()
  }
  for (let j = 0; j < 1600; j++) {
    const a = rand() * TAU,
      d = r * (1 + rand() ** 2 * 0.53)
    const size = rand() ** 4 * 1.9 + 0.35
    c.fillStyle = 'rgba(222,193,255,' + rand() * 0.8 + ')'
    c.fillRect(Math.cos(a) * d, Math.sin(a) * d, size, size)
  }
}

export function landing(canvas: HTMLCanvasElement, reduced: boolean) {
  const c = canvas.getContext('2d')!
  const sheet = document.createElement('canvas')
  let w = 0,
    h = 0,
    r = 0,
    id = 0,
    offset = 0,
    last = 0
  function draw(now: number) {
    if (now - last > 30 || now === 0) {
      offset += Math.min((now - last) / 1000, 0.08) * 0.104
      last = now
      c.drawImage(sheet, -w / 2, -h / 2, w, h)
      for (const [d, a, s] of [
        [1.104, -0.8 + offset, 1],
        [1.18, 2.53 - offset * 0.65, 0.52],
        [1.34, 3.86 + offset * 0.52, 0.29],
        [1.048, 1 - offset, 0.3],
      ]) {
        for (let i = 0; i < 54; i++) {
          const f = 1 - i / 54
          circle(c, 0, 0, r * d, a - i * 0.012 - 0.0125, a - i * 0.012)
          c.lineWidth = 0.6 + f ** 3 * s * 3
          c.strokeStyle = 'rgba(239,222,255,' + f * f * 0.98 + ')'
          c.stroke()
        }
        comet(c, Math.cos(a) * r * d, Math.sin(a) * r * d, Math.max(5, r * 0.028) * s)
      }
    }
    if (!reduced) id = requestAnimationFrame(draw)
  }
  const resize = new ResizeObserver(() => {
    cancelAnimationFrame(id)
    w = canvas.clientWidth
    h = canvas.clientHeight
    if (!w || !h) return
    r = Math.min(w * 0.435, h * 0.325, 310)
    const ratio = Math.min(2, devicePixelRatio, Math.sqrt(6500000 / (w * h)))
    sheet.width = canvas.width = w * ratio
    sheet.height = canvas.height = h * ratio
    const cache = sheet.getContext('2d')!
    for (const ctx of [cache, c])
      ctx.setTransform(ratio, 0, 0, ratio, canvas.width / 2, canvas.height / 2)
    paint(cache, w, h, r)
    draw(0)
  })
  resize.observe(canvas)
  return () => {
    resize.disconnect()
    cancelAnimationFrame(id)
  }
}
