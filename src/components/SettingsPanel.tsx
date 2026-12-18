import { useRef, useEffect, type ReactNode } from 'react'
import { RotateCcw, X } from 'lucide-react'
import { defaults, clamp, type Settings } from '../types'

const sliders = [
  ['rings', 'Number of rings', 3, 3000, 1],
  ['thickness', 'Ring thickness', 2, 8, 1],
  ['spacing', 'Ring spacing', 33, 43, 1],
  ['radius', 'Ball size', 4, 9, 1],
  ['gap', 'Gap angle', 34, 92, 1],
  ['rotation', 'Ring rotation speed', 0.4, 1.8, 0.1],
  ['speed', 'Ball speed', 0.6, 1.6, 0.1],
  ['glow', 'Ball glow', 0, 2, 0.1],
  ['trail', 'Trail length', 8, 72, 1],
  ['particles', 'Particle intensity', 0, 1.5, 0.1],
  ['reactivity', 'Audio reactivity', 0, 2, 0.1],
  ['startVolume', 'Starting audio volume', 0, 0.65, 0.01],
  ['curve', 'Volume progression curve', 0.6, 2.5, 0.05],
  ['master', 'Master volume', 0, 1, 0.01],
  ['blur', 'Background blur', 8, 70, 1],
] as const
const options = {
  quality: ['Low', 'Medium', 'High', 'Ultra'],
  overlay: ['Remaining rings', 'Progress', 'Song title', 'Artwork', 'None'],
  mode: ['Artwork Blur', 'Glossy Color', 'Solid Gradient'],
}
const toggles = {
  border: 'Glossy artwork border',
  textured: 'Textured rings',
  reduced: 'Reduced motion',
}
const keys = <T extends object>(o: T) => Object.keys(o) as (keyof T)[]
const colors = { neon: 'Ring color', primary: 'Primary color', secondary: 'Secondary color' }
export function initialSettings() {
  const s = { ...defaults, reduced: matchMedia('(prefers-reduced-motion: reduce)').matches }
  try {
    const v = JSON.parse(localStorage.getItem('ring-escape-v2') || '{}')
    for (const [k, , lo, hi, step] of sliders)
      if (Number.isFinite(v[k])) s[k] = clamp(step === 1 ? Math.round(v[k]) : v[k], lo, hi)
    for (const k of keys(options)) if (options[k].includes(v[k])) s[k] = v[k]
    for (const k of keys(colors)) if (/^#[a-f0-9]{6}$/i.test(v[k])) s[k] = v[k]
    for (const k of keys(toggles)) if (typeof v[k] === 'boolean') s[k] = v[k]
  } catch {
    /* Private browsing may restrict storage. */
  }
  return s
}
export function BackgroundOptions({ s, update }: { s: Settings; update: (s: Settings) => void }) {
  return (
    <div className="mode-options">
      <label className="row">
        Background mode
        <select value={s.mode} onChange={(e) => update({ ...s, mode: e.target.value })}>
          {options.mode.map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
      </label>
      {s.mode === 'Solid Gradient' && (
        <div className="row">
          {(['primary', 'secondary'] as const).map((k) => (
            <label className="row gap-2" key={k}>
              {colors[k]}
              <input type="color" value={s[k]} onChange={(e) => update({ ...s, [k]: e.target.value })} />
            </label>
          ))}
        </div>
      )}
    </div>
  )
}
export function SettingsPanel({
  s,
  update,
  close,
  children,
  playing,
}: {
  s: Settings
  update: (s: Settings) => void
  close: () => void
  children?: ReactNode
  playing: boolean
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    dialog.current?.showModal()
  }, [])
  return (
    <dialog
      className="settings"
      aria-label="Settings"
      ref={dialog}
      onCancel={close}
      onClick={(e) => {
        if (e.target === dialog.current) close()
      }}
    >
      <section className="flex flex-col gap-4">
        <div className="row">
          <h2>Settings</h2>
          <button className="icon" aria-label="Close settings" onClick={close}>
            <X />
          </button>
        </div>
        {children}
        <BackgroundOptions s={s} update={update} />
        {(['overlay', 'quality'] as const).map((k) => (
          <label className="row" key={k}>
            {k === 'overlay' ? 'Central overlay' : 'Graphics quality'}
            <select value={s[k]} onChange={(e) => update({ ...s, [k]: e.target.value })}>
              {options[k].map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </label>
        ))}
        <label className="row">
          Ring color
          <input type="color" value={s.neon} onChange={(e) => update({ ...s, neon: e.target.value })} />
        </label>
        {keys(toggles).map((k) => (
          <label key={k} className="row">
            {toggles[k]}
            <input
              type="checkbox"
              checked={s[k]}
              onChange={(e) => update({ ...s, [k]: e.target.checked })}
            />
          </label>
        ))}
        {playing && (
          <p className="note">Ring count, thickness, spacing and ball size take effect on restart.</p>
        )}
        <p className="note">
          At 10 or more rings, thickness and spacing set the depth of the packed layers. The edges touch.
        </p>
        {sliders.map(([k, label, min, max, step]) => (
          <div key={k}>
            <span className="row">
              {label}
              {k === 'rings' ? (
                <input
                  type="number"
                  aria-label="Exact ring count"
                  key={s.rings}
                  min={min}
                  max={max}
                  defaultValue={s.rings}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') e.currentTarget.blur()
                  }}
                  onBlur={(e) => {
                    const n = clamp(Math.round(+e.target.value), min, max)
                    e.target.value = String(n)
                    update({ ...s, rings: n })
                  }}
                />
              ) : (
                <b>
                  {k === 'master' || k === 'startVolume' ? Math.round(s[k] * 100) + '%' : s[k]}
                  {k === 'gap' ? '°' : ''}
                </b>
              )}
            </span>
            <input
              aria-label={label}
              type="range"
              min={min}
              max={max}
              step={step}
              value={s[k]}
              onChange={(e) => update({ ...s, [k]: +e.target.value })}
            />
          </div>
        ))}
        <button className="secondary justify-center" onClick={() => update(defaults)}>
          <RotateCcw />
          Reset to Defaults
        </button>
      </section>
    </dialog>
  )
}
