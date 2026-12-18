# Ring Resonance

[Open the visualizer](https://noobnarasimharao.github.io/ring-resonance/) · [Build and deployment](https://github.com/NoobNarasimharao/ring-resonance/actions/workflows/deploy.yml)

Choose a song, frame a 30–40 second passage, and steer a comet through rotating rings. Each crossing brings the recording into sharper focus. The default counter starts at 2,000 and reaches zero just before the end of the clip.

![Opening screen with a glowing violet eclipse](docs/welcome.png)

## Play

1. Pick a local audio file or drag it onto the opening screen. Headphones help reveal the gradual change in tone.
2. Drag the highlighted window or its ends. Scroll the waveform, zoom in, or jump by one segment. Preview and optionally loop the selection. For shorter songs the full recording plays.
3. Select **Start Experience**. Tap or click inside the simulation to redirect the ball. Use the controls to pause, restart, change volume or switch to fullscreen. With focus on the scene, Space toggles playback and H toggles the controls. Tap the canvas to restore hidden controls.
4. In **Settings**, adjust the physics, palette, effects, starting count, graphics quality and reduced motion. Turn off **Muffled intro** for the original sound throughout. After the burst, replay or choose another passage or file.

![Waveform and clip editor using a generated test signal](docs/editor.png)

![Rotating ink rings, countdown and luminous ball in motion](docs/simulation.png)

<details><summary>Mobile finale</summary>

<img src="docs/burst.png" width="300" alt="Red shockwaves and particles at zero">

</details>

All screenshots come from the running app. The test track is a generated PCM signal.

## Privacy

**Your music stays on your device.** The File API reads the chosen file into memory. Web Audio decodes it, and the waveform generator scans every channel locally. No backend, analytics, remote fonts, account, file upload or external audio API is involved. GitHub Pages serves the static site and receives ordinary page requests. The production Content Security Policy disables outgoing connections with `connect-src 'none'`. Development mode uses Vite's local reload connection.

Changing songs releases the previous buffer and waveform. Closing the page drops the session. Only display and filter preferences are written to local storage under `ring-settings`. No audio, filename, selection, or extracted features are saved. Audio extensions are ignored by Git. Keep personal files outside the checkout.

## Architecture

| Module | Responsibility |
| --- | --- |
| `src/App.tsx`, `src/components` | React screen state, file input, pointer and keyboard controls, preferences and responsive Tailwind UI |
| `src/audio` | Buffer lifetime, waveform peaks, transport, FFT, RMS and transient measurements, low-pass automation |
| `src/physics` | Fixed-step motion, moving arc collisions, transit detection and event-weighted progress |
| `src/rendering` | Canvas 2D, cached grain, brush paths, pooled particles, trails and procedural lighting |

**Audio.** Each play or resume starts a new buffer source with a precise offset and remaining duration. Loop previews use explicit loop points. A short gain envelope softens boundaries. An analyser before the filter feeds the renderer, so high-frequency detail can affect motion even during the muffled intro. The low-pass frequency interpolates geometrically through 220, 800, 2,500 and 8,000 Hz to Nyquist. Smoothed dry and wet gains return the signal to a direct path before the finale. A separate gain controls volume.

**Physics.** A 120 Hz integrator subdivides motion according to ball speed and ring tip speed. The collision solver finds the nearest point on an arc or its round end caps, corrects overlap and reflects relative velocity. A passage counts only after the ball clears the expanded ring on the opposite side. The Web Audio clock supplies elapsed time. A nonlinear curve with diminishing event bonuses prevents stalls and reaches zero at 96.6% of the segment.

**Rendering.** Animation frames sample bass, mids, treble, RMS and transient levels. The renderer caches a textured background and brush geometry, caps pixel density by quality, reduces resolution on sustained slow frames and reuses a fixed particle pool. All scenes are generated locally.

## Develop and test

Use Node.js 24 and npm. From a terminal run

```sh
git clone https://github.com/NoobNarasimharao/ring-resonance.git
cd ring-resonance
npm ci
npm run dev
```

Open the printed URL at `/ring-resonance/`. To check a production build run

```sh
npm run typecheck
npm run lint
npm test
npm run build
npx playwright install chromium
npm run e2e
npm run preview
```

Playwright starts a preview server for tests. On Windows the configuration uses installed Google Chrome. Other platforms use Playwright Chromium. The browser tests generate WAV buffers in memory, audit network traffic and console errors, and exercise the editor, preview, visualizer, fullscreen and finale. Set `SCREENSHOTS=1` for screenshot capture or `LIVE_URL` to run against a deployed build.

## Deploy with GitHub Pages

Use a public repository named `ring-resonance`. Under **Settings → Pages → Build and deployment**, choose **GitHub Actions** as the source. Push to `main` or manually run **Deploy Ring Resonance** in Actions. The workflow installs locked dependencies, type-checks, lints, runs unit tests, builds, runs Chromium tests and uploads `dist` to Pages. Only the deployment job receives Pages write and OpenID token permissions.

Vite builds for `/ring-resonance/`. Change `base` and the Playwright URLs if renaming the repository. The app keeps screens in memory at a single URL, so refresh opens the initial screen without a routing fallback.

## Compatibility and limits

- Designed for current desktop browsers, Android Chrome and iOS Safari. Browser and OS decoders determine support for MP3, WAV, AAC, M4A, OGG and FLAC. DRM-protected files cannot be decoded.
- Decoding expands compressed audio into PCM. The input limit is 160 MB, and devices with less memory may need much smaller files. Exact timing is relative to the decoded buffer, including any codec padding.
- Performance varies with screen resolution, GPU and power settings. Reduce graphics quality and particles on slower devices. Background tabs can throttle animation.
- Mobile browsers may restrict native fullscreen, audio startup or output volume. Use device controls as needed. The app provides a viewport-sized canvas when native fullscreen is unavailable.
- Automated browser coverage uses Chromium with desktop and mobile viewport sizes. Physical phones and other browser engines require separate checks.

## License

[MIT](LICENSE). Manrope is distributed under the SIL Open Font License. Lucide icons are distributed under the ISC license with attribution for Feather-derived icons. See [third-party notices](THIRD_PARTY_NOTICES.md).
