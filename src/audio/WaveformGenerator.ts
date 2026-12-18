// Store peaks only at a bounded resolution, including every channel.
export function peaks(buffer: AudioBuffer) {
  const size = Math.min(buffer.length, 32000, Math.ceil(buffer.duration * 180))
  const bins = new Float32Array(size)
  let max = 0.0001
  for (let c = 0; c < buffer.numberOfChannels; c++) {
    const samples = buffer.getChannelData(c)
    let pos = 0
    for (let i = 0; i < size; i++) {
      const end = Math.floor(((i + 1) * samples.length) / size)
      let peak = bins[i]
      while (pos < end) peak = Math.max(peak, Math.abs(samples[pos++]))
      bins[i] = peak
      max = Math.max(max, peak)
    }
  }
  return bins.map((x) => Math.sqrt(x / max))
}
