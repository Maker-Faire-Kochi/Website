import * as THREE from 'three'
import { nextTask } from '~/three/core/stage'
import { mrzLines } from '~/modules/mwm/components/passport/mrz'
import { WEEKS } from '~~/shared/mwm/schedule'
import { stampDate } from '~~/shared/mwm/stampDate'
import { image } from '~/three/scenes/mwm/passport'

/**
 * Paints the landing booklet's cover, pages and stamps. Never shipped to a visitor: `npm run bake:mwm-booklet` runs it
 * once and saves the pictures passport-flip-art.ts loads. Run that again after a change here or to the schedule.
 */

const R = 0.0035 // the leaves' rounded corners, in metres
const PX = 10 // texture px per mm
const PW = Math.round(125 * PX), PH = Math.round(88 * PX)

const INK = '#232B5C', SOFT = '#5A628F'
const DISPLAY = "'Dela Gothic One', 'Arial Black', sans-serif"
const TEXT = 'Inter, system-ui, sans-serif'
/** OCR-B, the face real passports are filled in with (Schwarz/Wagner outlines, free to use and modify). */
const MONO = "'MWM OCR B', Menlo, Consolas, monospace"


type Ctx = CanvasRenderingContext2D
/** Which edge of the canvas is the fold: 'top' for a page's front, 'bottom' for its reverse. */
type Fold = 'top' | 'bottom'
const mm = (v: number) => v * PX
const rng = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647)

// ── Artwork ──────────────────────────────────────────────────────────────

function canvas(w = PW, h = PH) {
  const c = document.createElement('canvas')
  c.width = w; c.height = h
  return [c, c.getContext('2d', { willReadFrequently: true })!] as const
}

function tex(c: HTMLCanvasElement, color = true) {
  const t = new THREE.CanvasTexture(c)
  if (color) t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

function text(g: Ctx, t: string, x: number, y: number, size: number, o: { font?: string, weight?: number, color?: string, align?: CanvasTextAlign, track?: number } = {}) {
  g.font = `${o.weight ?? 600} ${mm(size)}px ${o.font ?? TEXT}`
  g.fillStyle = o.color ?? INK
  g.textAlign = o.align ?? 'left'
  g.letterSpacing = `${(o.track ?? 0) * mm(size)}px`
  g.fillText(t, x, y)
  g.letterSpacing = '0px'
}

/** Height (canvas luminance) to a tangent-space normal map. */
function normals(src: HTMLCanvasElement, strength: number) {
  const w = src.width, h = src.height
  const s = src.getContext('2d')!.getImageData(0, 0, w, h).data
  const [c, g] = canvas(w, h)
  const out = g.createImageData(w, h)
  const at = (x: number, y: number) => s[(((y + h) % h) * w + ((x + w) % w)) * 4]! / 255
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = (at(x + 1, y) - at(x - 1, y)) * strength, dy = (at(x, y + 1) - at(x, y - 1)) * strength
      const l = Math.hypot(dx, dy, 1), i = (y * w + x) * 4
      out.data[i] = (-dx / l * 0.5 + 0.5) * 255
      out.data[i + 1] = (dy / l * 0.5 + 0.5) * 255
      out.data[i + 2] = (1 / l * 0.5 + 0.5) * 255
      out.data[i + 3] = 255
    }
  }
  g.putImageData(out, 0, 0)
  return c
}

