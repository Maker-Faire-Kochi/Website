/**
 * Paints the landing's 3D passport pages once, into app/assets/img/mwm/booklet: drawing them on every visit
 * was most of what the booklet cost a visitor's processor and battery.
 *
 *   npm run bake:mwm-booklet              repaint (needs Chrome and network, for the web fonts)
 *   npm run bake:mwm-booklet -- --check   fail if the pictures are older than the art or the schedule
 */
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { basename, join, resolve } from 'node:path'
import { build } from 'esbuild'
import { chromium } from 'playwright-core'
import sharp from 'sharp'
import { chromePath } from './chrome-path.mjs'

const ROOT = resolve(import.meta.dirname, '..')
const ART = join(ROOT, 'scripts/mwm-booklet')
const OUT = join(ROOT, 'app/assets/img/mwm/booklet')
const SOURCES = ['scripts/mwm-booklet/paint.ts', 'shared/mwm/schedule.ts', 'shared/mwm/stampDate.ts', 'app/modules/mwm/components/passport/mrz.ts']

const hash = createHash('sha1')
for (const file of SOURCES) hash.update(readFileSync(join(ROOT, file)))
const made = hash.digest('hex')

if (process.argv.includes('--check')) {
  if (JSON.parse(readFileSync(join(OUT, 'art.json'), 'utf8')).made !== made) {
    console.error('The booklet pictures are out of date: run  npm run bake:mwm-booklet')
    process.exit(1)
  }
  console.log('PASS booklet pictures match their sources')
  process.exit(0)
}

const bundle = await build({
  bundle: true, format: 'iife', globalName: 'art', write: false, target: 'es2022', absWorkingDir: ROOT,
  alias: { '~~': ROOT, '~': join(ROOT, 'app') },
  define: { 'import.meta.dev': 'false', 'import.meta.client': 'true', 'import.meta.server': 'false' },
  entryPoints: [join(ART, 'paint.ts')],
})
const page = `<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Dela+Gothic+One&family=Inter:wght@400..900&family=Noto+Sans+Malayalam:wght@400..800&display=block"><script src="/art.js"></script>`
const server = createServer((req, res) => {
  const path = new URL(req.url, 'http://x').pathname
  if (path === '/') return res.setHeader('content-type', 'text/html').end(page)
  if (path === '/art.js') return res.setHeader('content-type', 'text/javascript').end(bundle.outputFiles[0].text)
  const file = join(ART, basename(path))
  if (existsSync(file)) return res.end(readFileSync(file))
  res.statusCode = 404
  res.end()
})
await new Promise(done => server.listen(0, '127.0.0.1', done))
const browser = await chromium.launch({ executablePath: chromePath() })
const tab = await browser.newPage()
await tab.goto(`http://127.0.0.1:${server.address().port}/`)
const { pics, stamps } = await tab.evaluate(async () => {
  const a = await window.art.paint(), pics = {}, stamps = [], url = c => c.toDataURL('image/png')
  if (![...document.fonts].some(f => /Dela/.test(f.family) && f.status === 'loaded')) throw Error('the web fonts did not load')
  for (const n of ['cover', 'endpaper', 'blank']) pics[n] = url(a[n].map.image)
  pics['cover-normal'] = url(a.cover.normalMap.image)
  pics['cover-rough'] = url(a.cover.roughnessMap.image)
  pics.data = url(a.data.material.map.image)
  a.plates.forEach((m, i) => { pics['plate' + i] = url(m.map.image) })
  a.weeks.forEach((w, i) => {
    pics['week' + i] = url(w.material.map.image)
    // The settled stamp: which picture is drawn (600 px square), and where.
    const g = w.material.map.image.getContext('2d'), draw = g.drawImage
    g.drawImage = function (c, ...at) {
      if (c.width === 600) {
        const m = this.getTransform()
        pics['stamp' + i] = url(c)
        stamps[i] = [m.e, m.f, Math.atan2(m.b, m.a)]
      }
      return draw.call(this, c, ...at)
    }
    w.stamp.done = true
    w.redraw(1)
    if (!stamps[i]) throw Error('no stamp for week ' + i)
  })
  return { pics, stamps }
})
await browser.close()
server.close()

for (const file of readdirSync(OUT)) if (file !== 'still.webp') rmSync(join(OUT, file))
await Promise.all(Object.entries(pics).map(([name, url]) => sharp(Buffer.from(url.split(',')[1], 'base64'))
  .webp({ quality: /normal|rough/.test(name) ? 88 : 82, alphaQuality: 100, smartSubsample: true })
  .toFile(join(OUT, name + '.webp'))))
writeFileSync(join(OUT, 'art.json'), JSON.stringify({ made, stamps }) + '\n')
console.log(readdirSync(OUT).map(f => `${f} ${Math.round(statSync(join(OUT, f)).size / 1024)}K`).join('  '))
