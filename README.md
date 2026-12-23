<p align="center"><img src="brand/wordmark.svg" alt="Lensline" width="220"></p>

A teleprompter for vertical video. Your script sits in a narrow column right under the camera, so your eyes barely move and the take reads as eye contact.

Runs in the browser, installs as a PWA, no account. Scripts and takes never leave the device.

<p>
<img src="shots/library.jpg" width="19%" alt="Scripts">
<img src="shots/editor.jpg" width="19%" alt="Editor">
<img src="shots/camera.jpg" width="19%" alt="Recording">
<img src="shots/camera-grid.jpg" width="19%" alt="Framing tools">
<img src="shots/review.jpg" width="19%" alt="Review">
</p>

## Features

**Prompter**
- Three modes: **Scroll** at a steady words-per-minute that holds while you're quiet, **Voice** that follows what you say and waits when you stop, **Phrases** that shows a few big words at a time. Scroll and Phrases read the mic level, so they work in every browser.
- Pause button (or tap the text), drag to move back, change speed and text size mid-take.
- Keyboard and Bluetooth page-turner support (space, arrows, page up/down).
- Mirror mode for glass teleprompter rigs.

**Camera**
- True 9:16 frame: what you see is the file you get, cropped on a canvas if the camera won't deliver portrait.
- Zoom chips and pinch zoom (native where supported, digital otherwise), 0.5× when the phone exposes an ultra-wide lens.
- Flash, tap to focus, brightness, rule-of-thirds grid, Reels safe-zone overlay, screen ring light.
- Mic level meter that warns if no sound is coming in. Screen stays awake while recording.
- Countdown (3, 5 or 10 s).

**Takes**
- Record several takes per script, flip between them with thumbnails, save or share the best.
- Saves as MP4 where the browser can record it, WebM otherwise.

**Scripts**
- Saved as you type, search, duplicate, record straight from the list.
- Reading-time estimate at your current speed.

Light and dark themes follow the system.

<p>
<img src="docs/empty.jpg" width="24%" alt="First run">
<img src="docs/library-dark.jpg" width="24%" alt="Dark mode">
<img src="docs/settings-dark.jpg" width="24%" alt="Settings">
</p>
<img src="docs/editor-desktop.jpg" width="98%" alt="Editor on desktop">

## How it works

- **The app has no framework.** The camera app is plain HTML, CSS and JavaScript, so it starts fast on a phone. `lib.js` holds the pure logic (word timing, phrase splitting, voice matching) and is unit-tested in Node; `app.js` is the UI.
- **The landing page is React.** It lives in `site/`, is built with Vite, and uses animated components from [React Bits](https://reactbits.dev): BlurText, RotatingText, SplitText, ScrollReveal, CountUp, TiltedCard, SpotlightCard, Magnet, AnimatedContent, FadeContent, Noise and GradualBlur. They are copied into `site/src/bits/` (MIT + Commons Clause, see the licence there). The build copies the app next to it in `dist/`.
- **Voice follow.** The Web Speech API streams what you say. `follow()` takes the last few spoken words and looks for them in a window just behind and ahead of your place in the script, scoring matches by word, by distance and by direction. It moves forward on a fairly confident match and only moves back on a very confident one, so a misheard word can't throw you off.
- **Strict CSP.** `script-src 'self'`, `style-src 'self'`, no inline code or styles anywhere. Dynamic values go through CSS custom properties set from JS. A test fails the build if any page has inline script, style or event handlers.
- **Recording.** `MediaRecorder` with MP4/H.264 first. When the frame needs cropping or digital zoom, frames are drawn to a canvas and recorded from `captureStream`.
- **Type.** Atkinson Hyperlegible Next, chosen for legibility at a glance, self-hosted as a 34 KB Latin subset.

## Run locally

```bash
npm install
npm run dev
```

Open http://127.0.0.1:5173 for the landing page and http://127.0.0.1:5173/app for the app.

To check the production build with the same security headers as Vercel (`vercel.json`):

```bash
npm run build
node tests/serve.cjs
```

That serves `dist/` at http://127.0.0.1:4173.

## Tests

```bash
node --test tests/*.test.cjs
```

Unit tests for `lib.js`, security checks on the pages and headers, browser tests that drive the whole app in Chromium with a fake camera and microphone, and a build of the landing page loaded under the production CSP. Without Playwright installed the browser tests are skipped.

## Brand

The logo is the dotless ı from the typeface with a red recording dot as its tittle: the camera sits where your eye would be. Files are in `brand/`.

Font: Atkinson Hyperlegible Next, SIL Open Font License (`fonts/LICENSE.txt`).
