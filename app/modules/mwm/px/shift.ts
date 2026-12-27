/**
 * The dimension shift that opens /makewithmakey (about 6 s): the comic page; a green crack; Evil Makey steps out, charges
 * and fires; the ring turns everything it passes to pixels; his power fizzles there; and the dead world falls away, block
 * by block, from the real page. Makey jumps to his place on it (`[data-px-land]`, the middle of his feet; `data-k` his size).
 * The storyboard is the campaign's dimension-shift reel, cut to loading-screen length and laid out for any screen.
 */
import heroUrl from '~/assets/img/mwm8/intro/hero.webp?url'
import evilUrl from '~/assets/img/mwm8/intro/evil.webp?url'
import INTRO from '~/assets/img/mwm8/intro/intro.json'
import { ctxOf, loadImage, loadKit, marks, mk, motion, type PieceName, piece, repaint } from './kit'
import { clamp, Grid, hash, step } from './grid'
import { DOOM, evil, VC } from './evil'

const T = { crack: 0.95, out: 1.6, raise: 2.05, blast: 3.1, snap: 3.85, puff: 4.3, gone: 4.75, tear: 5.05, end: 5.8 }
export const SHIFT_CUES: [number, 'glitch' | 'sweep' | 'zap' | 'blip' | 'fizzle' | 'hop' | 'land'][] = [[T.snap - 0.15, 'glitch'], [T.snap + 0.1, 'blip'], [T.puff, 'fizzle'], [T.gone, 'glitch'], [T.tear, 'sweep'], [T.tear + 0.1, 'hop'], [T.end - 0.05, 'land']]
const C = { ind: '#3a3b9f', deep: '#2a2b86', red: '#ea002a', cyan: '#00aeef', yel: '#fdc902', ink: '#141414' }
const PAL = [C.ind, C.deep, VC.night, VC.green, '#f31d23', '#ffffff', '#fee107', C.ink, VC.greenShade, VC.steel, VC.steelShade, VC.glow, '#a3121b', '#9fd5f4'].map(h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)) as [number, number, number])
const sm = (a: number, b: number, t: number) => { const k = clamp((t - a) / (b - a)); return k * k * (3 - 2 * k) }

export async function prepareShift(progress: (done: number) => void) {
  const jobs: Promise<unknown>[] = [loadImage(heroUrl), loadImage(evilUrl), loadKit(), motion('Wave', 'Front-left'), motion('Point', 'Front-left'), motion('Wave'), motion('Think'), motion('Cheer'), motion('Jump'),
    document.fonts.load('20px "Jersey 10"').catch(() => {}), document.fonts.load('600 20px "Plex 8"').catch(() => {})]
  let n = 0
  for (const j of jobs) void j.then(() => progress(++n / jobs.length))
  const [hero, vill, , left, point, wave, think, cheer, jump] = await Promise.all(jobs) as [HTMLImageElement, HTMLImageElement, void, ...HTMLCanvasElement[][]]
  const bright = (f: HTMLCanvasElement[]) => f.map(c => marks(c))
  return { hero, vill, sprites: { stand: evil(left![0]!, -1), raise: evil(point![20]!, -1), down: evil(left![0]!, -1, 'down'), wave: bright(wave!), think: bright(think!), cheer: bright(cheer!), jump: jump! } }
}
export type ShiftKit = Awaited<ReturnType<typeof prepareShift>>

