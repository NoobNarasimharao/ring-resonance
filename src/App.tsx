import { useCallback, useEffect, useRef, useState } from 'react'
import { SlidersHorizontal, RotateCcw, X, Music2, Scissors } from 'lucide-react'
import { coverFrom, type Cover } from './audio/Artwork'
import { ArtControl, SongCard, Backdrop } from './components/SongCard'
import { AudioEngine, type Track } from './audio/AudioEngine'
import mark from './mark.svg?inline'
import { segment, type Settings } from './types'
import { AudioUploader, Artwork } from './components/AudioUploader'
import { WaveformSelector } from './components/WaveformSelector'
import { Visualizer } from './components/Visualizer'
import { SettingsPanel, initialSettings } from './components/SettingsPanel'

type Screen = 'home' | 'select' | 'play' | 'end'
export default function App() {
  const [engine] = useState(() => new AudioEngine())
  const [s, setSettings] = useState(initialSettings)
  const [screen, setScreen] = useState<Screen>('home')
  const [busy, setBusy] = useState(false)
  const [drag, setDrag] = useState(false)
  const [error, setError] = useState('')
  const [open, setOpen] = useState(false)
  const [track, setTrack] = useState<Track>()
  const [clip, edit] = useState(segment(30))
  const [custom, setCustom] = useState<Cover>()
  const [artBusy, setArtBusy] = useState(false)
  const [artError, setArtError] = useState('')
  const version = useRef(0)
  const cover = custom ?? track?.cover
  const [run, setRun] = useState(0)
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => () => engine.dispose(), [engine])
  useEffect(() => engine.setVolume(s.master), [engine, s.master])
  async function changeArt(file?: File) {
    const id = ++version.current
    setArtError('')
    if (!file) {
      setCustom(undefined)
      setArtBusy(false)
      return
    }
    setArtBusy(true)
    try {
      const art = await coverFrom(file)
      if (id === version.current) setCustom(art)
    } catch {
      if (id === version.current) setArtError('Try a supported image under 20 MB.')
    } finally {
      if (id === version.current) setArtBusy(false)
    }
  }
  const artControl = (
    <ArtControl
      hasOriginal={!!track?.cover}
      custom={!!custom}
      error={artError}
      busy={artBusy}
      change={changeArt}
    />
  )
  const update = (value: Settings) => {
    setSettings(value)
    try {
      localStorage.setItem('ring-escape-v2', JSON.stringify(value))
    } catch {
      /* Session only */
    }
  }
  const navigate = useCallback(
    (next: Screen) => {
      engine.reset()
      if (next === 'home') {
        engine.release()
        setTrack(undefined)
        version.current++
        setCustom(undefined)
        setArtBusy(false)
        setArtError('')
      }
      if (next !== 'play' && document.fullscreenElement) void document.exitFullscreen().catch(() => {})
      setScreen(next)
      setError('')
      setOpen(false)
    },
    [engine],
  )
  async function load(file?: File) {
    if (!file || busy) return
    navigate('home')
    setBusy(true)
    try {
      const song = await engine.load(file)
      setTrack(song)
      edit(segment(song.total))
      setScreen('select')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Audio unavailable. Try a smaller file.')
    } finally {
      setBusy(false)
    }
  }
  function fail() {
    setError('Playback was blocked. Press play to try again.')
  }
  function start() {
    engine.reset()
    engine.play(clip, false, s.startVolume, fail)
    setRun((v) => v + 1)
    setScreen('play')
    setError('')
  }
  const home = () => navigate('home')
  const back = () => navigate('select')
  const settings = () => setOpen(true)
  return (
    <div
      className={'shell ' + screen + (s.reduced ? ' reduce' : '')}
      onDragOver={(e) => {
        e.preventDefault()
        if (screen === 'home') setDrag(true)
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) setDrag(false)
      }}
      onDrop={(e) => {
        e.preventDefault()
        setDrag(false)
        if (screen === 'home') void load(e.dataTransfer.files[0])
      }}
    >
      <input
        ref={input}
        type="file"
        hidden
        accept="audio/*,.mp3,.wav,.m4a,.aac,.ogg,.flac"
        onChange={(e) => {
          void load(e.target.files?.[0])
          e.target.value = ''
        }}
      />
      {screen === 'home' ? (
        <Artwork reduced={s.reduced} />
      ) : (
        screen !== 'play' && <Backdrop s={s} cover={cover} />
      )}
      <header style={{ display: screen === 'play' ? 'none' : undefined }}>
        <button className="brand" onClick={home} disabled={busy}>
          <img src={mark} width="36" alt="" />
          Ring Escape
        </button>
        <button className="secondary" onClick={settings}>
          <SlidersHorizontal />
          Settings
        </button>
      </header>
      {screen === 'home' && (
        <AudioUploader choose={() => input.current?.click()} busy={busy} drag={drag} />
      )}
      {screen === 'select' && track && (
        <WaveformSelector {...{ engine, track, clip, edit, start, fail }} back={home}>
          <SongCard {...{ s, update, track, cover }}>{artControl}</SongCard>
        </WaveformSelector>
      )}
      {screen === 'play' && track && (
        <Visualizer
          key={run}
          {...{ engine, clip, s, back, settings, fail, track, cover, update, home }}
          restart={start}
          done={() => navigate('end')}
          renderError={() => {
            back()
            setError('Canvas unavailable. Try lowering graphics quality or closing other tabs.')
          }}
        />
      )}
      {screen === 'end' && (
        <main className="finish enter">
          <div className="eyebrow">Experience complete</div>
          <h1>Ring Escape</h1>
          <p className="truncate">{track?.title}</p>
          <button className="primary" onClick={start}>
            <RotateCcw />
            Replay
          </button>
          <div className="flex flex-wrap justify-center gap-4">
            <button className="link" onClick={back}>
              <Scissors />
              Change Segment
            </button>
            <button className="link" onClick={home}>
              <Music2 />
              Change Song
            </button>
          </div>
        </main>
      )}
      {open && (
        <SettingsPanel {...{ s, update }} playing={screen === 'play'} close={() => setOpen(false)}>
          {track && artControl}
        </SettingsPanel>
      )}
      {error && (
        <div className="notice" role="alert">
          {error}
          <button className="icon" onClick={() => setError('')} aria-label="Dismiss">
            <X />
          </button>
        </div>
      )}
    </div>
  )
}
