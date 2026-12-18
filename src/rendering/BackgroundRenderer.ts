import { circle, random } from './GlowEffects'
export class BackgroundRenderer {
  private cache = document.createElement('canvas')
  private color = ''
  draw(c: CanvasRenderingContext2D, w: number, h: number, color: string) {
    if (color !== this.color) {
      this.color = color
      this.cache.width = this.cache.height = 1560
      const g = this.cache.getContext('2d')!
      g.translate(780, 780)
      const fill = g.createRadialGradient(0, 0, 10, 0, 0, 780)
      fill.addColorStop(0, '#bb85ff')
      fill.addColorStop(0.38, color)
      fill.addColorStop(0.63, '#160b25')
      fill.addColorStop(1, '#030206')
      g.fillStyle = fill
      g.fillRect(-780, -780, 1560, 1560)
      const rand = random(124)
      for (let i = 5; i < 780; i += 2 + rand() * 3) {
        circle(g, 0, 0, i)
        g.strokeStyle = rand() > 0.52 ? '#07010e39' : '#d282ff16'
        g.lineWidth = rand() * 1.5
        g.stroke()
      }
      const data = g.getImageData(0, 0, 1560, 1560)
      for (let i = 0; i < data.data.length; i += 4) {
        const noise = (rand() - 0.5) * 13
        for (let j = 0; j < 3; j++) data.data[i + j] += noise
      }
      g.putImageData(data, 0, 0)
      for (let i = 0; i < 2100; i++) {
        g.fillStyle = 'rgba(224,182,255,' + rand() * 0.6 + ')'
        g.fillRect(rand() * 1560 - 780, rand() * 1560 - 780, 1.5, 1.5)
      }
    }
    c.fillStyle = '#030206'
    c.fillRect(-w / 2, -h / 2, w, h)
    c.drawImage(this.cache, -750, -750, 1500, 1500)
  }
}
