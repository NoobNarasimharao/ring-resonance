import { Headphones, LockKeyhole, Upload, LoaderCircle } from 'lucide-react'
import { useRef, useEffect } from 'react'
import { landing } from '../rendering/LandingArt'

export function Artwork({ reduced }: { reduced: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => landing(ref.current!, reduced), [reduced])
  return <canvas aria-hidden="true" className="ambient" ref={ref} />
}
export function Privacy() {
  return (
    <p className="privacy flex items-center justify-center gap-2">
      <LockKeyhole size={14} />
      Your music stays on your device.
    </p>
  )
}
export function AudioUploader({
  choose,
  busy,
  drag,
}: {
  choose: () => void
  busy: boolean
  drag: boolean
}) {
  return (
    <>
      <main className={'hero enter ' + (drag ? 'dropping' : '')}>
        <div className="signal" aria-hidden="true">
          {[9, 17, 30, 19, 44, 28, 16, 34, 21, 12, 6].map((h, i) => (
            <i key={i} style={{ height: h + 'px' }} />
          ))}
        </div>
        <h1>Ring Escape</h1>
        <p className="subtitle">Escape the rings. Release the music.</p>
        <button className="primary" onClick={choose} disabled={busy}>
          {busy ? <LoaderCircle className="animate-spin" /> : <Upload />}
          {busy ? 'Decoding…' : 'Select Song'}
        </button>
        <p className="drop">
          {busy
            ? 'Reading audio locally'
            : drag
              ? 'Release to load your song'
              : 'or drag and drop an audio file'}
        </p>
        <Privacy />
      </main>
      <footer className="flex items-center justify-center gap-2.5">
        <Headphones size={17} />
        Headphones recommended
      </footer>
    </>
  )
}
