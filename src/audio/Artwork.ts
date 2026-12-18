import { parseBuffer, selectCover } from 'music-metadata'

export type Cover = { image: HTMLCanvasElement; colors: [string, string] }
export function palette(pixels: Uint8ClampedArray): [string, string] {
  const bins = new Map<number, { rgb: number[]; n: number }>()
  for (let i = 0; i < pixels.length; i += 4) {
    if (pixels[i + 3] < 100) continue
    const rgb = [pixels[i], pixels[i + 1], pixels[i + 2]]
    const key = (rgb[0] >> 5) * 64 + (rgb[1] >> 5) * 8 + (rgb[2] >> 5)
    const bin = bins.get(key) ?? { rgb: [0, 0, 0], n: 0 }
    rgb.forEach((v, j) => (bin.rgb[j] += v))
    bin.n++
    bins.set(key, bin)
  }
  const list = [...bins.values()]
    .map(({ rgb, n }) => {
      const values = rgb.map((v) => v / n)
      return { values, weight: n * (0.24 + (Math.max(...values) - Math.min(...values)) / 125) }
    })
    .sort((a, b) => b.weight - a.weight)
  const a = list[0]?.values ?? [118, 66, 204]
  const b =
    list.find(({ values }) => Math.hypot(...a.map((v, i) => v - values[i])) > 105)?.values ??
    a.map((v) => 255 - v)
  const hex = (rgb: number[]) =>
    '#' + rgb.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')
  return [hex(a), hex(b)]
}
export async function coverFrom(file: Blob): Promise<Cover> {
  if (!file.size || file.size > 20 * 1024 * 1024) throw Error('Choose an image under 20 MB.')
  const bitmap = await createImageBitmap(file)
  try {
    const image = document.createElement('canvas')
    const size = Math.min(bitmap.width, bitmap.height)
    if (!size) throw Error('Invalid artwork')
    image.width = image.height = Math.min(1024, size)
    image
      .getContext('2d')!
      .drawImage(
        bitmap,
        (bitmap.width - size) / 2,
        (bitmap.height - size) / 2,
        size,
        size,
        0,
        0,
        image.width,
        image.height,
      )
    const sample = document.createElement('canvas')
    sample.width = sample.height = 48
    const ctx = sample.getContext('2d')!
    ctx.drawImage(image, 0, 0, 48, 48)
    return { image, colors: palette(ctx.getImageData(0, 0, 48, 48).data) }
  } finally {
    bitmap.close()
  }
}
export async function readTags(bytes: ArrayBuffer, file: File) {
  const tags = await parseBuffer(new Uint8Array(bytes), {
    mimeType: file.type,
    path: file.name,
    size: file.size,
  }).catch(() => null)
  const common = tags?.common
  const picture = common?.picture && selectCover(common.picture)
  const cover = picture
    ? await coverFrom(new Blob([new Uint8Array(picture.data)], { type: picture.format })).catch(
        () => undefined,
      )
    : undefined
  return {
    title: common?.title?.trim() || file.name,
    artist: common?.artist || common?.albumArtist || '',
    album: common?.album || '',
    duration: tags?.format.duration,
    cover,
  }
}