export async function paint() {
  if (document.fonts) {
    await new FontFace('MWM OCR B', 'url(/ocr-b.otf)').load().then(f => document.fonts.add(f)).catch(() => {})
    await Promise.all([`400 40px ${DISPLAY}`, `400 40px ${TEXT}`, `800 40px ${TEXT}`, '600 40px "Noto Sans Malayalam"']
      .map(f => document.fonts.load(f, 'MAKEY passport മേക്കർ').catch(() => [])))
  }
  const photo = await image('/makey-official.webp')
  const portrait = await image('/portrait-engraved.webp')
  const all: { dispose(): void }[] = []
  const mat = (c: HTMLCanvasElement, o: THREE.MeshStandardMaterialParameters = {}) => {
    const map = tex(c)
    // Paper is matte: plain diffuse shading, a good deal cheaper per pixel than the cover's.
    const m = 'metalness' in o
      ? new THREE.MeshStandardMaterial({ map, alphaTest: 0.5, vertexColors: true, ...o })
      : new THREE.MeshLambertMaterial({ map, alphaTest: 0.5, vertexColors: true })
    all.push(map, m)
    return m
  }

  // Paper: warm white stock, fine grain, a few red and blue security fibres, Makey's watermark.
  const fibres = (g: Ctx, seed: number) => {
    const r = rng(seed)
    for (let k = 0; k < 70; k++) {
      const x = r() * PW, y = r() * PH, a = r() * 6.28, l = mm(1.2 + r() * 2.2)
      g.strokeStyle = r() < 0.5 ? 'rgba(196,40,52,0.55)' : 'rgba(40,80,190,0.5)'
      g.lineWidth = mm(0.06)
      g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a + 0.6) * l / 2, y + Math.sin(a + 0.6) * l / 2, x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke()
    }
  }
  const [grainC, grainG] = canvas(256, 256)
  {
    const d = grainG.createImageData(256, 256), r = rng(9)
    for (let i = 0; i < d.data.length; i += 4) { const v = 200 + r() * 55; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255 }
    grainG.putImageData(d, 0, 0)
  }
  // Ink sits IN the paper: tiny flecks of bare stock show through it, over soft blotches where it took unevenly.
  // Drawn in the paper's own colour, so it is invisible everywhere but on print.
  const [wearC, wearG] = canvas(512, 512)
  {
    const r = rng(21)
    for (const [n, max] of [[256, 0.26], [40, 0.12]] as const) {
      const [c, cg] = canvas(n, n), d = cg.createImageData(n, n)
      for (let i = 0; i < d.data.length; i += 4) { d.data.set([246, 238, 222, r() ** 2 * max * 255], i) }
      cg.putImageData(d, 0, 0)
      wearG.drawImage(c, 0, 0, 512, 512)
    }
  }
  const wear = (g: Ctx) => { g.save(); g.fillStyle = g.createPattern(wearC, 'repeat')!; g.fillRect(0, 0, PW, PH); g.restore() }
  const paper = (g: Ctx, tint: string, seed: number) => {
    g.fillStyle = '#FBF7EE'
    g.fillRect(0, 0, PW, PH)
    g.globalAlpha = 0.07
    g.fillStyle = tint
    g.fillRect(0, 0, PW, PH)
    g.globalCompositeOperation = 'multiply'
    g.globalAlpha = 0.18
    g.fillStyle = g.createPattern(grainC, 'repeat')!
    g.fillRect(0, 0, PW, PH)
    g.globalCompositeOperation = 'source-over'
    g.globalAlpha = 1
    fibres(g, seed)
    // Watermark: a lighter Makey head in the paper itself, off-centre like a real one.
    g.save()
    g.globalAlpha = 0.07
    g.globalCompositeOperation = 'screen'
    g.drawImage(photo, PW * 0.62, PH * 0.12, mm(30), mm(30 * 45 / 35))
    g.restore()
  }
  // Square at the fold, rounded at the free edge.
  const clip = (g: Ctx, fold: Fold) => {
    const r = mm(R * 1000)
    g.globalCompositeOperation = 'destination-in'
    g.beginPath(); g.roundRect(0, 0, PW, PH, fold === 'top' ? [0, 0, r, r] : [r, r, 0, 0]); g.fill()
    g.globalCompositeOperation = 'source-over'
  }
  const folio = (g: Ctx, n: number, x: number, y: number, align: CanvasTextAlign = 'left') =>
    text(g, `${String(n).padStart(2, '0')} · MAKE WITH MAKEY · MAKER FAIRE KOCHI 2027`, x, y, 1.6, { weight: 700, track: 0.14, color: SOFT, align })

  // ── Covers: bookcloth, a blind-debossed gear lattice, the title in gold foil ──
  const cloth = () => {
    const [hc, hg] = canvas()
    hg.fillStyle = '#808080'; hg.fillRect(0, 0, PW, PH)
    const r = rng(3)
    // The weave: warp and weft, each thread a little uneven.
    for (let y = 0; y < PH; y += 3) { hg.fillStyle = `rgba(255,255,255,${0.16 + r() * 0.12})`; hg.fillRect(0, y, PW, 1.4) }
    for (let x = 0; x < PW; x += 3) { hg.fillStyle = `rgba(0,0,0,${0.14 + r() * 0.1})`; hg.fillRect(x, 0, 1.4, PH) }
    // Blind deboss: pressed in, no ink.
    {
      hg.strokeStyle = 'rgba(0,0,0,0.55)'
      hg.lineWidth = mm(0.5)
      for (let y = -1; y < 9; y++) for (let x = -1; x < 13; x++) {
        const cx = mm(x * 11 + (y % 2) * 5.5), cy = mm(y * 11)
        hg.beginPath(); hg.arc(cx, cy, mm(3.2), 0, 7); hg.stroke()
      }
    }
    const title = (g: Ctx, color: string) => {
      text(g, 'മേക്കർ പാസ്‌പോർട്ട്', mm(12), mm(24), 3.2, { font: '"Noto Sans Malayalam"', color })
      text(g, 'MAKER', mm(12), mm(44), 13, { font: DISPLAY, weight: 400, color, track: 0.02 })
      text(g, 'PASSPORT', mm(12), mm(60), 13, { font: DISPLAY, weight: 400, color, track: 0.02 })
      text(g, 'MAKE WITH MAKEY · MAKER FAIRE KOCHI 2027', mm(12), mm(73), 2.2, { weight: 800, color, track: 0.16 })
      // The chip glyph, as on a real e-passport.
      g.strokeStyle = color; g.lineWidth = mm(0.45)
      g.strokeRect(mm(104), mm(66), mm(10), mm(7)); g.beginPath(); g.arc(mm(109), mm(69.5), mm(1.6), 0, 7); g.stroke()
    }
    // Foil is pressed in too, and smooth: one flat level, below the cloth, no weave through it.
    title(hg, '#5a5a5a')
    const [cc, cg] = canvas()
    cg.fillStyle = '#182768'; cg.fillRect(0, 0, PW, PH)
    cg.globalAlpha = 0.25; cg.drawImage(hc, 0, 0); cg.globalAlpha = 1
    title(cg, '#D8B04A')
    clip(cg, 'top')
    // Roughness/metalness: cloth is matte, foil polished (G = roughness, B = metalness).
    const [mc, mg] = canvas()
    mg.fillStyle = 'rgb(0,235,0)'; mg.fillRect(0, 0, PW, PH)
    title(mg, 'rgb(0,95,230)')
    const nmap = tex(normals(hc, 2.2), false), rm = tex(mc, false)
    all.push(nmap, rm)
    return mat(cc, { normalMap: nmap, normalScale: new THREE.Vector2(0.8, 0.8), roughnessMap: rm, metalnessMap: rm, roughness: 1, metalness: 1 })
  }
  const cover = cloth()
  await nextTask()
  const board = new THREE.MeshStandardMaterial({ color: 0x20307A, roughness: 0.9 })
  all.push(board)

  const [bc, bg] = canvas(); paper(bg, '#C9C2B0', 77); clip(bg, 'top')
  const blank = mat(bc)
  // Endpaper, inside the cover: where a real passport asks the world to let its bearer pass.
  const [ec, eg] = canvas()
  paper(eg, '#6FCBE6', 91)
  eg.globalAlpha = 0.5; eg.fillStyle = '#7FD6EE'; eg.fillRect(0, 0, PW, PH); eg.globalAlpha = 1
  rosette(eg, mm(101), mm(62), mm(58), ['#FFFFFF', '#FFFFFF'], 0.75)
  ;['To whom it may', 'concern: let this', 'maker build, and', 'lend them a', 'soldering iron.'].forEach((l, i) =>
    text(eg, l, mm(8.4), mm(20 + i * 10.8), 8.8, { font: DISPLAY, weight: 400 }))
  text(eg, 'Make with Makey · Maker Faire Kochi 2027', mm(9), mm(77), 2.4, { weight: 700 })
  wear(eg)
  clip(eg, 'bottom')
  const endpaper = mat(ec)

  // A page redraws itself while its stamp lands (s: 0 = just struck .. 1 = settled).
  const page = (tint: string, seed: number, draw: (g: Ctx) => void, stampArt?: (g: Ctx, s: number) => void): Page => {
    const [c, g] = canvas()
    const m = mat(c)
    const stamp = stampArt && { done: false }
    paper(g, tint, seed)
    draw(g)
    wear(g)
    clip(g, 'top')
    // While the stamp lands only the stamp is redrawn, over a copy of the finished page.
    let bare: HTMLCanvasElement | undefined
    const redraw = (s: number) => {
      if (!bare) { const [bc, bg] = canvas(); bg.drawImage(c, 0, 0); bare = bc }
      g.clearRect(0, 0, PW, PH)
      g.drawImage(bare, 0, 0)
      if (stamp?.done) stampArt!(g, s)
      m.map!.needsUpdate = true
    }
    return { material: m, redraw, stamp }
  }

  // ── Data page, in a real one's order: photo left, name first, the machine-readable band across the foot ──
  const data = page('#8FD3E8', 11, (g) => {
    rosette(g, mm(84), mm(37), mm(50), ['#1FA6CF', '#DB4C86'], 0.27)
    text(g, 'MAKER PASSPORT', mm(8), mm(13.4), 4.4, { font: DISPLAY, weight: 400 })
    text(g, 'മേക്കർ പാസ്‌പോർട്ട്', mm(113.5), mm(13.4), 3.3, { font: '"Noto Sans Malayalam"', weight: 600, align: 'right' })

    // 35:45 like a real one, printed straight into the paper: no box, no ground
    g.drawImage(portrait, mm(7), mm(20), mm(28), mm(36))

    // OCR-B is a thin face; a hair of extra ink makes it read as printed
    const typed = (t: string, x: number, y: number, size: number) => {
      text(g, t, mm(x), mm(y), size, { font: MONO, weight: 400, color: '#15193A' })
      g.strokeStyle = '#15193A'; g.lineWidth = mm(0.13); g.strokeText(t, mm(x), mm(y))
    }
    const label = (t: string, x: number, y: number) => text(g, t, mm(x), mm(y), 2.15, { color: '#46508A' })
    label('Name', 41, 21.6)
    text(g, 'MAKEY', mm(40.6), mm(31.4), 9.6, { font: DISPLAY, weight: 400 })
    const rows: [string, string, number, number][] = [
      ['Nationality', 'MAKER', 41, 39.5], ['Home district', 'ERNAKULAM', 79, 39.5],
      ['Passport no.', 'MWM-27-00001', 41, 49.5], ['Valid until', '06 FEB 2027', 79, 49.5],
      ['Distinguishing marks', 'ONE BIG M', 41, 59.5],
    ]
    for (const [k, v, x, y] of rows) {
      label(k, x, y)
      typed(v, x, y + 4.2, 3.5)
    }
    label('Signature', 79, 59.5)
    sign(g, mm(79), mm(60.5))

    const lines = mrzLines({ name: 'Makey', passportNumber: 'MWM-27-00001', handle: 'makey', issued: '2026-12-01', expires: '2027-02-06' })
    g.font = `400 100px ${MONO}`
    const size = 100 * mm(105.5) / g.measureText(lines[0]!).width
    lines.forEach((l, k) => typed(l, 8, 75.4 + k * 6.2, size / PX))
    // The number, laser-perforated through the page: real holes.
    g.globalCompositeOperation = 'destination-out'
    punchNumber(g)
    g.globalCompositeOperation = 'source-over'
  })
  await nextTask()

  // ── The week pages: one layout each, one pattern each, one stamp shape each ──
  const inks = ['#8A4B12', '#B0161E', '#1D6644', '#57288A', '#145B78']
  const tints = ['#E9C98F', '#E8A9A1', '#A9CFA0', '#BFAFE0', '#9FC6DA']
  const layouts: ((g: Ctx, w: typeof WEEKS[number]) => { x: number, y: number })[] = [
    // W0: a sunburst from the bottom-left corner; the seal on the right.
    (g, w) => {
      rays(g, mm(0), PH, 90, 'rgba(138,75,18,0.16)')
      heading(g, w, mm(9), mm(16))
      return { x: 92, y: 50 }
    },
    // W1: a band of speech waveform across the middle; the title under it; the box stamp top right.
    (g, w) => {
      waveform(g, mm(44), 9, 'rgba(176,22,30,0.22)')
      heading(g, w, mm(9), mm(64))
      return { x: 96, y: 22 }
    },
    // W2: wind bands over the whole page; title top right, set right; hexagon stamp bottom left.
    (g, w) => {
      wind(g, 'rgba(29,102,68,0.2)')
      heading(g, w, PW - mm(9), mm(16), 'right')
      return { x: 30, y: 58 }
    },
    // W3: a blueprint grid with an isometric desk outline; the ticket stamp centred.
    (g, w) => {
      blueprint(g, 'rgba(87,40,138,0.2)')
      heading(g, w, mm(9), mm(16))
      return { x: 46, y: 52 }
    },
    // W4: Western Ghats contour lines from the top right; title bottom right; postal stamp left.
    (g, w) => {
      contours(g, PW * 0.95, PH * 0.05, 'rgba(20,91,120,0.22)')
      heading(g, w, PW - mm(9), mm(66), 'right')
      return { x: 32, y: 40 }
    },
  ]
  const shapes = [sealStamp, boxStamp, hexStamp, ticketStamp, postalStamp]
  const weeks = WEEKS.map((w, i) => {
    let at = { x: 0, y: 0 }
    let rubber: HTMLCanvasElement | undefined // the inked stamp, drawn once
    const tilt = [0.1, -0.08, 0.14, -0.05, 0.09][i]!
    const label = w.id === 0 ? 'WARM-UP' : 'ACCEPTED'
    const date = stampDate(w.opens).slice(0, 6)
    return page(tints[i]!, 23 + i * 7, (g) => {
      at = layouts[i]!(g, w)
      // The empty slot the stamp lands in.
      g.setLineDash([mm(0.7), mm(1.1)])
      g.strokeStyle = 'rgba(35,43,92,0.3)'
      g.lineWidth = mm(0.25)
      g.beginPath(); g.arc(mm(at.x), mm(at.y), mm(16), 0, 7); g.stroke()
      g.setLineDash([])
      folio(g, 3 + i, mm(9), PH - mm(5))
    }, (g, s) => {
      // The strike: big and faint at contact, pressing down to its final size and full ink.
      const e = 1 - (1 - s) ** 3
      g.save()
      g.translate(mm(at.x), mm(at.y))
      g.rotate(tilt)
      g.scale(1.22 - 0.22 * e, 1.22 - 0.22 * e)
      g.globalAlpha = 0.45 + 0.45 * e
      g.globalCompositeOperation = 'multiply'
      if (!rubber) {
        const [rc, rg] = canvas(mm(60), mm(60))
        rg.translate(mm(30), mm(30))
        shapes[i]!(rg, inks[i]!, `WEEK ${w.id} · ${label}`, date, 31 + i * 13)
        rubber = rc
      }
      g.drawImage(rubber, -mm(30), -mm(30))
      g.restore()
    })
  })
  await nextTask()

  // ── Plates: the page across the fold from each week, its pattern at full strength and a big numeral ──
  const patterns: ((g: Ctx, c: string) => void)[] = [
    (g, c) => rays(g, PW / 2, PH, 150, c, Math.PI),
    (g, c) => waveform(g, PH / 2, 34, c),
    wind,
    blueprint,
    (g, c) => contours(g, PW * 0.3, PH * 0.8, c),
  ]
  const plates = WEEKS.map((w, i) => {
    const [c, g] = canvas()
    paper(g, tints[i]!, 101 + i)
    g.globalAlpha = 0.3; g.fillStyle = tints[i]!; g.fillRect(0, 0, PW, PH); g.globalAlpha = 1
    patterns[i]!(g, `${inks[i]!}66`)
    text(g, String(w.id), PW / 2, mm(66), 62, { font: DISPLAY, weight: 400, color: inks[i], align: 'center' })
    wear(g)
    // The passport number is punched through the data page, so it shows mirrored on its reverse.
    if (i === 0) {
      g.save(); g.translate(0, PH); g.scale(1, -1); g.globalCompositeOperation = 'destination-out'
      punchNumber(g)
      g.restore()
    }
    clip(g, 'bottom')
    return mat(c)
  })
  return { all, cover, board, data, weeks, plates, blank, endpaper }
}

