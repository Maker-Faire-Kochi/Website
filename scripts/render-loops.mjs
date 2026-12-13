// Renders the looping Makey vignettes to seamless alpha videos, so the page plays them with the
// video decoder instead of drawing them live every frame (heat, battery).
//
//   npm run dev                      (in another terminal)
//   node scripts/render-loops.mjs [scene ...] [--base http://localhost:3000]
//
// Each loop is one period of the scene, 30 fps, starting at the scene's poster time so the poster
// hands over to the video without a jump. Outputs public/video/<scene>.webm (VP9 + alpha: Chrome,
// Firefox) and public/video/<scene>.mov (HEVC + alpha via VideoToolbox: Safari). Needs macOS ffmpeg.
// Run it after a vignette changes and commit the outputs; it is not part of the build.
import { execFileSync } from 'node:child_process'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'
import { chromePath } from './chrome-path.mjs'

// period and poster time: app/three/scenes/mwm/vignette.ts TIMING.
export const LOOPS = {
  'mwm-timeline': { period: 16.2, poster: 2.15 },
  'mwm-rules': { period: 6.4, poster: 0.9 },
  'mwm-rewards': { period: 5.6, poster: 1.35 },
  'mwm-builddays': { period: 3.2, poster: 0.4 },
  'mwm-guidelines': { period: 4.8, poster: 1.35 },
  'mwm-stamp': { period: 2.4, poster: 1.9 },
}
const FPS = 30
const SIZE = 768

const args = process.argv.slice(2)
const baseAt = args.indexOf('--base')
const base = baseAt === -1 ? 'http://localhost:3000' : args[baseAt + 1]
const only = args.filter((a, i) => !a.startsWith('--') && args[i - 1] !== '--base')
const names = only.length ? only : Object.keys(LOOPS)

const out = fileURLToPath(new URL('../public/video/', import.meta.url))
await mkdir(out, { recursive: true })
const browser = await chromium.launch({ executablePath: chromePath(), args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })

for (const name of names) {
  const loop = LOOPS[name]
  if (!loop) throw new Error(`unknown loop ${name}`)
  const frames = Math.round(loop.period * FPS)
  const dir = await mkdtemp(join(tmpdir(), `loop-${name}-`))
  const page = await browser.newPage({ viewport: { width: SIZE, height: SIZE } })
  await page.goto(`${base}/lab/${name}?poster=1`, { waitUntil: 'networkidle' })
  await page.waitForFunction(() => window.__posterReady === true && typeof window.__posterSeek === 'function', null, { timeout: 60000 })
  // Raw DevTools capture: page.screenshot() waits on document.fonts each call and stalled on the timeline.
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } })
  for (let i = 0; i < frames; i++) {
    // Pose, then a resize wakes the stage for one frame; two rAFs make sure it was drawn.
    await page.evaluate(t => new Promise((resolve) => {
      window.__posterSeek(t)
      window.dispatchEvent(new Event('resize'))
      requestAnimationFrame(() => requestAnimationFrame(resolve))
    }), loop.poster + i / FPS)
    const { data } = await cdp.send('Page.captureScreenshot', { format: 'png' })
    await writeFile(join(dir, `${String(i).padStart(4, '0')}.png`), Buffer.from(data, 'base64'))
  }
  await page.close()
  const input = ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', join(dir, '%04d.png'), '-an']
  execFileSync('ffmpeg', [...input, '-c:v', 'libvpx-vp9', '-pix_fmt', 'yuva420p', '-crf', '36', '-b:v', '0', '-row-mt', '1', join(out, `${name}.webm`)])
  execFileSync('ffmpeg', [...input, '-c:v', 'hevc_videotoolbox', '-pix_fmt', 'bgra', '-alpha_quality', '0.8', '-q:v', '65', '-tag:v', 'hvc1', join(out, `${name}.mov`)])
  await rm(dir, { recursive: true })
  console.log(`${name}: ${frames} frames`)
}
await browser.close()
