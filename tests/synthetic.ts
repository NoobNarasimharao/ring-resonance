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