/** Guilloche: one wavy ring drawn over and over, each turned and shrunk a little, inked from one colour to the next. */
function rosette(g: Ctx, cx: number, cy: number, R: number, [from, to]: [string, string], alpha: number) {
  g.save()
  g.translate(cx, cy)
  const ink = g.createLinearGradient(-R, -R * 0.4, R, R * 0.4)
  ink.addColorStop(0.1, from); ink.addColorStop(0.9, to)
  g.strokeStyle = ink; g.lineWidth = mm(0.13); g.globalAlpha = alpha
  for (const [n, lobes, r0, wave] of [[34, 12, 1, 0.13], [26, 8, 0.56, 0.2]] as const) {
    for (let k = 0; k < n; k++) {
      const r = R * r0 * (1 - k / n * 0.62), turn = k * 0.034
      g.beginPath()
      for (let a = 0; a <= 360; a++) {
        const t = a * Math.PI / 180, q = r * (1 + wave * Math.sin(lobes * t + k * 0.16))
        g.lineTo(Math.cos(t + turn) * q, Math.sin(t + turn) * q)
      }
      g.closePath(); g.stroke()
    }
  }
  g.restore()
}

/** Makey's signature: an M and a flourish, in one stroke of a blue pen. */
function sign(g: Ctx, x: number, y: number) {
  g.save()
  g.translate(x, y); g.scale(PX * 0.8, PX * 0.8)
  g.strokeStyle = '#1B3FA8'; g.lineWidth = 0.5; g.lineCap = g.lineJoin = 'round'
  g.beginPath()
  g.moveTo(1, 6.6); g.bezierCurveTo(2.2, 4, 3.4, 0.8, 4.4, 0.6); g.bezierCurveTo(5, 0.7, 4.7, 3.6, 5.4, 4.5)
  g.bezierCurveTo(6.6, 3.6, 7.8, 0.6, 9, 0.2); g.bezierCurveTo(9.8, 0.4, 8.6, 4.6, 9.6, 5.4)
  g.bezierCurveTo(10.6, 5.8, 11.2, 3.4, 12, 3.5); g.bezierCurveTo(12.6, 3.8, 11.8, 5.2, 12.8, 5.2)
  g.bezierCurveTo(14, 5, 14.2, 3.5, 15, 3.7); g.bezierCurveTo(15.6, 4, 15, 5.2, 16, 5.1); g.bezierCurveTo(18, 4.8, 20, 3.6, 23, 3.2)
  g.bezierCurveTo(25.4, 3, 24.6, 4.8, 21, 5.8); g.bezierCurveTo(15, 7.2, 8, 7.4, 3.4, 7.9)
  g.stroke()
  g.restore()
}

