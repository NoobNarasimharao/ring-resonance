// 16-bit mono PCM in memory. No fixture is written to disk.
export function tone(seconds: number) {
  const rate = 22050,
    n = seconds * rate
  const b = Buffer.alloc(44 + n * 2)
  b.write('RIFF')
  b.writeUInt32LE(b.length - 8, 4)
  b.write('WAVEfmt ', 8)
  b.writeUInt32LE(16, 16)
  b.writeUInt16LE(1, 20)
  b.writeUInt16LE(1, 22)
  b.writeUInt32LE(rate, 24)
  b.writeUInt32LE(rate * 2, 28)
  b.writeUInt16LE(2, 32)
  b.writeUInt16LE(16, 34)
  b.write('data', 36)
  b.writeUInt32LE(n * 2, 40)
  for (let i = 0; i < n; i++) {
    const t = i / rate,
      x = t * 2 * Math.PI
    const envelope = 0.3 + 0.24 * Math.sin(0.29 * x) + 0.4 * Math.exp(-7 * (t % 0.46))
    const signal = Math.sin(x * 110) + 0.55 * Math.sin(x * 440) + 0.3 * Math.cos(x * 4100)
    b.writeInt16LE(Math.round(signal * envelope * 12000), 44 + i * 2)
  }
  return { name: 'Violet Skies.wav', mimeType: 'audio/wav', buffer: b }
}
// A real ID3v2.3 tag inside a RIFF ID3 chunk.
export function tagged(seconds: number, png: Buffer) {
  const wav = tone(seconds)
  const frame = (type: string, payload: Buffer) => {
    const header = Buffer.alloc(10)
    header.write(type)
    header.writeUInt32BE(payload.length, 4)
    return Buffer.concat([header, payload])
  }
  const text = (id: string, value: string) => frame(id, Buffer.from('\x00' + value))
  const frames = Buffer.concat([
    text('TIT2', 'Violet Skies'),
    text('TPE1', 'Nova Arc'),
    text('TALB', 'Afterglow'),
    frame('APIC', Buffer.concat([Buffer.from('\x00image/png\x00\x03\x00'), png])),
  ])
  const header = Buffer.alloc(18)
  header.write('ID3 ')
  header.writeUInt32LE(frames.length + 10, 4)
  header.write('ID3\x03', 8)
  for (let i = 0; i < 4; i++) header[17 - i] = (frames.length >>> (7 * i)) & 127
  const buffer = Buffer.concat([wav.buffer, header, frames, Buffer.alloc(frames.length % 2)])
  buffer.writeUInt32LE(buffer.length - 8, 4)
  return { ...wav, name: 'generated.wav', buffer }
}
export async function artwork(page: import('@playwright/test').Page, alternate = false) {
  const data = await page.evaluate((alt) => {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 460
    const c = canvas.getContext('2d')!
    const g = c.createLinearGradient(0, 0, 0, 460)
    const colors = alt ? ['#044744', '#049587', '#f6ffab'] : ['#220753', '#9041dc', '#ff9571']
    colors.forEach((color, i) => g.addColorStop(i * 0.34, color))
    c.fillStyle = g
    c.fillRect(0, 0, 460, 460)
    c.fillStyle = '#fff2da'
    c.shadowBlur = 28
    c.shadowColor = '#ffdfaf'
    c.beginPath()
    c.arc(242, 209, 78, 0, Math.PI * 2)
    c.fill()
    c.shadowBlur = 0
    for (let i = 0; i < 10; i++) {
      c.beginPath()
      for (let x = 0; x <= 460; x++) {
        const y =
          226 +
          i * 23 +
          Math.sin(x * 0.013 + i) * 25 +
          Math.cos(x * 0.022 + i * 2) * 12 +
          Math.sin(x * 1.1) * 1.3
        c.lineTo(x, y)
      }
      c.lineTo(460, 460)
      c.lineTo(0, 460)
      c.fillStyle = alt ? 'rgba(5,52,50,.48)' : 'rgba(33,6,77,.46)'
      c.fill()
    }
    c.fillStyle = '#fffbef'
    c.font = '600 15px sans-serif'
    c.textAlign = 'center'
    c.fillText('V I O L E T    S K I E S', 230, 55)
    return canvas.toDataURL().split(',')[1]
  }, alternate)
  return Buffer.from(data, 'base64')
}
