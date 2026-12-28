// Does an 8-bit layout of /makewithmakey say everything? Needs the dev server.
//   node scripts/check-mwm-8bit.mjs <look> [--open=4] [--base=http://127.0.0.1:3017]
// --open=4 rehearses the page with weeks 0 to 4 open, under made-up names.
// Checks, at 1440 and 390 px: every string and link of px/content.ts is in the page as text; the five weeks, with the open
// ones linked and nothing said about sealed ones; the shared anchors; one h1, headings in order; no sideways scroll from
// 320 to 1920; every control at least 24 px (44 for .px-btn); no text under 13 px; no page errors. Exits 1 on a failure.
import { chromium } from 'playwright-core'
import { mwmFeed } from './mwm-feed.mjs'
import { chromePath } from './chrome-path.mjs'

const [look, ...rest] = process.argv.slice(2), base = rest.find(a => a.startsWith('--base='))?.slice(7) || 'http://127.0.0.1:3017'
if (!look) { console.error('usage: node scripts/check-mwm-8bit.mjs <look>'); process.exit(2) }
const { briefs, serve } = await mwmFeed(rest.find(a => a.startsWith('--open='))?.slice(7)), bad = []
const browser = await chromium.launch({ executablePath: chromePath() })
await Promise.all([[1440, 900], [390, 844]].map(async ([w, h]) => {
  const page = await browser.newPage({ viewport: { width: w, height: h }, isMobile: w < 700, hasTouch: w < 700 })
  page.on('pageerror', e => bad.push(`${w}: page error: ${e.message}`))
  page.on('console', m => /Hydration/.test(m.text()) && bad.push(`${w}: ${m.text().slice(0, 200)}`))
  await serve(page)
  await page.goto(`${base}/makewithmakey?look=${look}&intro=0`, { waitUntil: 'load' })
  await page.waitForFunction(() => window.__content, null, { timeout: 20000 }); await page.waitForTimeout(1200)
  const found = await page.evaluate(({ briefs }) => {
    const bad = [], root = document.querySelector('.px8'), norm = s => s.replace(/[\u00a0\s]+/g, ' ').replace(/\u2011/g, '-').trim().toLowerCase()
    const copy = root.cloneNode(true); copy.querySelectorAll('.px-intro,script,style').forEach(e => e.remove())
    const text = norm(copy.textContent).replace(/ /g, ''), names = norm([...copy.querySelectorAll('[aria-label],[alt]')].map(e => (e.getAttribute('aria-label') || '') + ' ' + (e.getAttribute('alt') || '')).join(' ')).replace(/ /g, '')
    const hrefs = new Set([...copy.querySelectorAll('a[href]')].map(a => a.getAttribute('href')))
    const SKIP = new Set(['id', 'art']), walk = (v, key, at) => {
      if (Array.isArray(v)) return v.forEach((x, i) => walk(x, key, `${at}[${i}]`))
      if (v && typeof v === 'object') return Object.entries(v).forEach(([k, x]) => walk(x, k, `${at}.${k}`))
      if (typeof v !== 'string' || !v || SKIP.has(key)) return
      if (!at.includes('.repo.') && /^(\/|#|https?:|mailto:)/.test(v) && !v.includes(' ')) { if (!hrefs.has(v)) bad.push(`missing link ${v} (${at})`); return }
      for (const m of v.matchAll(/\]\(([^)]+)\)/g)) if (!hrefs.has(m[1])) bad.push(`missing link ${m[1]} (${at})`)
      const plain = norm(v.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/\*/g, '')).replace(/ /g, '')
      if (!text.includes(plain) && !names.includes(plain)) bad.push(`missing words "${v}" (${at})`)
    }
    walk(window.__content, '', 'content')
    for (const b of briefs) {
      if (!text.includes('week' + b.id)) bad.push(`week ${b.id} is not named "Week ${b.id}"`)
      if (!b.dropsAt) { if (hrefs.has('/makewithmakey/challenges/' + b.id)) bad.push(`sealed week ${b.id} is linked`); continue }
      if (!text.includes(norm(b.label).replace(/ /g, ''))) bad.push(`open week ${b.id} "${b.label}" is not shown`)
      if (!hrefs.has('/makewithmakey/challenges/' + b.id)) bad.push(`open week ${b.id} is not linked`)
      const sum = norm(b.summary.split('. ').at(-1)).replace(/ /g, ''); if (!text.includes(sum)) bad.push(`open week ${b.id}'s one-line brief is not shown`)
    }
    if (document.querySelector('.walk.flat')) bad.push('the walk fell back to its plain column: something does not fit its board')
    for (const h of document.querySelectorAll('#challenges h3, [data-stop=challenges] h3')) for (const t of [h, ...h.querySelectorAll('*')].flatMap(e => [...e.childNodes]).filter(n => n.nodeType === 3)) for (const m of t.data.matchAll(/\S+/g)) {
      const r = document.createRange(); r.setStart(t, m.index); r.setEnd(t, m.index + m[0].length)
      if (m[0] !== 'Communications' && new Set([...r.getClientRects()].filter(c => c.width).map(c => Math.round(c.top))).size > 1) bad.push(`"${m[0]}" is split over two lines`)
    }
    for (const h of document.querySelectorAll('#challenges h3, [data-stop=challenges] h3')) if (h.offsetWidth && h.scrollWidth > h.clientWidth + 1) bad.push(`"${h.textContent.trim()}" is wider than its box`)
    if (briefs.some(b => !b.dropsAt) && !text.includes('toberevealed')) bad.push('nothing says what is "to be revealed"')
    for (const id of ['hero', 'rewards', 'challenges', 'how', 'where', 'passport', 'faire', 'faq']) if (!document.getElementById(id)) bad.push('no anchor #' + id)
    const hs = [...root.querySelectorAll('h1,h2,h3,h4')].map(x => +x.tagName[1]); if (hs.filter(x => x === 1).length !== 1) bad.push('not exactly one h1')
    hs.forEach((x, i) => i && x > hs[i - 1] + 1 && bad.push(`heading jumps from h${hs[i - 1]} to h${x}`))
    const inline = e => e.matches('p a,li a,small a')
    for (const e of root.querySelectorAll('a,button,summary,[role=button]')) { const r = e.getBoundingClientRect(); if (!r.width || inline(e) || e.closest('.px-sr') || getComputedStyle(e).visibility === 'hidden') continue; const min = e.classList.contains('px-btn') ? 43 : 23; if (r.height < min || r.width < 23) bad.push(`small control ${Math.round(r.width)}×${Math.round(r.height)}: "${e.textContent.trim().slice(0, 30)}"`) }
    const it = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); const small = new Set(); while (it.nextNode()) { const p = it.currentNode.parentElement; if (it.currentNode.textContent.trim() && p.getClientRects().length && !p.closest('.px-sr,.px-intro') && parseFloat(getComputedStyle(p).fontSize) < 13) small.add(it.currentNode.textContent.trim().slice(0, 30)) }
    small.forEach(t => bad.push(`text under 13 px: "${t}"`))
    return bad
  }, { briefs })
  bad.push(...found.map(f => `${w}: ${f}`))
  if (w === 1440) for (const v of [320, 390, 768, 1024, 1440, 1920]) { await page.setViewportSize({ width: v, height: v < 700 ? 700 : 900 }); await page.waitForTimeout(200); const o = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth); if (o > 0) bad.push(`${v} px wide: scrolls sideways by ${o}px`) }
}))
await browser.close()
console.log(bad.length ? `${look}: ${bad.length} problems\n` + bad.join('\n') : `${look}: says everything, no problems`)
process.exit(bad.length ? 1 : 0)