// ── Page furniture ───────────────────────────────────────────────────────

function heading(g: Ctx, w: typeof WEEKS[number], x: number, y: number, align: CanvasTextAlign = 'left') {
  text(g, `WEEK ${w.id}`, x, y, 2.2, { weight: 800, track: 0.2, color: SOFT, align })
  text(g, w.title, x, y + mm(6.5), 5.2, { font: DISPLAY, weight: 400, align })
  text(g, `${w.short.toUpperCase()} · OPENS ${stampDate(w.opens).slice(0, 6)}`, x, y + mm(11.5), 1.9, { weight: 700, track: 0.14, color: SOFT, align })
}

function rays(g: Ctx, cx: number, cy: number, n: number, color: string, sweep = Math.PI / 2) {
  g.strokeStyle = color
  g.lineWidth = mm(0.18)
  for (let k = 0; k < n; k++) {
    const a = -Math.PI / 2 + (k / (n - 1) - (sweep > 2 ? 0.5 : 0)) * sweep
    // Start clear of the centre, or the lines pile up into a blot.
    g.beginPath(); g.moveTo(cx + Math.cos(a) * mm(16), cy + Math.sin(a) * mm(16)); g.lineTo(cx + Math.cos(a) * PW * 1.4, cy + Math.sin(a) * PW * 1.4); g.stroke()
  }
}

