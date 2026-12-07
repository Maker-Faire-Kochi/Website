// Renders the still posters each 3D slot shows before its first frame, and to
// reduced-motion, Save-Data and no-WebGL visitors.
//
//   npm run dev                      (in another terminal)
//   node scripts/render-poster.mjs [scene ...] [--base http://localhost:3000]
//
// Each scene is opened at /lab/<scene>?poster=1, which places it in its fixed
// poster pose on a transparent page and sets window.__posterReady after fonts
// and two drawn frames. The capture is lossless PNG; sharp then encodes AVIF
// and WebP into public/img/scenes/<scene>-<width>.<ext>.
//
// The homepage draws every scene full screen with a FOCUS box (see fit() in
// app/three/core/stage.ts), so each poster is rendered at the screen shape
// and with the focus box its chapter uses: 768 is the phone poster (portrait,
// the phone cast, the phone focus); 1440 and 2160 are desktop. Run it manually after a scene changes and
// commit the outputs -- it is not part of the build.
import { mkdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'
import sharp from 'sharp'
import { chromePath } from './chrome-path.mjs'

// The chapters' boxes stop at the dock's top, as the page measures them (SceneChapter.vue): about
// 0.74 of a 16:10 desktop's height. On a phone the drawing holds the screen above the chapter's
// story cards, so each chapter's box is its own (measured at 430x932, 2026-10-24).
const CHAPTER = { desktop: 16 / 10, focus: '0.44 1 0 0.74', phone: 430 / 932 }
const SQUARE = { desktop: 1, focus: '', phone: 1, phoneFocus: '' }
const SCENES = {
  // The hero is the whole first screen with no focus box (the words are keep-out walls); on a
  // phone it stacks under the headline, sized to the mat (80vw tall).
  hero: { desktop: 16 / 10, focus: '', phone: 1 / 0.8, phoneFocus: '' },
  backwater: { ...CHAPTER, phoneFocus: '0 1 0 0.64' },
  workshop: { ...CHAPTER, phoneFocus: '0 1 0 0.64' },
  electronics: { ...CHAPTER, focus: '0 0.6 0 0.7', phoneFocus: '0 1 0 0.61' },
  noise: { ...CHAPTER, phoneFocus: '0 1 0 0.7' },
  machines: { ...CHAPTER, phoneFocus: '0 1 0 0.59' },
  // The 404's Makey sits in a fixed SQUARE slot, so one square render is exactly what the live canvas frames at any size.
  makey404: SQUARE,
  'mwm-hero': { desktop: 12 / 5, focus: '', phone: 5 / 4, phoneFocus: '' },
  'mwm-timeline': SQUARE,
  'mwm-rules': SQUARE,
  'mwm-rewards': SQUARE,
  'mwm-builddays': SQUARE,
  'mwm-guidelines': SQUARE,
  'mwm-stamp': SQUARE,
  'mwm-buddy': SQUARE,
  'mwm-drop': { ...SQUARE, weeks: [0, 1, 2, 3, 4] },
  'mwm-drop-locked': { ...SQUARE, weeks: [0, 1, 2, 3, 4] },
}
const WIDTHS = [768, 1440, 2160]
const PHONE_WIDTH = 430

const args = process.argv.slice(2)
const baseAt = args.indexOf('--base')
const base = baseAt === -1 ? 'http://localhost:3000' : args[baseAt + 1]
const only = args.filter((a, i) => !a.startsWith('--') && args[i - 1] !== '--base')
const names = only.length ? only : Object.keys(SCENES)

const CHROME = chromePath()
const out = new URL('../public/img/scenes/', import.meta.url)
await mkdir(out, { recursive: true })

const browser = await chromium.launch({ executablePath: CHROME, args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
/** The hero's keep-out rects as the homepage publishes them at this viewport (dev: window.__heroKeepOut). */
async function heroKeepOut(vw, vh) {
  const page = await browser.newPage({ viewport: { width: vw, height: vh } })
  await page.goto(`${base}/`, { waitUntil: 'networkidle' })
  await page.evaluate(() => document.fonts.ready)
  await page.waitForFunction(() => (window.__heroKeepOut?.rects.length ?? 0) > 0, null, { timeout: 30000 })
  await page.waitForTimeout(800)
  const rects = await page.evaluate(() => window.__heroKeepOut.rects)
  await page.close()
  return rects.map(r => [r.x0, r.x1, r.y0, r.y1].map(v => v.toFixed(4)).join(',')).join(';')
}

/** Read the same measured blocks as MwmHero; the lab applies these before framing. */
async function mwmKeepOut(vw, vh) {
  const page = await browser.newPage({ viewport: { width: vw, height: vh } })
  await page.goto(`${base}/makewithmakey`, { waitUntil: 'networkidle' })
  await page.evaluate(() => document.fonts.ready)
  const rects = await page.evaluate(() => {
    const field = document.querySelector('.mwm-playfield')
    const stage = field.querySelector('.mwm-hero-scene').getBoundingClientRect()
    return [...field.querySelectorAll('[data-mwm-keep-out]')].map(el => el.getBoundingClientRect())
      .filter(r => r.left < stage.right && r.right > stage.left && r.top < stage.bottom && r.bottom > stage.top)
      .map(r => [(r.left - stage.left) / stage.width, (r.right - stage.left) / stage.width,
        (r.top - stage.top) / stage.height, (r.bottom - stage.top) / stage.height].join(',')).join(';')
  })
  await page.close()
  return rects
}

for (const name of names) {
  const scene = SCENES[name]
  if (!scene) throw new Error(`unknown scene ${name}`)
  for (const w of WIDTHS) {
    const phone = w === 768
    const vw = phone ? PHONE_WIDTH : w
    const vh = Math.round(vw / (phone ? scene.phone : scene.desktop))
    const focus = phone ? scene.phoneFocus : scene.focus
    // The hero's robots keep out of the words: read the live homepage's
    // keep-out rects at this screen size and hand them to the lab.
    const keepout = name === 'hero' && !phone ? await heroKeepOut(vw, vh) : ''
    const mwm = name === 'mwm-hero' && !phone ? await mwmKeepOut(vw, vh) : ''
    for (const week of scene.weeks ?? [undefined]) {
      const outputName = week === undefined || week === 1 ? name : `${name}-w${week}`
      // The phone poster is laid out at a phone's width and rendered sharp at 768.
      const page = await browser.newPage({ viewport: { width: vw, height: vh }, deviceScaleFactor: phone ? w / vw : 1 })
      await page.goto(`${base}/lab/${name}?poster=1${focus ? `&focus=${encodeURIComponent(focus)}` : ''}${keepout ? `&keepout=${encodeURIComponent(keepout)}` : ''}${mwm ? `&mwmKeepout=${encodeURIComponent(mwm)}` : ''}${week === undefined ? '' : `&week=${week}`}`, { waitUntil: 'networkidle' })
      await page.waitForFunction(() => window.__posterReady === true, null, { timeout: 60000 })
      const png = await page.screenshot({ omitBackground: true })
      await page.close()
      const img = sharp(png).resize({ width: w })
      await img.clone().avif({ quality: 55 }).toFile(fileURLToPath(new URL(`${outputName}-${w}.avif`, out)))
      await img.clone().webp({ quality: 80 }).toFile(fileURLToPath(new URL(`${outputName}-${w}.webp`, out)))
      console.log(`${outputName}-${w} (${vw}x${vh})`)
    }
  }
}
await browser.close()
