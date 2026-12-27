// Pictures of the 8-bit landing for review, with the live site's challenge weeks, or with --open=4 a
// rehearsal in which weeks 0 to 4 are out, under made-up names.   node scripts/shot-mwm.mjs <look> <out folder> [--at=0,1,2 (screens)] [--size=1440x900|390x844] [--intro=0.5,3.4] [--open=4] [--base=http://127.0.0.1:3017]
import fs from 'node:fs'
import path from 'node:path'
import { chromium } from 'playwright-core'
import { chromePath } from './chrome-path.mjs'
import { mwmFeed } from './mwm-feed.mjs'

const [look, out, ...rest] = process.argv.slice(2), opt = Object.fromEntries(rest.map(a => a.replace(/^--/, '').split('=')))
if (!look || !out) { console.error('usage: node scripts/shot-mwm.mjs <look> <out folder> [--at=] [--ids=] [--size=] [--intro=] [--base=]'); process.exit(2) }
const base = opt.base || 'http://127.0.0.1:3017', [w, h] = (opt.size || '1440x900').split('x').map(Number)
fs.mkdirSync(out, { recursive: true })
const { serve } = await mwmFeed(opt.open)
const browser = await chromium.launch({ executablePath: chromePath() })
const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: Number(opt.dpr || 1), hasTouch: w < 700, isMobile: w < 700, reducedMotion: 'reduced' in opt ? 'reduce' : 'no-preference' })
const errors = []
page.on('pageerror', e => errors.push(e.message)); page.on('console', m => ['error', 'warning'].includes(m.type()) && !/Failed to load|preload/.test(m.text()) && errors.push(m.text().slice(0, 300)))
await serve(page)
await page.addInitScript(() => addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = 'nuxt-devtools-frame,#nuxt-devtools-container{display:none!important}'; document.head.append(s) }))
const made = [], shot = async (n) => { const f = path.join(out, `${look}-${w}-${n}.png`); await page.screenshot({ path: f }); made.push(f) }
if (opt.intro) for (const t of opt.intro.split(',')) { await page.goto(`${base}/makewithmakey?look=${look}&intro=1&at=${t}`, { waitUntil: 'load' }); await page.waitForSelector('.px-intro.is-on', { timeout: 15000 }); await page.waitForTimeout(150); await shot('intro-' + t) }
else {
  await page.goto(`${base}/makewithmakey?look=${look}&intro=0`, { waitUntil: 'load' }); await page.waitForTimeout(1500)
  if (opt.ids) for (const id of opt.ids.split(',')) { await page.evaluate(i => document.getElementById(i)?.scrollIntoView(), id); await page.waitForTimeout(900); await shot(id) }
  else for (const s of (opt.at || '0').split(',')) { await page.evaluate(y => scrollTo(0, y), Number(s) * h); await page.waitForTimeout(700); await shot('at' + s) }
}
const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
await browser.close()
console.log(made.join('\n')); if (wide > 0) console.log(`OVERFLOWS sideways by ${wide}px`); if (errors.length) console.log('ERRORS\n' + [...new Set(errors)].join('\n'))
