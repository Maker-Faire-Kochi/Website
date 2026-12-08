// Every Make with Makey scene poster is sharp and not oversized, at every screen size.
//
//   npm run dev (or a production server), then: node scripts/check-mwm-posters.mjs [http://localhost:3000]
//
// For each scene slot on the landing and the register page it reads the poster file the browser
// actually chose (img.currentSrc) and checks it against the slot's rendered size times the device
// pixel ratio:
//   - sharp: the file is at least as wide as the slot's device pixels, or is the largest file (2160).
//     Where a slot's phone media query matches, it must get the art-directed 768 file instead, on
//     purpose: it is the hero's LCP image on a slow connection.
//   - not oversized (default font size only): no smaller poster (768 / 1440) would have covered the slot.
// Reduced motion keeps every poster on screen (no 3D), so the check never waits on WebGL.
import { chromium } from 'playwright-core'
import { chromePath } from './chrome-path.mjs'

const base = process.argv[2] || 'http://localhost:3000'
// The scenes each page must show (signed out): a page that renders none of them fails instead of passing empty.
const PAGES = {
  '/makewithmakey': ['mwm-hero', 'mwm-timeline', 'mwm-stamp', 'mwm-buddy', 'mwm-builddays'],
  '/makewithmakey/register': ['mwm-buddy'],
}
// [width, height, device pixel ratio, browser default font size]; the last rows are a raised text setting.
const SIZES = [[320, 640, 2], [390, 844, 3], [430, 932, 3], [768, 1024, 2], [1024, 768, 1], [1024, 768, 2], [1180, 820, 1.5], [1280, 800, 2], [1440, 900, 2], [1920, 1080, 1], [2560, 1440, 1], [3840, 2160, 1],
  [1440, 900, 2, 24], [1650, 1000, 1, 24], [1728, 1117, 2, 24], [1920, 1080, 1, 24]]
const WIDTHS = [768, 1440, 2160]

const browser = await chromium.launch({ executablePath: chromePath() })
const failures = []
let checked = 0
for (const [w, h, dpr, font = 16] of SIZES) {
  for (const [path, expected] of Object.entries(PAGES)) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, reducedMotion: 'reduce' })
    const page = await ctx.newPage()
    if (font !== 16) await (await ctx.newCDPSession(page)).send('Page.setFontSizes', { fontSizes: { standard: font } })
    await page.goto(base + path, { waitUntil: 'load' })
    const slots = await page.evaluate(async () => {
      const out = []
      for (const slot of document.querySelectorAll('.scene-slot')) {
        slot.scrollIntoView({ block: 'center' })
        const img = slot.querySelector('img')
        if (!img) { out.push({ scene: slot.dataset.scene, error: 'no poster <img>' }); continue }
        // Lazy posters pick their source once they near the viewport; decode() proves the file arrived.
        for (let i = 0; i < 200 && !(img.complete && img.currentSrc); i++) await new Promise(r => setTimeout(r, 50))
        const decoded = await Promise.race([img.decode().then(() => img.naturalWidth > 0, () => false), new Promise(r => setTimeout(() => r(false), 5000))])
        const phoneMedia = slot.querySelector('source[media]')?.media
        out.push({ scene: slot.dataset.scene, width: slot.getBoundingClientRect().width, src: img.currentSrc, decoded, phone: !!phoneMedia && matchMedia(phoneMedia).matches })
      }
      return out
    })
    for (const scene of expected) {
      if (!slots.some(s => s.scene === scene)) failures.push(`${w}x${h}@${dpr} ${path}: no ${scene} slot`)
    }
    for (const s of slots) {
      checked++
      if (s.error) { failures.push(`${w}x${h}@${dpr} ${path} ${s.scene}: ${s.error}`); continue }
      if (!s.decoded) { failures.push(`${w}x${h}@${dpr} ${path} ${s.scene}: ${s.src || 'poster'} did not load`); continue }
      const file = Number(/-(\d+)\.(?:avif|webp)/.exec(s.src)?.[1])
      const need = s.width * dpr
      const where = `${w}x${h}@${dpr}${font !== 16 ? ` font ${font}px` : ''} ${path} ${s.scene} (${Math.round(s.width)}px)`
      if (!file) { failures.push(`${where}: no poster chosen`); continue }
      // Where the phone layout applies, the light 768 file is the policy, whatever the DPR. The breakpoints
      // are the fixture's own (MwmHero 46rem, SceneSlot's default 767px), not read back from the markup,
      // so a broken media attribute fails here; rem breakpoints move with the default font size.
      const phone = w <= (s.scene === 'mwm-hero' ? 46 * font : 767)
      if (phone !== s.phone) failures.push(`${where}: phone poster source ${s.phone ? 'matched' : 'did not match'} at ${w}px`)
      if (phone) {
        if (file !== 768) failures.push(`${where}: phone layout fetched ${file}w, expected the 768 poster`)
        continue
      }
      const sharp = file >= need || file === 2160
      const smaller = WIDTHS.filter(x => x < file)
      const oversized = smaller.some(x => x >= need)
      if (!sharp) failures.push(`${where}: ${file}w is soft for ${Math.round(need)} device px`)
      // One shared hint (22rem) covers every Makey slot, so a raised text setting may fetch a tier up;
      // it must still be sharp, but only the default font size is held to "not oversized".
      if (oversized && font === 16) failures.push(`${where}: ${file}w is oversized for ${Math.round(need)} device px`)
    }
    await ctx.close()
  }
}
await browser.close()

if (failures.length) {
  console.error(failures.map(f => `FAIL ${f}`).join('\n'))
  process.exit(1)
}
console.log(`PASS ${checked} scene posters across ${SIZES.length} screen sizes: sharp and not oversized`)