function waveform(g: Ctx, y: number, rowsN: number, color: string) {
  g.strokeStyle = color
  g.lineWidth = mm(0.5)
  const r = rng(5)
  for (let x = mm(6); x < PW - mm(6); x += mm(1.2)) {
    const env = Math.sin((x / PW) * Math.PI * 3) ** 2 * 0.7 + r() * 0.5
    const a = mm(rowsN) * env
    g.beginPath(); g.moveTo(x, y - a); g.lineTo(x, y + a); g.stroke()
  }
}

function wind(g: Ctx, color: string) {
  g.strokeStyle = color
  g.lineWidth = mm(0.2)
  for (let k = 0; k < 34; k++) {
    g.beginPath()
    for (let x = 0; x <= PW; x += 6) {
      const y = mm(4 + k * 2.6) + Math.sin(x / PW * 6.3 + k * 0.06) * mm(3) + Math.sin(x / PW * 17 + k * 0.1) * mm(0.4)
      x ? g.lineTo(x, y) : g.moveTo(x, y)
    }
    g.stroke()
  }
}

function blueprint(g: Ctx, color: string) {
  g.strokeStyle = color
  g.lineWidth = mm(0.12)
  for (let x = 0; x < PW; x += mm(5)) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, PH); g.stroke() }
  for (let y = 0; y < PH; y += mm(5)) { g.beginPath(); g.moveTo(0, y); g.lineTo(PW, y); g.stroke() }
  // An isometric desk with a little robot on it, in the same hairline.
  g.lineWidth = mm(0.3)
  const iso = (x: number, y: number, z: number): [number, number] => [mm(88 + (x - y) * 0.87), mm(60 + (x + y) * 0.5 - z)]
  const box = (x: number, y: number, z: number, a: number, b: number, c: number) => {
    const p = [[0, 0, 0], [a, 0, 0], [a, b, 0], [0, b, 0]].map(([u, v]) => [x + u!, y + v!])
    for (const zz of [z, z + c]) { g.beginPath(); p.forEach(([u, v], k) => { const [px, py] = iso(u!, v!, zz); k ? g.lineTo(px, py) : g.moveTo(px, py) }); g.closePath(); g.stroke() }
    for (const [u, v] of p) { const [ax, ay] = iso(u!, v!, z), [bx, by] = iso(u!, v!, z + c); g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke() }
  }
  box(-14, -8, 0, 28, 16, 2)
  box(-3, -3, 2, 6, 6, 7)
  box(-2, -2, 9, 4, 4, 4)
}

