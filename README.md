# Lensline

A teleprompter for vertical video. Your script sits right under the camera, in a narrow column, so your eyes barely move and it reads as eye contact.

## What it does

- **Scripts**: keep as many as you like. They save on the device as you type.
- **Three prompter modes**: Scroll (steady pace), Voice (follows what you say and waits when you stop), Phrases (a few big words at a time).
- **Live controls on camera**: tap the text to pause, drag to move, change speed and text size mid-take, keyboard and Bluetooth page-turner support.
- **Camera**: true 9:16 framing that matches the saved file, zoom (pinch or 1×/2×, 0.5× where the phone has an ultra-wide), flash, tap to focus and brightness where the browser supports them, grid, Reels safe zone, screen ring light, mic level meter with a warning if no sound comes in.
- **Takes**: record several, compare, save or share the best, delete the rest.

## Run locally

```bash
node tests/serve.cjs
```

Then open http://127.0.0.1:4173. The server sends the same security headers as production.

## Tests

```bash
node --test tests/*.test.cjs
```

The browser tests use Playwright with a fake camera. Without Playwright installed they are skipped.

## Brand

`brand/` holds the logo (`logo.svg`), wordmark (`wordmark.svg`) and a square app icon (`icon-full.svg`). The type is Atkinson Hyperlegible Next, chosen for legibility at a glance. The red dot is the lens.