export function shift(cv: HTMLCanvasElement, kit: ShiftKit, words: { comic: string, evil: string, pixel: string }) {
  const W = innerWidth, H = innerHeight, d = Math.min(devicePixelRatio || 1, 2)
  cv.width = Math.round(W * d); cv.height = Math.round(H * d)
  const ctx = cv.getContext('2d')!, u = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--u')) || 4
  const tall = W < H * 0.85, high = Math.min(H * 0.44, W * (tall ? 0.42 : 0.3)), s = high / 402, floor = Math.round(H * (tall ? 0.7 : 0.82))
  const gap = tall ? W * 0.235 : Math.min(W * 0.2, high * 0.85), hx = W / 2 - gap, vx = W / 2 + gap, pad = tall ? 20 : Math.round(W * 0.035)
  const layer = () => { const c = mk(cv.width, cv.height), g = c.getContext('2d')!; g.scale(d, d); return { c, g } }
  // ---- the comic page ----
  const ground = layer()
  { const g = ground.g, a = 0.26, gapPx = 14, far = Math.hypot(W, H) * 0.7; g.fillStyle = C.ind; g.fillRect(0, 0, W, H); g.fillStyle = C.deep; g.beginPath()
    for (let v = -H; v < H * 1.6; v += gapPx) for (let q = -W; q < W * 1.6; q += gapPx) {
      const x = q * Math.cos(a) - v * Math.sin(a), y = q * Math.sin(a) + v * Math.cos(a)
      if (x < -9 || x > W + 9 || y < -9 || y > H + 9) continue
      const r = gapPx * 0.5 * Math.sqrt(Math.min(1, Math.hypot(x - W / 2, y - H * 0.55) / far) * 0.95)
      if (r > 1) { g.moveTo(x + r, y); g.arc(x, y, r, 0, 7) }
    } g.fill() }
  const cell = (g: CanvasRenderingContext2D, img: HTMLImageElement, i: number, x: number, y: number, k = 1) => {
    const { w, h, feet, cols } = INTRO, z = s * k
    g.drawImage(img, (i % cols) * w, Math.floor(i / cols) * h, w, h, x - w / 2 * z, y - feet * z, w * z, h * z)
  }
  const jag = Array.from({ length: 13 }, (_, i) => (hash(i, 7) - 0.5) * high * 0.13), cTop = floor - high * 1.22, cEnd = floor + high * 0.09
  const crack = (g: CanvasRenderingContext2D, half: number) => { g.beginPath(); jag.forEach((j, i) => { const y = cTop + (cEnd - cTop) * i / 12; if (i) g.lineTo(vx + j - half, y); else g.moveTo(vx + j, y - high * 0.06) }); [...jag].reverse().forEach((j, i) => g.lineTo(vx + j + half, cEnd - (cEnd - cTop) * i / 12)); g.closePath() }
  const caption = (g: CanvasRenderingContext2D, text: string, y: number, k: number, px = false) => {
    if (k <= 0) return
    const f = tall ? 15 : 20; g.save(); g.font = `600 ${f}px "Plex 8", monospace`; const tw = g.measureText(text).width, bw = tw + f * 1.2, bh = f * 1.8, z = k < 1 ? 1 + 0.25 * (1 - k) : 1
    g.translate(pad, y); g.scale(z, z); g.fillStyle = C.ink; g.fillRect(5, 5, bw, bh); g.fillStyle = px ? '#fee107' : C.yel; g.fillRect(0, 0, bw, bh); g.lineWidth = 3; g.strokeStyle = C.ink; g.strokeRect(1.5, 1.5, bw - 3, bh - 3)
    g.fillStyle = C.ink; g.textBaseline = 'middle'; g.fillText(text, f * 0.6, bh / 2 + 1); g.restore()
  }
  // ---- the pixel world: the kit's doomsday in his green ----
  const px = Grid.make(Math.ceil(W / u), Math.ceil(H / u)), green = (n: PieceName) => repaint(piece(n), DOOM)
  const row = Math.round(floor / u) - 9, feetRow = Math.round(floor / u), k8 = Math.max(1, Math.round(high / (45 * u))), chx = Math.round(hx / u), cvx = Math.round(vx / u)
  const D = { sky: green('Doom-sky'), far: green('Ruins-far'), near: green('Ruins-near'), floor: green('Dead-ground'), portal: green('Portal'), bolt: green('Lightning-right') }
  // the title sits on half cells, as the kit sets its letters finer than its scenes; its last rows (the tagline) are left out
  const title = piece('Poster-title-yellow'), tz = u / 2 * (177 * u < W * 0.3 ? 2 : 1), tTop = Math.round(H * (tall ? 0.12 : 0.09))
  function doom(t: number) {
    px.clear(); px.sky(D.sky, row + 40)
    for (let i = 0; i < 70; i++) { const y = Math.floor(hash(i, 2) * (row - 10)); if ((step(t, 3) + i) % 5) px.rect(Math.floor(hash(i, 1) * px.w), y, 1, 1, ['#66d14a', '#c4ff6e', '#fee107'][i % 3]!) }
    px.tile(D.far, row - 41); px.tile(D.near, row - 31)
    px.put(D.portal, cvx - 46 * k8, row + 10 - 58 * k8 + (step(t, 2) % 2), { k: k8 })
    px.ground(D.floor, row)
    if (step(t, 6) % 5 < 2) px.put(D.bolt, cvx + 38 * k8, row - 30)
  }
  // ---- pixelation: average each cell, then the nearest colour of the palette ----
  const small = mk(1, 1)
  function pixelate(src: HTMLCanvasElement, size: number, g: CanvasRenderingContext2D) {
    const w = Math.ceil(W / size), h = Math.ceil(H / size)
    small.width = w; small.height = h
    const q = ctxOf(small); q.imageSmoothingEnabled = true; q.drawImage(src, 0, 0, w * size * d, h * size * d, 0, 0, w, h)
    const im = q.getImageData(0, 0, w, h), a = im.data
    for (let i = 0; i < a.length; i += 4) {
      let best = PAL[0]!, bd = 1e9
      for (const p of PAL) { const e = (p[0] - a[i]!) ** 2 * 0.3 + (p[1] - a[i + 1]!) ** 2 * 0.59 + (p[2] - a[i + 2]!) ** 2 * 0.11; if (e < bd) { bd = e; best = p } }
      a[i] = best[0]; a[i + 1] = best[1]; a[i + 2] = best[2]; a[i + 3] = 255
    }
    q.putImageData(im, 0, 0); g.imageSmoothingEnabled = false; g.drawImage(small, 0, 0, w * size, h * size)
  }
  function slices(src: HTMLCanvasElement, t: number, amount: number) {
    const seed = Math.floor(t * 25); let y = 0, i = 0
    ctx.fillStyle = VC.night; ctx.fillRect(0, 0, W, H)
    while (y < H) { const h = 14 + hash(i, seed) * 90, dx = (hash(i, seed + 9) - 0.5) * 2 * amount * (hash(i, seed + 5) < 0.5 ? 1 : 0.15); ctx.drawImage(src, 0, y * d, W * d, h * d, dx, y, W, h); y += h; i++ }
    for (let j = 0; j < 3; j++) { ctx.fillStyle = j % 2 ? C.cyan : C.red; ctx.fillRect(0, Math.floor(hash(j, seed + 3) * H / u) * u, W, u * (1 + j)) }
  }
  const stage = layer(), veil = layer()
  function comic(t: number) {
    const g = stage.g, shake = t > T.raise && t < T.blast ? (t - T.raise) * 7 : 0
    g.save(); g.translate(Math.sin(t * 83) * shake, Math.sin(t * 61) * shake * 0.8); g.drawImage(ground.c, -14, -14, W + 28, H + 28)
    const open = t < T.crack ? 0 : t < T.out + 0.2 ? sm(T.crack, T.crack + 0.35, t) : 1 - sm(T.out + 0.2, T.out + 0.5, t), half = high * 0.42 * open
    if (open > 0) {
      doom(t); g.save(); crack(g, half); g.save(); g.clip(); g.imageSmoothingEnabled = false; g.drawImage(px.cv, 0, 0, px.w * u, px.h * u); g.imageSmoothingEnabled = true
      if (t > T.crack + 0.12 && t < T.out) { const near = sm(T.crack + 0.12, T.out, t); cell(g, kit.vill, Math.floor(t * 9) % 3, vx, floor - high * 0.26 * (1 - near), 0.42 + 0.5 * near) }
      g.restore(); g.lineJoin = 'round'; g.lineWidth = 13; g.strokeStyle = VC.glow; g.stroke(); g.lineWidth = 4; g.strokeStyle = C.ink; g.stroke(); g.restore()
    }
    // Makey waves, looks, jumps, then shields himself
    const wave = [0, 1, 2, 3, 2, 1], hero = t < T.crack ? wave[Math.floor(t * 10) % 6]! : t < T.crack + 0.3 ? 4 : t < T.out ? 5 : t < T.out + 0.14 ? 6 : t < T.out + 0.28 ? 7 : t < T.raise + 0.2 ? 8 : t < T.raise + 0.4 ? 9 : 10 + Math.floor(t * 14) % 2
    const jump = t > T.out && t < T.out + 0.34 ? Math.sin((t - T.out) / 0.34 * Math.PI) * high * 0.14 : 0
    cell(g, kit.hero, hero, hx - (t > T.out ? high * 0.06 : 0), floor - jump)
    if (t >= T.out) {
      const f = t < T.raise - 0.15 ? 3 : t < T.raise ? 4 : t < T.raise + 0.1 ? 5 : t < T.raise + 0.2 ? 6 : t < T.raise + 0.34 ? 7 : t < T.blast - 0.08 ? 8 + Math.floor(t * 9) % 3 : 11
      cell(g, kit.vill, f, vx, floor)
      if (t > T.raise + 0.12) { // the power: bolts and the orb in his grip
        const [ox, oy] = INTRO.grip[f]!, x = vx + (ox! - INTRO.w / 2) * s, y = floor + (oy! - INTRO.feet) * s, k = sm(T.raise + 0.1, T.blast, t), seed = Math.floor(t * 15)
        g.lineJoin = 'round'; g.lineCap = 'round'
        for (let b = 0; b < 3 + Math.floor(k * 5); b++) {
          const a = Math.PI + (hash(b, seed) - 0.5) * 1.1, len = high * (0.3 + 0.55 * k) * (0.5 + hash(b, seed + 1) * 0.6)
          g.beginPath(); g.moveTo(x, y); for (let j = 1; j <= 5; j++) g.lineTo(x + Math.cos(a) * len * j / 5 + (hash(b * 9 + j, seed) - 0.5) * high * 0.09, y + Math.sin(a) * len * j / 5 + (hash(b * 7 + j, seed) - 0.5) * high * 0.09)
          for (const [w, col] of [[9, C.ink], [5, VC.glow], [2, '#fff']] as const) { g.lineWidth = w; g.strokeStyle = col; g.stroke() }
        }
        const R = high * (0.03 + 0.11 * k) * (1 + 0.06 * Math.sin(t * 40)); for (const [q, col] of [[1.14, C.ink], [1, VC.orb], [0.72, VC.glow], [0.34, '#fff']] as const) { g.fillStyle = col; g.beginPath(); g.arc(x, y, R * q, 0, 7); g.fill() }
        orb = [x, y]
      }
    }
    g.restore()
    if (t < T.blast) { const y = tall ? H * 0.12 : H * 0.09, f = tall ? 24 : 32; g.fillStyle = '#fff'; g.font = `600 ${f}px "Plex 8", monospace`; g.textBaseline = 'top'; g.fillText('MAKE WITH', pad, y); g.fillText('MAKEY', pad, y + f * 1.1)
      caption(g, words.comic, y + f * 2.7, clamp((t - 0.12) / 0.12)); caption(g, words.evil, y + f * 2.7 + (tall ? 38 : 50), clamp((t - T.out - 0.1) / 0.12)) }
  }
  let orb: [number, number] = [vx - high * 0.7, floor - high * 0.6]
  // ---- the pixel world's scene, and the way out of it ----
  const bw = 12 * u, cols = Math.ceil(W / bw), rows = Math.ceil(H / bw), land = document.querySelector<HTMLElement>('[data-px-land]'), order = Array.from({ length: cols * rows }, (_, i) => hash(i, 3) * 0.6 + (Math.floor(i / cols) / rows) * 0.4)
  function world(t: number) {
    const S = kit.sprites, n = Math.floor((t - T.snap) * 12.5), out = clamp((t - T.gone) / 0.28); doom(t)
    if (out < 1) {
      const f = t < T.puff - 0.2 ? S.stand : t < T.puff + 0.2 ? S.raise : S.down
      if (!out) px.actor(f, cvx, feetRow, k8)
      else for (let y = 0; y < 64; y += 4) { if (hash(y, n) < out) continue; const c = mk(87, 4); ctxOf(c).drawImage(f, 0, -y); px.put(c, cvx - 43 * k8 + (hash(y, n + 5) - 0.5) * 30, feetRow - 59 * k8 + y * k8, { k: k8 }) } // gone in a glitch
      if (t > T.puff && t < T.puff + 0.4) { const q = (t - T.puff) / 0.4, x = cvx - 27 * k8 - Math.round(q * 6), y = feetRow - 25 * k8 - Math.round(q * 6); px.rect(x, y, 2 * k8, 2 * k8, q < 0.5 ? VC.glow : VC.puff); if (q > 0.3) { px.rect(x - 3, y - 2, k8, k8, VC.puff); px.rect(x + 3, y - 5, k8, k8, VC.puff) } } // his second try: a puff
    }
    ctx.imageSmoothingEnabled = false; ctx.drawImage(px.cv, 0, 0, px.w * u, px.h * u)
    ctx.drawImage(title, 0, 0, 177, 76, pad, tTop, 177 * tz, 76 * tz)
    if (t > T.snap + 0.15) caption(ctx, words.pixel, tTop + 76 * tz + 12, 1, true)
    // the dead world falls away in blocks: the page is behind it
    if (t > T.tear) { const k = (t - T.tear) / (T.end - T.tear - 0.12); order.forEach((o, i) => { if (o < k) ctx.clearRect((i % cols) * bw, Math.floor(i / cols) * bw, bw, bw) }) }
    // Makey: startled, puzzled, pleased; then he jumps to his place on the page
    const frame = t < T.puff - 0.1 ? S.wave[0]! : t < T.puff + 0.35 ? S.think[14 + (n % 12)]! : S.cheer[n % S.cheer.length]!
    veil.g.clearRect(0, 0, W, H); const a = Grid.make(px.w, px.h)
    if (t < T.tear || !land) { if (t < T.end - 0.15) a.actor(frame, chx, feetRow - (t < T.snap + 0.16 ? 3 : 0), k8) }
    else {
      const r = land.getBoundingClientRect(), k = clamp((t - T.tear) / (T.end - T.tear)), kk = Number(land.dataset.k) || k8
      a.actor(k < 0.9 ? S.jump[k < 0.12 ? 4 : 9]! : S.wave[0]!, chx + (r.left / u - chx) * k, feetRow + (r.top / u - feetRow) * k - Math.sin(k * Math.PI) * 26, k < 0.5 ? k8 : kk)
    }
    ctx.drawImage(a.cv, 0, 0, px.w * u, px.h * u)
  }
  return {
    length: T.end,
    frame(t: number) {
      ctx.setTransform(d, 0, 0, d, 0, 0); ctx.clearRect(0, 0, W, H); ctx.imageSmoothingEnabled = true
      if (t < T.blast) { comic(t); ctx.drawImage(stage.c, 0, 0, W, H); return }
      if (t < T.snap) {
        comic(T.blast + Math.min(0.1, t - T.blast)); const k = clamp((t - T.blast) / 0.5), R = Math.round((40 + k * Math.hypot(W, H)) / u) * u
        const size = t < T.blast + 0.25 ? u : t < T.blast + 0.45 ? u * 2 : t < T.snap - 0.15 ? u * 3 : u * 2
        ctx.drawImage(stage.c, 0, 0, W, H); ctx.save(); ctx.beginPath(); ctx.arc(orb[0], orb[1], R, 0, 7); ctx.clip(); pixelate(stage.c, size, ctx); ctx.restore(); ctx.imageSmoothingEnabled = true
        if (k < 1) { ctx.beginPath(); ctx.arc(orb[0], orb[1], R, 0, 7); ctx.lineWidth = 24; ctx.strokeStyle = VC.glow; ctx.stroke(); ctx.lineWidth = 7; ctx.strokeStyle = '#fff'; ctx.stroke() }
        if (t > T.snap - 0.25) { veil.g.clearRect(0, 0, W, H); veil.g.drawImage(cv, 0, 0, W, H); slices(veil.c, t, 70) }
        return
      }
      world(t)
    },
  }
}