function contours(g: Ctx, cx: number, cy: number, color: string) {
  g.strokeStyle = color
  g.lineWidth = mm(0.22)
  for (let k = 1; k < 26; k++) {
    g.beginPath()
    for (let s = 0; s <= 120; s++) {
      const a = (s / 120) * Math.PI * 2
      // Constant wobble (not scaled with the radius), under half the spacing: contours never cross.
      const r = mm(k * 4.2) + mm(1.3) * Math.sin(a * 3 + 0.6) + mm(0.6) * Math.sin(a * 7 + 1.3)
      const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r
      s ? g.lineTo(x, y) : g.moveTo(x, y)
    }
    g.stroke()
  }
}

function punchNumber(g: Ctx) {
  for (const [k, d] of [...'00001'].entries()) perforate(g, d, mm(119), mm(20 + k * 9))
}

/** A digit punched as a grid of round holes (5 x 7). */
function perforate(g: Ctx, d: string, x: number, y: number) {
  const F: Record<string, string> = { 0: '01110100011001110101110011000101110', 1: '00100011000010000100001000010001110' }
  const bits = F[d] ?? F[0]!
  for (let r = 0; r < 7; r++) for (let c = 0; c < 5; c++) {
    if (bits[r * 5 + c] !== '1') continue
    g.beginPath(); g.arc(x - mm(2.4) + mm(c * 1.2), y + mm(r * 1.2), mm(0.32), 0, 7); g.fill()
  }
}

