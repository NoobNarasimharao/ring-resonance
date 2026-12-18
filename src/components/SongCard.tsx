import { useRef, useEffect, type ReactNode } from 'react'
import { ImagePlus, Disc3, RotateCcw } from 'lucide-react'
import type { Cover } from '../audio/Artwork'
import type { Track } from '../audio/AudioEngine'
import { stamp, type Settings } from '../types'
import { BackgroundOptions } from './SettingsPanel'
import { BackgroundRenderer } from '../rendering/BackgroundRenderer'

export function Backdrop({ s, cover }: { s: Settings; cover?: Cover }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const el = ref.current!,
      c = el.getContext('2d')!,
      bg = new BackgroundRenderer()
    const ro = new ResizeObserver(() => {
      el.width = el.clientWidth
      el.height = el.clientHeight
      c.translate(el.width / 2, el.height / 2)
      bg.draw(c, el.width, el.height, s, cover, 4, 0.4)
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [s, cover])
  return <canvas className="ambient preview" ref={ref} aria-hidden="true" />
}
export function ArtControl({
  custom,
  hasOriginal,
  busy,
  error,
  change,
}: {
  custom: boolean
  hasOriginal: boolean
  busy: boolean
  error: string
  change: (file?: File) => void
}) {
  const ref = useRef<HTMLInputElement>(null)
  return (
    <div className="artwork-actions">
      <input
        type="file"
        aria-label="Custom artwork"
        hidden
        accept="image/*"
        ref={ref}
        onChange={(e) => {
          if (e.target.files?.length) change(e.target.files[0])
          e.target.value = ''
        }}
      />
      <button className="link" disabled={busy} onClick={() => ref.current?.click()}>
        <ImagePlus />
        {busy ? 'Reading image…' : 'Upload artwork'}
      </button>
      {custom && (
        <button className="link" onClick={() => change()}>
          <RotateCcw />
          {hasOriginal ? 'Restore original artwork' : 'Remove custom artwork'}
        </button>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  )
}
export function SongCard({
  track,
  cover,
  s,
  update,
  children,
}: {
  track: Track
  cover?: Cover
  s: Settings
  update: (v: Settings) => void
  children: ReactNode
}) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    if (cover) ref.current?.getContext('2d')?.drawImage(cover.image, 0, 0, 460, 460)
  }, [cover])
  return (
    <aside className="album">
      <div className="cover">
        {cover ? <canvas ref={ref} width={460} height={460} aria-label="Song artwork" /> : <Disc3 />}
      </div>
      <div className="title-block">
        <h2 className="truncate" title={track.title}>
          {track.title}
        </h2>
        {track.artist && <p className="truncate">{track.artist}</p>}
        <p className="truncate">
          {track.album ? track.album + ' · ' : ''}
          {stamp(track.total)}
        </p>
      </div>
      {children}
      <BackgroundOptions s={s} update={update} />
    </aside>
  )
}
