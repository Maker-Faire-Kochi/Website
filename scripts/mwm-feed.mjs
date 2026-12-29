// The public challenge feed for the review scripts: the live site's, or with `open` a rehearsal in which weeks 0 to
// `open` are out. A week the live site still keeps sealed gets a made-up name and the date of the last opened week:
// its real name and date are secret, and so is a guess at them.
import fs from 'node:fs'
const CACHE = 'artifacts/challenges.json'

export async function mwmFeed(open) {
  fs.mkdirSync('artifacts', { recursive: true })
  try {
    const r = await fetch('https://makerfaire.in/api/mwm/challenges', { signal: AbortSignal.timeout(10000) })
    if (!r.ok) throw new Error(String(r.status))
    fs.writeFileSync(CACHE, await r.text())
  } catch (e) { if (!fs.existsSync(CACHE)) throw e; console.warn('live feed not reached, using the last copy') }
  const briefs = JSON.parse(fs.readFileSync(CACHE, 'utf8'))
  if (open === undefined) return { briefs, serve: page => page.route('**/api/mwm/challenges', r => r.fulfill({ json: briefs })) }
  const day = briefs.findLast(b => b.dropsAt).dropsAt
  const list = briefs.map(b => b.dropsAt || b.id > Number(open) ? b : {
    id: b.id, label: `Communications rehearsal ${b.id}`, short: `Rehearsal ${b.id}`, dropsAt: day,
    summary: 'This is not a real brief. Build a rehearsal text of about the usual length, so that the card, its button and its date are measured with real room to fill.', mustHave: [], stretch: [], startingPoints: '', whyHere: '',
  })
  return { briefs: list, serve: async (page) => {
    await page.route('**/api/mwm/challenges', r => r.fulfill({ json: list }))
    await page.route('**/api/mwm/sprint?**', async (r) => {
      const s = await (await r.fetch()).json()
      s.weeks = s.weeks.map(w => { const b = list[w.id]; return w.opens || !b.dropsAt ? w : { id: w.id, title: b.label, short: b.short, opens: b.dropsAt, build: null } })
      await r.fulfill({ json: s })
    })
  } }
}