// ── Stamps: five rubber stamps, each its own shape. Drawn at the origin, radius ~14 mm ──

function inked(g: Ctx, color: string, seed: number, draw: (s: Ctx, c: number) => void) {
  const size = Math.ceil(mm(60))
  const [sc, s] = canvas(size, size)
  const c = size / 2
  s.strokeStyle = s.fillStyle = color
  s.textAlign = 'center'
  draw(s, c)
  // Uneven pressure: specks knocked out, one side lighter.
  const r = rng(seed)
  s.globalCompositeOperation = 'destination-out'
  for (let k = 0; k < 7000; k++) { s.globalAlpha = r() * 0.85; s.fillRect(r() * size, r() * size, 1 + r() * 2.5, 1 + r() * 2.5) }
  // A few bigger worn patches where the rubber did not meet the paper.
  for (let k = 0; k < 14; k++) { s.globalAlpha = 0.35 + r() * 0.4; s.beginPath(); s.arc(r() * size, r() * size, mm(0.4 + r() * 1.4), 0, 7); s.fill() }
  const fade = s.createLinearGradient(0, 0, size, size * 0.6)
  fade.addColorStop(0, 'rgba(0,0,0,0.5)'); fade.addColorStop(0.55, 'rgba(0,0,0,0)')
  s.globalAlpha = 1; s.fillStyle = fade; s.fillRect(0, 0, size, size)
  g.drawImage(sc, -c, -c)
}
const font = (s: Ctx, w: number, size: number) => { s.font = `${w} ${mm(size)}px ${TEXT}` }

