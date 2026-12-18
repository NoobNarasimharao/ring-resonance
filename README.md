# Ring Escape

[Open the visualizer](https://noobnarasimharao.github.io/ring-resonance/) · [Build and deployment](https://github.com/NoobNarasimharao/ring-resonance/actions/workflows/deploy.yml)

Pick a song and watch a glowing ball work its way out of **2,000 touching rings**. Each ring has a single opening. Moving outward brings up the music, and impacts briefly quiet it. Once the ball clears the outer edge, the rest of the selection plays at your chosen listening level.

![Ring Escape opening screen](docs/welcome.png)

## Using the visualizer

1. Select or drop an audio file. The editor displays embedded title, artist, album, cover and the playback duration. If title tags are absent it uses the filename.
2. Keep the original cover or choose **Upload artwork**. Restore the embedded cover or remove a custom image at any time. Choose **Artwork Blur**, **Glossy Color** or a two-color **Solid Gradient**. The default without art is purple.
3. Drag the selection or either handle, scroll the waveform and zoom in to refine the starting point. Choose 30–40 seconds, or use the complete song if shorter. The play button previews the selection and the loop button repeats it.
4. Press **Start Visualization**. Tap or click to steer. You can pause, restart, mute, change volume, request fullscreen, hide controls, or return to the editor. Tap once to restore hidden controls. With focus on the scene, Space toggles playback and H toggles controls.
5. Under **Settings**, change the number of rings, shape, physics, volume response, background, effects and rendering quality. Layout changes to the ring count, spacing, thickness or ball size apply on restart. The center can show a remaining count, percentage, title, artwork or nothing. All central elements are decorative.

![Waveform, local artwork and track information](docs/editor.png)
![Touching ring layers surrounding the open center](docs/simulation.png)
![The released track after the final ring](docs/release.png)

<details><summary>Mobile finale</summary>

<img src="docs/burst.png" width="300" alt="Expanding particle burst on a mobile viewport">

</details>

The screenshots show the actual application using an in-memory PCM signal and a procedurally drawn test cover.

## How it works

| Code | Responsibility |
| --- | --- |
| `src/App.tsx` and `src/components` | React screen state, touch and keyboard input, clip editing, playback and preference controls |
| `src/audio/AudioEngine.ts` | One reusable Web Audio context, decoded buffer, bounded sources, pause offsets, envelope, motion gain and master volume |
| `src/audio/Artwork.ts` | Local music-metadata parsing, bitmap decoding, square crops and dominant and contrasting color sampling |
| `src/physics` | Fixed 120 Hz simulation, moving endpoint collisions, dense and sparse layouts, event reporting and gain target |
| `src/rendering` | Responsive Canvas 2D, cached lighting, grain, blur, a particle pool and adaptive pixel density |

### Physics and timing

The ball starts at the origin and can cross the center freely. The physics clock advances in fixed steps against elapsed AudioContext time. Substeps bound relative ball and tip motion. The solver projects onto solid arcs or their moving rounded endpoints and reflects velocity relative to the contact surface.

The ball rebounds off the inner face of the next solid ring. Gravity curves each flight, and the moving rim transfers a small amount of tangential momentum when the ball bounces. Cleared layers stay gone, so the ball can travel back across the full center as the playable space grows. The count holds between crossings and drops in bursts as the ball escapes through aligned openings.

At 10–3,000 rings, adjacent radial boundaries touch. Neighboring subpixel layers rotate together in bands with staggered openings. The solver checks the closest layer at each moving edge to avoid applying hundreds of collision corrections to one impact. It records each ring's centerline crossing and waits for the trailing edge of the ball to clear before removing that ring. For 3–9 rings each arc rotates separately.

The timing controller estimates where free flight will meet the rim and varies the rotation of upcoming gaps to aim for the last escape around 88% of the clip. Only measured crossings change the count. A shockwave and particle burst accompany the last escape, followed by the cover and track title until the source ends.

### Audio

The graph runs from a bounded AudioBufferSourceNode through a short boundary envelope, AnalyserNode, motion GainNode and master GainNode. Each resume creates a source with the remaining sample duration. Preview loops have explicit start and end points. Bass, mids, treble, RMS and peaks are measured upstream of the motion gain.

The gain target uses radial distance divided by the outer radius, a configurable curve and accumulated collision pressure. Impacts add pressure, pressure decays between hits and valid crossings release it. The gain follows the target using smooth AudioParam automation. The final crossing restores unity on the motion node, preserving the user's master volume.

## Privacy

**Your music stays on your device.** Files are read into memory with the File API. No upload, analytics, authentication, database or external audio service is involved. Artwork uses local bitmaps and canvases. Temporary bitmaps are closed after sampling. Changing tracks drops references to the previous buffer, waveform and covers. The app writes preferences only to local storage under `ring-escape-v2`.

GitHub Pages receives ordinary requests for the initial static site. The production Content Security Policy disables outgoing connections. Fonts and all codec parsers are bundled up front so selecting a file need not fetch a codec-specific module. The development server uses a local Vite reload connection. Keep personal media outside the repository.

## Local development

Use Node.js 24 and npm.

```sh
git clone https://github.com/NoobNarasimharao/ring-resonance.git
cd ring-resonance
npm ci
npm run dev
```

Open the displayed address under `/ring-resonance/`. For a production check run

```sh
npm run typecheck
npm run lint
npm test
npm run build
npx playwright install chromium
npm run e2e
npm run preview
```

The Playwright configuration uses installed Chrome on Windows and Playwright Chromium elsewhere. It starts a local preview automatically. Set `SCREENSHOTS=1` to refresh the screenshots or `LIVE_URL` to test a deployed build. Browser tests generate audio, ID3 tags and artwork in memory. They check playback bounds, artwork replacement, touch-sized layouts, the full-volume tail, console errors and network traffic.

## GitHub Pages

This app keeps the original `ring-resonance` repository and URL. In **Settings → Pages**, select **GitHub Actions**. Push to `main` or manually run **Deploy Ring Escape**. CI installs the lockfile, type-checks, lints, runs unit tests, builds, runs browser tests and uploads `dist`. Only the deployment job receives Pages write and OpenID token permissions. Screens share one URL, so refreshing starts a fresh session.

For a fork with a new repository name, update the Vite base path and Playwright URLs.

## Compatibility and limits

- Use a recent browser with Web Audio, Canvas 2D and bitmap decoding. MP3, WAV, M4A, OGG, AAC and FLAC depend on the browser and operating system. DRM-protected content is unsupported.
- The app accepts up to 160 MB of audio and 20 MB per image. Decoded PCM and large images can require substantially more memory. Some phones need smaller files.
- A screen cannot resolve 2,000 individually separated strokes in this area. The physical layers remain distinct under the continuous rendering.
- Extreme settings, manual steering and very short songs may shift the escape time. A clip always ends at its selected boundary.
- Mobile browser fullscreen support varies. The automated suite covers Chromium desktop and mobile viewport layouts. Physical Android and iOS devices require separate testing.

[MIT license](LICENSE) · [Third-party notices](THIRD_PARTY_NOTICES.md)
