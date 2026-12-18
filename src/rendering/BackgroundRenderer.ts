import type { Cover } from '../audio/Artwork'
import type { Settings } from '../types'
import { random, light } from './GlowEffects'

// Three separable box filters approximate a Gaussian even on browsers that
// don't implement CanvasRenderingContext2D.filter.
function soften(ctx: CanvasRenderingContext2D, size: number, r: number) {
  const pixels = ctx.getImageData(0, 0, size, size)
  const a = pixels.data,
    b = new Uint8ClampedArray(a.length)
  function pass(input: Uint8ClampedArray, out: Uint8ClampedArray) {
    for (let y = 0; y < size; y++) {
      for (let ch = 0; ch < 3; ch++) {
        const at = (x: number) => input[(y * size + Math.max(0, Math.min(size - 1, x))) * 4 + ch]
        let sum = 0
        for (let x = -r; x <= r; x++) sum += at(x)
        for (let x = 0; x < size; x++) {
          out[(x * size + y) * 4 + ch] = sum / (2 * r + 1)
          sum += at(x + r + 1) - at(x - r)
        }
      }
    }
  }
  for (let i = 0; i < 3; i++) {
    pass(a, b)
    pass(b, a)
  }
  ctx.putImageData(pixels, 0, 0)
}
export class BackgroundRenderer {
  private cache = document.createElement('canvas')
  private cover?: Cover
  private key = ''
  private paint(s: Settings, art?: Cover) {
    const sheet = this.cache
    const n = 880
    sheet.width = sheet.height = n
    const c = sheet.getContext('2d')!
    const [a, b] =
      s.mode === 'Solid Gradient' ? [s.primary, s.secondary] : (art?.colors ?? ['#8840ef', '#321165'])
    const grad = c.createLinearGradient(0, 0, n, n)
    grad.addColorStop(0, a)
    grad.addColorStop(1, b)
    c.fillStyle = grad
    c.fillRect(0, 0, n, n)
    if (art && s.mode === 'Artwork Blur') {
      const tmp = document.createElement('canvas')
      tmp.width = tmp.height = 196
      const ctx = tmp.getContext('2d')!
      ctx.drawImage(art.image, 0, 0, 196, 196)
      soften(ctx, 196, Math.round(s.blur * 0.28))
      c.drawImage(tmp, 0, 0, n, n)
      c.globalCompositeOperation = 'soft-light'
      c.fillStyle = grad
      c.fillRect(0, 0, n, n)
      c.globalCompositeOperation = 'source-over'
    }
    c.fillStyle = '#0603179e'
    c.fillRect(0, 0, n, n)
    if (s.mode === 'Glossy Color') {
      c.save()
      c.translate(250, 196)
      c.rotate(-0.52)
      c.scale(1, 0.24)
      light(c, 0, 0, 570, '#fffbff', 0.32)
      c.translate(100, 2200)
      light(c, 0, 0, 520, '#ffffff', 0.18)
      c.restore()
      const edge = c.createLinearGradient(150, 250, 500, 750)
      edge.addColorStop(0, '#ffffff10')
      edge.addColorStop(0.46, '#ffffff04')
      edge.addColorStop(1, '#ffffff14')
      c.fillStyle = edge
      c.beginPath()
      c.moveTo(0, 0)
      c.lineTo(0, 645)
      c.bezierCurveTo(240, 353, 610, 705, 880, 160)
      c.lineTo(880, 0)
      c.fill()
    }
    const vignette = c.createRadialGradient(440, 440, 50, 440, 440, 575)
    vignette.addColorStop(0, '#06021447')
    vignette.addColorStop(0.55, '#07031268')
    vignette.addColorStop(1, '#02010cf7')
    c.fillStyle = vignette
    c.fillRect(0, 0, n, n)
    const rand = random(1942)
    const pixels = c.getImageData(0, 0, n, n)
    for (let i = 0; i < pixels.data.length; i += 4) {
      const v = (rand() - 0.5) * 9
      for (let ch = 0; ch < 3; ch++) pixels.data[i + ch] += v
    }
    c.putImageData(pixels, 0, 0)
    for (let i = 0; i < 680; i++) {
      c.fillStyle = 'rgba(245,236,255,' + rand() * 0.53 + ')'
      c.fillRect(rand() * n, rand() * n, rand() * 1.45, 1.2)
    }
  }
  draw(
    c: CanvasRenderingContext2D,
    w: number,
    h: number,
    s: Settings,
    art: Cover | undefined,
    t: number,
    energy: number,
    burst = 0,
  ) {
    const key = [s.mode, s.primary, s.secondary, s.blur].join(',')
    if (key !== this.key || art !== this.cover) {
      this.paint(s, art)
      this.key = key
      this.cover = art
    }
    c.drawImage(this.cache, -w / 2, -h / 2, w, h)
    c.globalCompositeOperation = 'lighter'
    const motion = s.reduced ? 0 : 1
    const x = Math.sin(t * 0.32) * w * 0.26 * motion
    const y = Math.cos(t * 0.24) * h * 0.21 * motion
    const [a, b] =
      s.mode === 'Solid Gradient' ? [s.primary, s.secondary] : (art?.colors ?? ['#8c54ff', '#7757ef'])
    light(c, x, y, Math.max(w, h) * 0.53, a, 0.15 + energy * 0.16 * motion + burst * 0.24)
    light(c, -x, -y, Math.max(w, h) * 0.42, b, 0.12 + energy * 0.14 * motion)
    c.globalCompositeOperation = 'source-over'
  }
}