function sealStamp(g: Ctx, ink: string, top: string, mid: string, seed: number) {
  inked(g, ink, seed, (s, c) => {
    s.lineWidth = mm(0.9); s.beginPath(); s.arc(c, c, mm(14), 0, 7); s.stroke()
    s.lineWidth = mm(0.35); s.beginPath(); s.arc(c, c, mm(10), 0, 7); s.stroke()
    font(s, 800, 2.4)
    const chars = [...top]
    chars.forEach((ch, k) => {
      const a = -Math.PI / 2 + (k - (chars.length - 1) / 2) * 0.23
      s.save(); s.translate(c + Math.cos(a) * mm(11.8), c + Math.sin(a) * mm(11.8)); s.rotate(a + Math.PI / 2); s.fillText(ch, 0, mm(0.9)); s.restore()
    })
    font(s, 900, 4.6); s.fillText(mid, c, c + mm(1.6))
  })
}
function boxStamp(g: Ctx, ink: string, top: string, mid: string, seed: number) {
  inked(g, ink, seed, (s, c) => {
    s.lineWidth = mm(0.8); s.strokeRect(c - mm(16), c - mm(9), mm(32), mm(18))
    s.lineWidth = mm(0.3); s.strokeRect(c - mm(14.6), c - mm(7.6), mm(29.2), mm(15.2))
    font(s, 800, 2.1); s.fillText(top, c, c - mm(3.6))
    font(s, 900, 5); s.fillText(mid, c, c + mm(2.6))
    font(s, 700, 1.7); s.fillText('ENTRY · KOCHI', c, c + mm(6))
  })
}
function hexStamp(g: Ctx, ink: string, top: string, mid: string, seed: number) {
  inked(g, ink, seed, (s, c) => {
    for (const [rr, lw] of [[14, 0.9], [11.4, 0.3]] as const) {
      s.lineWidth = mm(lw); s.beginPath()
      for (let k = 0; k < 6; k++) { const a = Math.PI / 6 + k * Math.PI / 3; const x = c + Math.cos(a) * mm(rr), y = c + Math.sin(a) * mm(rr); k ? s.lineTo(x, y) : s.moveTo(x, y) }
      s.closePath(); s.stroke()
    }
    font(s, 800, 1.9); s.fillText(top, c, c - mm(4.5))
    font(s, 900, 4.8); s.fillText(mid, c, c + mm(1.8))
    font(s, 700, 1.7); s.fillText('BREATHE EASY', c, c + mm(5.6))
  })
}
function ticketStamp(g: Ctx, ink: string, top: string, mid: string, seed: number) {
  inked(g, ink, seed, (s, c) => {
    const w = mm(30), h = mm(16), x = c - w / 2, y = c - h / 2, n = mm(2.2)
    s.lineWidth = mm(0.8); s.beginPath()
    s.moveTo(x, y); s.lineTo(x + w, y); s.lineTo(x + w, c - n); s.arc(x + w, c, n, -Math.PI / 2, Math.PI / 2, true)
    s.lineTo(x + w, y + h); s.lineTo(x, y + h); s.lineTo(x, c + n); s.arc(x, c, n, Math.PI / 2, -Math.PI / 2, true); s.closePath(); s.stroke()
    s.setLineDash([mm(0.8), mm(0.8)]); s.lineWidth = mm(0.3); s.beginPath(); s.moveTo(x + w * 0.72, y + mm(1.5)); s.lineTo(x + w * 0.72, y + h - mm(1.5)); s.stroke(); s.setLineDash([])
    font(s, 800, 1.9); s.fillText(top, c - w * 0.12, c - mm(3.2))
    font(s, 900, 4.8); s.fillText(mid, c - w * 0.12, c + mm(3))
    s.save(); s.translate(x + w * 0.86, c); s.rotate(-Math.PI / 2); font(s, 800, 1.8); s.fillText('ADMIT', 0, mm(0.6)); s.restore()
  })
}
function postalStamp(g: Ctx, ink: string, top: string, mid: string, seed: number) {
  inked(g, ink, seed, (s, c) => {
    // Scalloped edge.
    s.lineWidth = mm(0.8); s.beginPath()
    for (let k = 0; k <= 180; k++) { const a = (k / 180) * Math.PI * 2; const rr = mm(14) + Math.cos(a * 24) * mm(0.7); const x = c + Math.cos(a) * rr, y = c + Math.sin(a) * rr; k ? s.lineTo(x, y) : s.moveTo(x, y) }
    s.stroke()
    // Cancellation bars running out of the ring.
    s.lineWidth = mm(0.5)
    for (let k = -2; k <= 2; k++) { s.beginPath(); s.moveTo(c + mm(15), c + k * mm(2.4)); s.bezierCurveTo(c + mm(19), c + k * mm(2.4) - mm(1.2), c + mm(23), c + k * mm(2.4) + mm(1.2), c + mm(27), c + k * mm(2.4)); s.stroke() }
    font(s, 800, 1.9); s.fillText(top, c, c - mm(4.8))
    font(s, 900, 4.8); s.fillText(mid, c, c + mm(1.6))
    font(s, 700, 1.7); s.fillText('NEIGHBOURS', c, c + mm(5.4))
  })
}
