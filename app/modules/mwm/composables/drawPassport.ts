/**
 * The downloadable maker passport: the open book drawn straight onto a canvas, so the preview IS the
 * PNG (like `PassportShareCard.vue` and the media pack). Self-contained on purpose: it matches the look
 * of `MakerPassportBook.vue` / `passport-stamp.css` (blue board, guilloché paper, MRZ, rubber-stamp ink)
 * without depending on them. Client-only: call after mount, once `loadPassportFonts()` has resolved.
 */
import { REWARDS, TOP_PRIZE, WEEK_IDS, type Week, type WeekId } from '~~/shared/mwm/schedule'
import { stampDate } from '~~/shared/mwm/stampDate'

export type PassportFormat = 'landscape' | 'story'
export const PASSPORT_FORMATS = {
  landscape: { width: 2000, height: 1300, label: 'Passport', detail: 'landscape, 2000x1300' },
  story: { width: 1080, height: 1920, label: 'Story', detail: '1080x1920, pages stacked' },
} as const satisfies Record<PassportFormat, { width: number, height: number, label: string, detail: string }>

export interface PassportArt {
  name: string
  handle: string
  passportNumber: string
  /** ISO date the passport was issued (registration). */
  issued: string | null
  designation: string | null
  district: string | null
  stamps: { week: WeekId, stamped_at: string | null }[]
  weeks: readonly Pick<Week, 'id' | 'short'>[]
  milestone: number
  finisher: boolean
  /** The owner's photo, already decoded from the same-origin route (never a cross-origin image). */
  photo: ImageBitmap | null
  /** The Faire's year, for the branding line. */
  year: string
}

const C = {
  blue: '#2B19D9', yellow: '#FFE86C', red: '#C4121A', ink: '#222222', label: '#555555',
  paper: '#FFFFFF', enamel: '#F6F6F3', leaf: '#ECECE6',
}
const DISPLAY = "'Dela Gothic One', 'Arial Black', sans-serif"
const TEXT = "Inter, system-ui, sans-serif"
const MONO = "'OCR B', Menlo, Consolas, 'Courier New', monospace"
// Each week's stamp has its own shape and ink, as in the book (STAMP_LOOK there).
const LOOK = [
  { shape: 'rect', ink: C.blue }, { shape: 'circle', ink: C.red }, { shape: 'oval', ink: C.red },
  { shape: 'rect', ink: C.blue }, { shape: 'circle', ink: C.blue },
] as const
type Shape = (typeof LOOK)[number]['shape']

type Ctx = CanvasRenderingContext2D
interface Rect { x: number, y: number, w: number, h: number }
interface Page extends Rect { spine: 'left' | 'right' | 'top' | 'bottom' }
/** A page in its own coordinates; u scales type and spacing to the page. */
interface Sheet { w: number, h: number, u: number }

// ── Fonts ──────────────────────────────────────────────────────────────────

/**
 * The Google Fonts sheet arrives non-blocking (`media="print"`, swapped on load: server/plugins/fonts.ts),
 * and until it has, `document.fonts.load()` finds no Dela face and resolves at once with nothing.
 * So wait for the sheet first (at most 5 s), then load both faces.
 */
async function fontSheet() {
  const link = document.querySelector<HTMLLinkElement>('link[rel="stylesheet"][href*="fonts.googleapis.com"]')
  if (!link || (link.sheet && link.media !== 'print')) return
  await new Promise<void>((resolve) => {
    const done = () => window.setTimeout(resolve, 0)
    link.addEventListener('load', done, { once: true })
    link.addEventListener('error', done, { once: true })
    window.setTimeout(resolve, 5000)
  })
}

/** Both faces must be loaded before drawing, or the canvas silently falls back to Arial Black. */
export async function loadPassportFonts() {
  await fontSheet()
  await Promise.all([
    `400 40px ${DISPLAY}`, `400 40px ${TEXT}`, `500 40px ${TEXT}`, `600 40px ${TEXT}`, `700 40px ${TEXT}`,
  ].map(font => document.fonts.load(font, 'MAKEY passport 0123').catch(() => [])))
  await document.fonts.ready
}

// ── Small helpers ──────────────────────────────────────────────────────────

/** A small stable hash in [0, 1), so a week's stamp always lands the same way. */
function seed(text: string): number {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619)
  return (h >>> 0) / 4294967296
}
function random(key: string) {
  let a = Math.floor(seed(key) * 4294967296)
  return () => {
    a = (a + 0x6D2B79F5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function font(ctx: Ctx, size: number, family = TEXT, weight = 400) {
  ctx.font = `${weight} ${Math.max(1, size).toFixed(1)}px ${family}`
}
function track(ctx: Ctx, em: number, size: number) {
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${(em * size).toFixed(1)}px`
}
/** Set the font at `size`, shrunk (to `min` of it at most) so `text` fits `max`; ellipsis past that. */
function fit(ctx: Ctx, text: string, max: number, size: number, family = TEXT, weight = 400, min = 0.6) {
  font(ctx, size, family, weight)
  const w = ctx.measureText(text).width
  if (w <= max) return text
  // Round DOWN: font() keeps one decimal, and rounding up would overflow by a hair and add an ellipsis.
  const scaled = Math.floor(Math.max(size * min, (size * max) / w) * 10) / 10
  font(ctx, scaled, family, weight)
  if (ctx.measureText(text).width <= max + 0.5) return text
  let cut = text
  while (cut.length > 1 && ctx.measureText(`${cut}…`).width > max) cut = cut.slice(0, -1)
  return `${cut.trimEnd()}…`
}
function label(ctx: Ctx, text: string, x: number, y: number, size: number, max: number, color = C.label, align: CanvasTextAlign = 'left') {
  ctx.save()
  ctx.textAlign = align
  ctx.fillStyle = color
  track(ctx, 0.12, size)
  ctx.fillText(fit(ctx, text.toUpperCase(), max, size, TEXT, 700), x, y)
  ctx.restore()
}
function roundRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}
function scratch(w: number, h: number) {
  const canvas = document.createElement('canvas')
  canvas.width = Math.ceil(w)
  canvas.height = Math.ceil(h)
  return canvas
}
const issueFormat = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric' })
function issueDate(iso: string | null, part: 'label' | 'mrz') {
  const date = iso ? new Date(iso) : null
  if (!date || Number.isNaN(date.getTime())) return ''
  const get = (type: string) => issueFormat.formatToParts(date).find(p => p.type === type)?.value ?? ''
  if (part === 'label') return `${get('day')} ${get('month').slice(0, 3).toUpperCase()} ${get('year')}`
  const month = String(new Date(date.getTime() + 5.5 * 3600_000).getUTCMonth() + 1).padStart(2, '0')
  return `${get('year').slice(-2)}${month}${get('day')}`
}

// ── Layout ─────────────────────────────────────────────────────────────────

function layout(format: PassportFormat) {
  if (format === 'landscape') {
    const board = { x: 60, y: 44, w: 1880, h: 1150 }
    const w = (board.w - 52) / 2
    const page = { y: board.y + 22, w, h: board.h - 44 }
    return {
      board, shadow: 18,
      identity: { ...page, x: board.x + 26, spine: 'right' } as Page,
      stamps: { ...page, x: board.x + 26 + w, spine: 'left' } as Page,
    }
  }
  const board = { x: 44, y: 200, w: 992, h: 1600 }
  const h = (board.h - 44) / 2
  const page = { x: board.x + 22, w: board.w - 44, h }
  return {
    board, shadow: 14,
    identity: { ...page, y: board.y + 22, spine: 'bottom' } as Page,
    stamps: { ...page, y: board.y + 22 + h, spine: 'top' } as Page,
  }
}

/** Run `draw` in the page's own coordinates, clipped to it. */
function onPage(ctx: Ctx, page: Page, draw: (sheet: Sheet) => void) {
  ctx.save()
  ctx.beginPath()
  ctx.rect(page.x, page.y, page.w, page.h)
  ctx.clip()
  ctx.translate(page.x, page.y)
  draw({ w: page.w, h: page.h, u: Math.min(page.w / 900, page.h / 1000) })
  ctx.restore()
}

// ── Ground, board, paper ───────────────────────────────────────────────────

function drawGround(ctx: Ctx, format: PassportFormat, year: string) {
  const { width, height } = PASSPORT_FORMATS[format]
  ctx.fillStyle = C.yellow
  ctx.fillRect(0, 0, width, height)
  ctx.fillStyle = C.blue
  ctx.textBaseline = 'alphabetic'
  const brand = `MAKE WITH MAKEY · MAKER FAIRE KOCHI ${year}`
  if (format === 'landscape') {
    label(ctx, brand, 60, 1268, 28, 1100, C.blue)
    ctx.textAlign = 'right'
    font(ctx, 28, TEXT, 600)
    ctx.fillText('makerfaire.in/makewithmakey', 1940, 1268)
    ctx.textAlign = 'left'
    return
  }
  label(ctx, brand, 44, 78, 26, 992, C.blue)
  ctx.fillText(fit(ctx, 'MY MAKER PASSPORT', 992, 76, DISPLAY), 44, 160)
  ctx.textAlign = 'center'
  font(ctx, 32, TEXT, 600)
  ctx.fillText('makerfaire.in/makewithmakey', 540, 1880)
  ctx.textAlign = 'left'
}

/** The inside of the cover: a blue board with a fine woven texture and a hard ink shadow. */
function drawBoard(ctx: Ctx, board: Rect, shadow: number) {
  ctx.fillStyle = C.ink
  roundRect(ctx, board.x + shadow, board.y + shadow, board.w, board.h, 28)
  ctx.fill()
  ctx.fillStyle = C.blue
  roundRect(ctx, board.x, board.y, board.w, board.h, 28)
  ctx.fill()
  ctx.save()
  ctx.clip()
  ctx.strokeStyle = 'rgb(255 255 255 / 0.05)'
  ctx.lineWidth = 1.5
  for (let y = board.y; y < board.y + board.h; y += 6) {
    ctx.beginPath()
    ctx.moveTo(board.x, y)
    ctx.lineTo(board.x + board.w, y)
    ctx.stroke()
  }
  ctx.restore()
  ctx.strokeStyle = C.ink
  ctx.lineWidth = 4
  roundRect(ctx, board.x, board.y, board.w, board.h, 28)
  ctx.stroke()
}

/** The leaves under a page, peeking out at its fore-edge, so the book has some thickness. */
function drawLeaves(ctx: Ctx, page: Page) {
  const out: Record<Page['spine'], [number, number]> = { left: [-1, 0], right: [1, 0], top: [0, -1], bottom: [0, 1] }
  const opposite = { left: 'right', right: 'left', top: 'bottom', bottom: 'top' } as const
  const [dx, dy] = out[opposite[page.spine]]
  for (let i = 3; i >= 1; i--) {
    ctx.fillStyle = C.leaf
    ctx.strokeStyle = '#C9C9C1'
    ctx.lineWidth = 1.5
    ctx.fillRect(page.x + dx * i * 4, page.y + dy * i * 4, page.w, page.h)
    ctx.strokeRect(page.x + dx * i * 4, page.y + dy * i * 4, page.w, page.h)
  }
}

/** Security paper: rings from opposite corners (a guilloché moiré) over a fine hatch, then the fold's shade. */
function drawPaper(ctx: Ctx, page: Page) {
  onPage(ctx, page, ({ w, h, u }) => {
    ctx.fillStyle = C.paper
    ctx.fillRect(0, 0, w, h)
    const step = 18 * u
    ctx.lineWidth = 1.6 * u
    ctx.strokeStyle = 'rgb(43 25 217 / 0.035)'
    for (let x = -h; x < w; x += 11 * u) {
      ctx.beginPath()
      ctx.moveTo(x, 0)
      ctx.lineTo(x + h, h)
      ctx.stroke()
    }
    rings(ctx, w, h * 1.15, Math.hypot(w, h) * 1.3, step, 'rgb(43 25 217 / 0.075)')
    rings(ctx, 0, -h * 0.15, Math.hypot(w, h) * 1.3, step, 'rgb(196 18 26 / 0.05)')
    rosette(ctx, w * 0.62, h * 0.46, Math.min(w, h) * 0.36, u)
    const fold = 70 * u
    const ends: Record<Page['spine'], [number, number, number, number]> = {
      left: [0, 0, fold, 0], right: [w, 0, w - fold, 0], top: [0, 0, 0, fold], bottom: [0, h, 0, h - fold],
    }
    const [x0, y0, x1, y1] = ends[page.spine]
    const shade = ctx.createLinearGradient(x0, y0, x1, y1)
    shade.addColorStop(0, 'rgb(20 14 80 / 0.16)')
    shade.addColorStop(1, 'rgb(20 14 80 / 0)')
    ctx.fillStyle = shade
    ctx.fillRect(0, 0, w, h)
  })
}
function rings(ctx: Ctx, cx: number, cy: number, max: number, step: number, color: string) {
  ctx.strokeStyle = color
  for (let r = step; r < max; r += step) {
    ctx.beginPath()
    ctx.arc(cx, cy, r, 0, Math.PI * 2)
    ctx.stroke()
  }
}
/** A banknote-style rosette: wavy rings, each phase-shifted from the last. */
function rosette(ctx: Ctx, cx: number, cy: number, radius: number, u: number) {
  ctx.strokeStyle = 'rgb(43 25 217 / 0.06)'
  ctx.lineWidth = 1.2 * u
  for (let ring = 0; ring < 9; ring++) {
    const r0 = radius * (0.45 + ring * 0.07)
    ctx.beginPath()
    for (let i = 0; i <= 720; i++) {
      const t = (i / 720) * Math.PI * 2
      const r = r0 * (1 + 0.08 * Math.sin(24 * t + ring * 0.7))
      const x = cx + r * Math.cos(t)
      const y = cy + r * Math.sin(t)
      if (i) ctx.lineTo(x, y)
      else ctx.moveTo(x, y)
    }
    ctx.stroke()
  }
}

// ── Identity page ──────────────────────────────────────────────────────────

const MAKEY = [
  'M30 6v7', 'M25 31.5h10', 'M26 37v5h8v-5', 'M8 72v-14c0-9 7-16 16-16h12c9 0 16 7 16 16v14',
]
/** No photo: Makey's silhouette, as the book draws it. */
function drawPlaceholder(ctx: Ctx, box: Rect) {
  ctx.fillStyle = '#E6E3FB'
  ctx.fillRect(box.x, box.y, box.w, box.h)
  const s = (box.w * 0.82) / 60
  ctx.save()
  ctx.translate(box.x + (box.w - 60 * s) / 2, box.y + box.h - 72 * s)
  ctx.scale(s, s)
  ctx.lineWidth = 2.6
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  ctx.strokeStyle = C.blue
  ctx.fillStyle = 'rgb(43 25 217 / 0.16)'
  const body = new Path2D(MAKEY[3])
  ctx.fill(body)
  ctx.stroke(body)
  const head = new Path2D()
  if (typeof head.roundRect === 'function') head.roundRect(15, 13, 30, 24, 6)
  else head.rect(15, 13, 30, 24)
  ctx.fill(head)
  ctx.stroke(head)
  for (const d of MAKEY.slice(0, 3)) ctx.stroke(new Path2D(d))
  ctx.beginPath()
  ctx.arc(30, 5, 2.6, 0, Math.PI * 2)
  ctx.stroke()
  ctx.fillStyle = C.blue
  for (const x of [24, 36]) {
    ctx.beginPath()
    ctx.arc(x, 25, 3.2, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()
}
/** Cover-fit the photo into the 35:45 box. */
function drawPhoto(ctx: Ctx, photo: ImageBitmap, box: Rect) {
  const scale = Math.max(box.w / photo.width, box.h / photo.height)
  const sw = box.w / scale, sh = box.h / scale
  ctx.drawImage(photo, (photo.width - sw) / 2, (photo.height - sh) / 2, sw, sh, box.x, box.y, box.w, box.h)
}
/** An issuing seal, inked half over the photo's corner like a real data page. */
function drawSeal(ctx: Ctx, x: number, y: number, r: number, year: string) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(-0.25)
  ctx.globalAlpha = 0.6
  ctx.strokeStyle = C.red
  ctx.fillStyle = C.red
  ctx.lineWidth = r * 0.06
  for (const k of [1, 0.8]) {
    ctx.beginPath()
    ctx.arc(0, 0, r * k, 0, Math.PI * 2)
    ctx.stroke()
  }
  ctx.textAlign = 'center'
  font(ctx, r * 0.42, DISPLAY)
  ctx.fillText('MWM', 0, r * 0.12)
  font(ctx, r * 0.2, TEXT, 700)
  ctx.fillText(year, 0, r * 0.45)
  ctx.restore()
}
/** The name in Dela Gothic, on as few lines as fit (up to three). */
function drawName(ctx: Ctx, name: string, x: number, y: number, max: number, u: number) {
  const words = name.toUpperCase().split(/\s+/).filter(Boolean)
  let size = 56 * u
  let lines: string[] = []
  for (; size >= 24 * u; size -= 2 * u) {
    font(ctx, size, DISPLAY)
    lines = []
    for (const word of words) {
      const last = lines.at(-1)
      if (last !== undefined && ctx.measureText(`${last} ${word}`).width <= max) lines[lines.length - 1] = `${last} ${word}`
      else lines.push(word)
    }
    if (lines.length <= (size > 40 * u ? 2 : 3) && lines.every(line => ctx.measureText(line).width <= max)) break
  }
  ctx.fillStyle = C.ink
  lines.slice(0, 3).forEach((line, i) => {
    ctx.fillText(fit(ctx, line, max, size, DISPLAY), x, y + size * (0.82 + i * 1.08))
  })
  return size * (0.3 + Math.min(lines.length, 3) * 1.08)
}
function mrzLines(art: PassportArt) {
  const clean = (text: string) => text.normalize('NFKD').toUpperCase().replace(/[^A-Z0-9]+/g, '<').replace(/^<|<$/g, '')
  return [
    `P<MWM<<${clean(art.name)}`.padEnd(44, '<').slice(0, 44),
    `${clean(art.passportNumber).replaceAll('<', '')}<${clean(art.handle)}<<${issueDate(art.issued, 'mrz')}`.padEnd(44, '<').slice(0, 44),
  ]
}
/** Machine-readable zone: a clean band, every character on a fixed pitch like OCR-B. */
function drawMrz(ctx: Ctx, art: PassportArt, { w, h, u }: Sheet, pad: number) {
  const pitch = (w - 2 * pad) / 44
  const line = pitch * 1.5
  const top = h - pad - 2 * line
  ctx.fillStyle = 'rgb(255 255 255 / 0.88)'
  ctx.fillRect(0, top - 18 * u, w, h - top + 18 * u)
  ctx.fillStyle = C.ink
  ctx.textAlign = 'center'
  font(ctx, pitch * 1.3, MONO, 500)
  mrzLines(art).forEach((text, row) => {
    for (let i = 0; i < text.length; i++) ctx.fillText(text[i]!, pad + pitch * (i + 0.5), top + line * (row + 0.78))
  })
  ctx.textAlign = 'left'
  return top - 18 * u
}

function drawIdentityPage(ctx: Ctx, sheet: Sheet, art: PassportArt) {
  const { w, u } = sheet
  const pad = 44 * u
  label(ctx, 'Maker passport', pad, pad + 14 * u, 18 * u, w / 2, C.blue)
  label(ctx, 'Type P · MWM', w - pad, pad + 14 * u, 18 * u, w / 2 - pad, C.label, 'right')
  ctx.fillStyle = C.blue
  ctx.fillRect(pad, pad + 28 * u, w - 2 * pad, 2.5 * u)
  ctx.fillText(fit(ctx, 'MAKE WITH MAKEY', w * 0.6, 34 * u, DISPLAY), pad, pad + 82 * u)
  label(ctx, 'Kochi · Kerala · India', w - pad, pad + 80 * u, 16 * u, w * 0.3, C.label, 'right')

  const bottom = drawMrz(ctx, art, sheet, pad)
  const top = pad + 116 * u
  const pw = Math.min(w * 0.33, (bottom - top - 40 * u) * 35 / 45)
  const photo = { x: pad, y: top, w: pw, h: pw * 45 / 35 }
  if (art.photo) drawPhoto(ctx, art.photo, photo)
  else drawPlaceholder(ctx, photo)
  ctx.strokeStyle = C.ink
  ctx.lineWidth = 3 * u
  ctx.strokeRect(photo.x, photo.y, photo.w, photo.h)
  drawSeal(ctx, photo.x + photo.w - 22 * u, photo.y + photo.h - 16 * u, 40 * u, art.year)

  const x = pad + pw + 36 * u
  const fw = w - pad - x
  label(ctx, 'Name', x, top + 14 * u, 15 * u, fw)
  let y = top + 24 * u + drawName(ctx, art.name, x, top + 24 * u, fw, u)
  // Passport number and handle get a full row each (Dela is wide, handles can be long), the rest pair up.
  const fields: { name: string, value: string, wide?: boolean, number?: boolean }[] = [
    { name: 'Passport no.', value: art.passportNumber, wide: true, number: true },
    { name: 'Handle', value: `@${art.handle}`, wide: true },
    { name: 'Date of issue', value: issueDate(art.issued, 'label') },
    { name: 'Designation', value: art.designation ?? '' },
    { name: 'District', value: art.district ?? '' },
    { name: 'Authority', value: `Maker Faire Kochi ${art.year}`, wide: true },
  ]
  const cw = (fw - 24 * u) / 2
  let col = 0
  for (const { name, value, wide, number } of fields.filter(field => field.value)) {
    if (wide && col) { y += 84 * u; col = 0 }
    const cx = x + col * (cw + 24 * u)
    const max = wide ? fw : cw
    label(ctx, name, cx, y + 14 * u, 15 * u, max)
    ctx.fillStyle = number ? C.red : C.ink
    ctx.fillText(number ? fit(ctx, value, max, 32 * u, DISPLAY) : fit(ctx, value, max, 28 * u, TEXT, 600, 0.5), cx, y + 52 * u)
    if (wide || col) { y += 84 * u; col = 0 } else col = 1
  }
  if (col) y += 84 * u

  drawSignature(ctx, art, { x: pad, y: Math.max(y, photo.y + photo.h + 40 * u), w: w - 2 * pad, h: bottom - Math.max(y, photo.y + photo.h + 40 * u) }, u)
}

/** Holder's signature in pen blue, and the ghost image: a small faded repeat of the photo, as on real data pages. */
function drawSignature(ctx: Ctx, art: PassportArt, area: Rect, u: number) {
  const gw = 84 * u, gh = gw * 45 / 35
  if (area.h < Math.max(gh, 96 * u) + 24 * u) return
  const base = area.y + area.h - 30 * u
  const sw = area.w - gw - 32 * u
  label(ctx, 'Holder’s signature', area.x, base - 70 * u, 15 * u, sw)
  ctx.fillStyle = C.blue
  const signed = fit(ctx, art.name, sw * 0.92, 38 * u, TEXT, 500, 0.45)
  ctx.font = `italic ${ctx.font}`
  ctx.fillText(signed, area.x + 6 * u, base - 14 * u)
  ctx.fillStyle = C.label
  ctx.fillRect(area.x, base, sw, 1.5 * u)
  const ghost = { x: area.x + area.w - gw, y: base - gh, w: gw, h: gh }
  ctx.save()
  ctx.globalAlpha = 0.22
  if (art.photo) drawPhoto(ctx, art.photo, ghost)
  else drawPlaceholder(ctx, ghost)
  ctx.restore()
}

// ── Stamps ─────────────────────────────────────────────────────────────────

/**
 * One rubber stamp: drawn in its ink on a scratch canvas, then worn (seeded specks of missing ink,
 * one side pressed harder) and laid on the page rotated, multiplied like real ink on paper.
 */
function drawStamp(ctx: Ctx, look: { shape: Shape, ink: string }, lines: [string, string, string],
  x: number, y: number, size: number, key: string) {
  const [w, h] = look.shape === 'circle' ? [size * 0.86, size * 0.86] : look.shape === 'oval' ? [size, size * 0.68] : [size, size * 0.62]
  const pad = size * 0.12
  const art = scratch(w + 2 * pad, h + 2 * pad)
  const s = art.getContext('2d')
  if (!s) return
  const rnd = random(key)
  s.translate(art.width / 2, art.height / 2)
  s.strokeStyle = s.fillStyle = look.ink
  s.textAlign = 'center'
  if (look.shape === 'rect') {
    const outline = (inset: number, width: number) => {
      s.lineWidth = width
      roundRect(s, -w / 2 + inset, -h / 2 + inset, w - 2 * inset, h - 2 * inset, size * 0.05)
      s.stroke()
    }
    outline(size * 0.03, size * 0.045)
    outline(size * 0.085, size * 0.014)
    const inner = w - size * 0.24
    s.fillText(fit(s, lines[0].toUpperCase(), inner * 0.92, size * 0.1, TEXT, 700, 0.45), 0, -h * 0.2)
    s.fillText(fit(s, lines[1], inner, size * (lines[1].length > 3 ? 0.16 : 0.26), DISPLAY, 400, 0.4), 0, size * 0.085)
    s.fillText(fit(s, lines[2].toUpperCase(), inner * 0.92, size * 0.095, TEXT, 700, 0.45), 0, h * 0.3)
  } else {
    // Round and oval stamps: a thick outer ring, a thin inner ring, the title and date set in the band
    // between them (top and bottom arcs), the week big in the middle.
    const band = size * (look.shape === 'circle' ? 0.15 : 0.13)
    const rx = w / 2 - size * 0.03, ry = h / 2 - size * 0.03
    for (const [inset, width] of [[0, size * 0.045], [band, size * 0.014]] as const) {
      s.lineWidth = width
      s.beginPath()
      s.ellipse(0, 0, rx - inset, ry - inset, 0, 0, Math.PI * 2)
      s.stroke()
    }
    const fs = band * 0.5
    ringText(s, lines[0].toUpperCase(), rx - band * 0.72, ry - band * 0.72, 'top', fs)
    ringText(s, lines[2].toUpperCase(), rx - band * 0.28, ry - band * 0.28, 'bottom', fs)
    const inner = Math.min(rx, ry * 1.6) * 2 - band * 2.4
    s.fillText(fit(s, lines[1], inner, size * 0.24, DISPLAY, 400, 0.4), 0, size * 0.085)
  }
  // Wear: specks where the ink missed, then one side lighter.
  s.globalCompositeOperation = 'destination-out'
  for (let i = 0; i < 420; i++) {
    s.globalAlpha = 0.25 + rnd() * 0.7
    s.beginPath()
    s.arc((rnd() - 0.5) * art.width, (rnd() - 0.5) * art.height, size * (0.002 + rnd() * 0.009), 0, Math.PI * 2)
    s.fill()
  }
  s.globalAlpha = 1
  s.globalCompositeOperation = 'destination-in'
  const angle = rnd() * Math.PI * 2
  const fade = s.createLinearGradient(Math.cos(angle) * w / 2, Math.sin(angle) * h / 2, -Math.cos(angle) * w / 2, -Math.sin(angle) * h / 2)
  fade.addColorStop(0, 'rgb(0 0 0 / 0.5)')
  fade.addColorStop(0.6, '#000')
  s.fillStyle = fade
  s.fillRect(-art.width / 2, -art.height / 2, art.width, art.height)

  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(((seed(`${key}:tilt`) * 14 - 7) * Math.PI) / 180)
  ctx.globalAlpha = 0.88
  ctx.globalCompositeOperation = 'multiply'
  ctx.drawImage(art, -art.width / 2, -art.height / 2)
  ctx.fillStyle = look.ink
  for (let i = 0; i < 2; i++) {
    const a = rnd() * Math.PI * 2
    ctx.beginPath()
    ctx.arc(Math.cos(a) * (w / 2 + size * 0.06), Math.sin(a) * (h / 2 + size * 0.06), size * (0.008 + rnd() * 0.01), 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()
}

/**
 * Letters set along an ellipse (a stamp's ring band), reading left to right across the top or the bottom.
 * The baseline follows the curve: on top the letters stand outward, along the bottom inward.
 */
function ringText(s: Ctx, text: string, rx: number, ry: number, side: 'top' | 'bottom', size: number) {
  const steps = 720
  const at = (t: number) => [rx * Math.cos(t), ry * Math.sin(t)] as const
  // Cumulative arc length over the half the text sits on: top runs t = PI..2PI, bottom t = PI..0.
  const from = Math.PI, to = side === 'top' ? 2 * Math.PI : 0
  const lengths = [0]
  for (let i = 1; i <= steps; i++) {
    const [x0, y0] = at(from + ((to - from) * (i - 1)) / steps)
    const [x1, y1] = at(from + ((to - from) * i) / steps)
    lengths.push(lengths[i - 1]! + Math.hypot(x1 - x0, y1 - y0))
  }
  const total = lengths[steps]!
  const angleAt = (d: number) => {
    let lo = 0, hi = steps
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1
      if (lengths[mid]! < d) lo = mid
      else hi = mid
    }
    return from + ((to - from) * hi) / steps
  }
  s.save()
  font(s, size, TEXT, 700)
  const gap = size * 0.12
  let width = [...text].reduce((sum, ch) => sum + s.measureText(ch).width + gap, -gap)
  if (width > total * 0.8) {
    font(s, (size * total * 0.8) / width, TEXT, 700)
    width = [...text].reduce((sum, ch) => sum + s.measureText(ch).width + gap, -gap)
  }
  s.textAlign = 'center'
  let d = (total - width) / 2
  for (const ch of text) {
    const cw = s.measureText(ch).width
    const t = angleAt(d + cw / 2)
    const [x, y] = at(t)
    // Tangent in the reading direction.
    const sign = side === 'top' ? 1 : -1
    const angle = Math.atan2(sign * ry * Math.cos(t), sign * -rx * Math.sin(t))
    s.save()
    s.translate(x, y)
    s.rotate(angle)
    s.fillText(ch, 0, 0)
    s.restore()
    d += cw + gap
  }
  s.restore()
}

/** A week with no stamp yet: a dashed space where it will go. */
function drawEmptySlot(ctx: Ctx, week: WeekId, x: number, y: number, size: number, u: number) {
  ctx.save()
  ctx.setLineDash([8 * u, 7 * u])
  ctx.strokeStyle = 'rgb(85 85 85 / 0.55)'
  ctx.lineWidth = 2 * u
  roundRect(ctx, x - size / 2, y - size * 0.31, size, size * 0.62, 10 * u)
  ctx.stroke()
  ctx.fillStyle = 'rgb(85 85 85 / 0.4)'
  ctx.textAlign = 'center'
  font(ctx, size * 0.2, DISPLAY)
  ctx.fillText(`W${week}`, x, y + size * 0.07)
  ctx.restore()
}

function drawMilestone(ctx: Ctx, art: PassportArt, cell: Rect, u: number) {
  const cx = cell.x + cell.w / 2
  if (art.finisher) {
    drawStamp(ctx, { shape: 'rect', ink: C.red }, ['Make with Makey', 'FINISHER', '4 of 4 builds'],
      cx, cell.y + cell.h * 0.42, Math.min(cell.w * 0.86, cell.h * 1.1), 'finisher')
    return
  }
  ctx.textAlign = 'center'
  ctx.fillStyle = C.blue
  font(ctx, 76 * u, DISPLAY)
  ctx.fillText(`${art.milestone}/4`, cx, cell.y + cell.h * 0.48)
  ctx.fillStyle = C.ink
  ctx.fillText(fit(ctx, 'challenge builds', cell.w * 0.9, 18 * u, TEXT, 600), cx, cell.y + cell.h * 0.48 + 34 * u)
  ctx.fillText(fit(ctx, 'accepted', cell.w * 0.9, 18 * u, TEXT, 600), cx, cell.y + cell.h * 0.48 + 58 * u)
  ctx.textAlign = 'left'
}

function drawStampGrid(ctx: Ctx, art: PassportArt, area: Rect, u: number) {
  const cols = 3
  const cw = area.w / cols, ch = area.h / 2
  art.weeks.forEach(({ id, short }, i) => {
    const cell = { x: area.x + (i % cols) * cw, y: area.y + Math.floor(i / cols) * ch, w: cw, h: ch }
    const stamp = art.stamps.find(s => s.week === id)
    // Stamp and caption as one group, centred in the cell.
    const caption = 46 * u, gap = 22 * u
    const size = Math.min(cw * 0.84, (ch - caption - gap) * 1.2)
    const group = size * 0.86 + gap + caption
    const top = cell.y + (ch - group) / 2
    const cx = cell.x + cw / 2, cy = top + size * 0.43
    if (stamp) {
      const date = stamp.stamped_at ? stampDate(new Date(stamp.stamped_at)) : 'Stamped'
      drawStamp(ctx, LOOK[id], [short, `W${id}`, date], cx, cy, size, `mwm-week-${id}`)
    } else drawEmptySlot(ctx, id, cx, cy, size * 0.8, u)
    const base = top + size * 0.86 + gap + 14 * u
    label(ctx, `Week ${id}${id === 0 ? ' · warm-up' : ''}`, cx, base, 14 * u, cw - 12 * u, C.label, 'center')
    ctx.textAlign = 'center'
    ctx.fillStyle = stamp ? C.blue : C.label
    ctx.fillText(fit(ctx, stamp ? 'Stamped' : 'Not yet stamped', cw - 12 * u, 17 * u, TEXT, 600), cx, base + 24 * u)
    ctx.textAlign = 'left'
  })
  drawMilestone(ctx, art, { x: area.x + 2 * cw, y: area.y + ch, w: cw, h: ch }, u)
}

// ── Rewards ────────────────────────────────────────────────────────────────

const SWAG = {
  sticker: 'M14 22 Q14 14 22 14 H70 Q78 14 78 22 V62 Q78 70 70 70 H40 L14 44 Z',
  shirt: 'M44 22 L28 28 L10 46 L24 60 L34 52 V104 H92 V52 L102 60 L116 46 L98 28 L82 22 Q72 32 63 32 Q54 32 44 22 Z',
  gear: Array.from({ length: 8 }, (_, i) => {
    const a = (i / 8) * Math.PI * 2
    const p = (r: number, d: number) => `${(60 + r * Math.cos(a + d)).toFixed(1)} ${(60 + r * Math.sin(a + d)).toFixed(1)}`
    return `${i ? 'L' : 'M'}${p(14, -0.2)} L${p(19, -0.13)} L${p(19, 0.13)} L${p(14, 0.2)}`
  }).join(' ') + ' Z',
}
/** The swag drawings of `MwmSwag.vue`, on canvas (120-unit box, ink outline, hard ink shadow). */
function drawSwag(ctx: Ctx, kind: (typeof REWARDS)[number]['swag'], cx: number, cy: number, size: number) {
  ctx.save()
  ctx.translate(cx - size / 2, cy - size / 2)
  ctx.scale(size / 120, size / 120)
  ctx.lineWidth = 2.5
  ctx.lineJoin = 'round'
  ctx.strokeStyle = C.ink
  const shape = (path: Path2D, fill: string) => {
    ctx.fillStyle = fill
    ctx.fill(path)
    ctx.stroke(path)
  }
  const circle = (x: number, y: number, r: number) => {
    const p = new Path2D()
    p.arc(x, y, r, 0, Math.PI * 2)
    return p
  }
  const box = (x: number, y: number, w: number, h: number, r: number) => {
    const p = new Path2D()
    p.moveTo(x + r, y)
    p.arcTo(x + w, y, x + w, y + h, r)
    p.arcTo(x + w, y + h, x, y + h, r)
    p.arcTo(x, y + h, x, y, r)
    p.arcTo(x, y, x + w, y, r)
    p.closePath()
    return p
  }
  const mark = (x: number, y: number, color: string) => {
    ctx.fillStyle = color
    ctx.textAlign = 'center'
    font(ctx, 18, DISPLAY)
    ctx.fillText('M', x, y)
  }
  if (kind === 'sticker') {
    ctx.translate(62, 60)
    ctx.rotate((-6 * Math.PI) / 180)
    ctx.translate(-46, -42)
    ctx.save()
    ctx.translate(4, 4)
    shape(new Path2D(SWAG.sticker), C.ink)
    ctx.restore()
    shape(new Path2D(SWAG.sticker), C.yellow)
    shape(new Path2D('M14 44 L40 70 L40 50 Q40 44 34 44 Z'), C.paper)
    shape(circle(52, 38, 15), C.red)
    mark(52, 44, C.paper)
  } else if (kind === 'button') {
    ctx.save()
    ctx.strokeStyle = '#8A9096'
    ctx.lineWidth = 3.5
    ctx.lineCap = 'round'
    ctx.stroke(new Path2D('M22 86 L98 34'))
    ctx.restore()
    shape(circle(64, 64, 40), C.ink)
    shape(circle(60, 60, 40), C.blue)
    shape(circle(60, 60, 31), C.yellow)
    shape(new Path2D(SWAG.gear), C.red)
    shape(circle(60, 60, 6), C.yellow)
  } else if (kind === 'pcb') {
    shape(box(20, 26, 84, 74, 6), C.ink)
    shape(box(16, 22, 84, 74, 6), C.blue)
    ctx.save()
    ctx.strokeStyle = C.yellow
    ctx.lineWidth = 3
    ctx.lineCap = 'round'
    ctx.stroke(new Path2D('M30 40 H54 L64 50 H86 M30 78 H48 L58 68 H86 M44 40 V58 H52'))
    ctx.restore()
    shape(box(52, 52, 22, 18, 2), C.ink)
    for (const [x, y] of [[30, 40], [86, 50], [30, 78], [86, 68]] as const) shape(circle(x, y, 4), C.yellow)
    for (const [x, y] of [[25, 31], [91, 31], [25, 87], [91, 87]] as const) shape(circle(x, y, 3), C.enamel)
  } else {
    ctx.save()
    ctx.translate(4, 4)
    shape(new Path2D(SWAG.shirt), C.ink)
    ctx.restore()
    shape(new Path2D(SWAG.shirt), C.red)
    shape(circle(63, 64, 15), C.yellow)
    mark(63, 70, C.blue)
  }
  ctx.restore()
}

function drawRewards(ctx: Ctx, art: PassportArt, area: Rect, u: number) {
  ctx.fillStyle = C.blue
  ctx.fillRect(area.x, area.y, area.w, 2.5 * u)
  ctx.fillText(fit(ctx, 'REWARDS', area.w * 0.4, 26 * u, DISPLAY), area.x, area.y + 40 * u)
  label(ctx, 'Claimed in person at the Faire', area.x + area.w, area.y + 38 * u, 14 * u, area.w * 0.55, C.label, 'right')
  const gap = 16 * u
  const tw = (area.w - gap * 3) / 4
  const top = area.y + 58 * u
  const th = area.h - 58 * u - 34 * u
  REWARDS.forEach((reward, i) => {
    const earned = art.milestone >= reward.builds
    const x = area.x + i * (tw + gap)
    ctx.save()
    roundRect(ctx, x, top, tw, th, 10 * u)
    ctx.fillStyle = earned ? C.yellow : 'rgb(255 255 255 / 0.75)'
    ctx.fill()
    if (!earned) ctx.setLineDash([7 * u, 6 * u])
    ctx.strokeStyle = earned ? C.blue : C.label
    ctx.lineWidth = (earned ? 3 : 2) * u
    ctx.stroke()
    ctx.restore()
    const size = Math.min(tw * 0.62, th - 66 * u)
    ctx.save()
    if (!earned) ctx.globalAlpha = 0.25
    drawSwag(ctx, reward.swag, x + tw / 2, top + 8 * u + size / 2, size)
    ctx.restore()
    ctx.textAlign = 'center'
    ctx.fillStyle = C.ink
    ctx.fillText(fit(ctx, reward.short, tw - 12 * u, 18 * u, TEXT, 700), x + tw / 2, top + th - 34 * u)
    ctx.fillStyle = earned ? C.blue : C.label
    const status = earned ? 'EARNED' : `${reward.builds} build${reward.builds > 1 ? 's' : ''}`
    ctx.fillText(fit(ctx, status, tw - 12 * u, 15 * u, TEXT, earned ? 700 : 600), x + tw / 2, top + th - 12 * u)
    ctx.textAlign = 'left'
  })
  ctx.fillStyle = C.label
  ctx.fillText(fit(ctx, `Top projects, picked by the organizers, also win a ${TOP_PRIZE.reward}.`, area.w, 15 * u, TEXT, 500),
    area.x, area.y + area.h - 6 * u)
}

function drawStampPage(ctx: Ctx, sheet: Sheet, art: PassportArt) {
  const { w, h, u } = sheet
  const pad = 44 * u
  ctx.fillStyle = C.blue
  ctx.fillText(fit(ctx, 'WEEKLY STAMPS', w * 0.6, 34 * u, DISPLAY), pad, pad + 30 * u)
  label(ctx, `${art.stamps.length} of ${WEEK_IDS.length} weeks stamped`, w - pad, pad + 28 * u, 15 * u, w * 0.35, C.label, 'right')
  ctx.fillStyle = C.blue
  ctx.fillRect(pad, pad + 46 * u, w - 2 * pad, 2.5 * u)
  const rewardsH = 250 * u
  const gridTop = pad + 64 * u
  drawStampGrid(ctx, art, { x: pad, y: gridTop, w: w - 2 * pad, h: h - pad - rewardsH - 20 * u - gridTop }, u)
  drawRewards(ctx, art, { x: pad, y: h - pad - rewardsH, w: w - 2 * pad, h: rewardsH }, u)
}

// ── Entry point ────────────────────────────────────────────────────────────

/** Paint the whole passport at the format's full size (the canvas must already be that size). */
export function drawPassport(ctx: Ctx, art: PassportArt, format: PassportFormat) {
  const { width, height } = PASSPORT_FORMATS[format]
  const { board, shadow, identity, stamps } = layout(format)
  ctx.save()
  ctx.clearRect(0, 0, width, height)
  ctx.textBaseline = 'alphabetic'
  drawGround(ctx, format, art.year)
  drawBoard(ctx, board, shadow)
  for (const page of [identity, stamps]) drawLeaves(ctx, page)
  for (const page of [identity, stamps]) drawPaper(ctx, page)
  onPage(ctx, identity, sheet => drawIdentityPage(ctx, sheet, art))
  onPage(ctx, stamps, sheet => drawStampPage(ctx, sheet, art))
  ctx.restore()
}
