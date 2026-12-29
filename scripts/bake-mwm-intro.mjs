// Bakes the comic half of the dimension shift that opens /makewithmakey: Makey and Evil Makey as 3D models in the comic
// print, posed as in the "dimension-shift" reel, on a transparent ground.
//   node scripts/bake-mwm-intro.mjs <path to the campaign repository>
// Writes app/assets/img/mwm8/intro/{hero,evil}.webp (frames in a row of COLS) and intro.json (frame size, grip points).
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import sharp from 'sharp'

const REPO = path.resolve(process.argv[2] || '')
const WF = path.join(REPO, 'workflows')
if (!process.argv[2] || !fs.existsSync(path.join(WF, 'make-with-makey-8bit'))) {
  console.error('usage: node scripts/bake-mwm-intro.mjs <campaign repository>')
  process.exit(2)
}
const OUT = path.resolve('app/assets/img/mwm8/intro')
fs.mkdirSync(OUT, { recursive: true })
const W = 660, H = 520, FEET = 490, S = 98, COLS = 4
const HERO = [0.62, 0.78, 0.94, 1.1, 2.95, 3.25, 3.45, 3.6, 3.85, 5.1, 5.45, 5.52]
const EVIL = [3.1, 3.3, 3.5, 4.3, 4.6, 4.85, 5.05, 5.35, 5.6, 6.0, 6.5, 7.0]

const { launch, route } = await import(pathToFileURL(path.join(WF, 'make-with-makey/src/browser.mjs')).href)
const browser = await launch()
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 })
page.on('pageerror', e => console.error('page error:', e.message))
await route(page, { '/anim/': path.join(WF, 'makey-animations/src/'), '/px/': path.join(WF, 'make-with-makey-8bit/src/') })
await page.goto('http://mfk.local/')
const got = await page.evaluate(async ({ W, H, FEET, S, HERO, EVIL }) => {
  const THREE = await import('three')
  const m = await import('/src/makey/makeyMake.js')
  const { hermite, faceTrack, SQUEEZE } = await import('/anim/moves/common.js')
  const { dress, villain } = await import('/px/dimension/costume.js')
  villain('green')
  const K = m.KIT
  const rd = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true })
  rd.setPixelRatio(1); rd.setSize(W, H, false); rd.setClearColor(0, 0); rd.outputColorSpace = THREE.LinearSRGBColorSpace
  const tilt = 0.08, cam = new THREE.OrthographicCamera(-W / 2 / S, W / 2 / S, FEET / S, -(H - FEET) / S, 0.1, 400)
  cam.position.set(0, 100 * Math.sin(tilt), 100 * Math.cos(tilt)); cam.lookAt(0, 0, 0)
  // the reel's keys (reel.js), without its places on the stage: the page puts the two where the screen has room
  const HS = o => ({ a0: 0.15, a1: 0.15, f0: 0, f1: 0, b0: 0.1, b1: 0.1, yaw: 0, tilt: 0, gx: 0, gy: 0, bow: 0, lean: 0, crouch: 0, ry: 0.35, ...o })
  const heroAt = hermite([[0, HS({})], [0.5, HS({ a0: 2.5, b0: 0.3 })], [2.4, HS({ a0: 2.5, b0: 0.3 })], [2.8, HS({ a0: 0.4, b0: 0.2, gx: 0.5 })],
    [3.2, HS({ a0: 0.3, gx: 0.8, yaw: 0.35, ry: 0.5 })], [3.5, HS({ a0: 1.6, a1: 1.6, b0: 0.6, b1: 0.6, gx: 0.8, yaw: 0.3, lean: 0.12, ry: 0.6 })],
    [3.8, HS({ a0: 1.2, a1: 1.2, b0: 0.8, b1: 0.8, gx: 0.8, yaw: 0.3, lean: 0.06, ry: 0.6, crouch: 0.15 })], [4.8, HS({ a0: 1, a1: 1, b0: 0.9, b1: 0.9, gx: 0.8, yaw: 0.3, ry: 0.6, crouch: 0.2 })],
    [5.4, HS({ a0: 2.3, a1: 2.3, f0: 0.7, f1: 0.7, b0: 1.5, b1: 1.5, gx: 0.6, gy: -0.2, yaw: 0.2, ry: 0.55, crouch: 0.35, lean: 0.08 })],
    [8, HS({ a0: 2.3, a1: 2.3, f0: 0.7, f1: 0.7, b0: 1.5, b1: 1.5, gx: 0.6, gy: -0.2, yaw: 0.2, ry: 0.55, crouch: 0.35, lean: 0.08 })]])
  const face = faceTrack([[0, 'happy'], [0.5, 'joy'], [2.4, 'joy'], [2.8, 'curious'], [3.35, 'curious'], [3.45, 'surprised'], [4.6, 'surprised'], [5, 'worried'], [8, 'worried']],
    { happy: K.LIDS.happy, joy: K.LIDS.joy, curious: K.LIDS.curious, surprised: K.LIDS.surprised, worried: K.LIDS.worried, squeeze: SQUEEZE }, [])
  const VS = o => ({ a0: 0.25, a1: 0.25, f0: 0, f1: 0, b0: 0.15, b1: 0.15, tilt: 0, bow: 0, cape: 0.25, ry: -0.45, glow: 0.6, ...o })
  const villAt = hermite([[0, VS({})], [4.3, VS({})], [4.6, VS({ tilt: -0.1 })], [5.05, VS({ a0: 1.45, f0: 0.35, b0: 0.05, tilt: -0.05, glow: 1, cape: 0.4 })],
    [5.6, VS({ a0: 1.5, f0: 0.35, b0: 0.05, a1: 2.6, b1: 0.3, tilt: -0.22, glow: 1, cape: 0.8 })], [6.75, VS({ a0: 1.55, f0: 0.35, b0: 0, a1: 2.7, b1: 0.25, tilt: -0.25, glow: 1, cape: 1.1 })],
    [7, VS({ a0: 1.7, f0: 0.3, b0: 0, a1: 2.4, b1: 0.3, tilt: -0.1, bow: -0.08, glow: 1, cape: 1.2 })], [8, VS({ a0: 1.7, f0: 0.3, a1: 2.4, b1: 0.3, glow: 1, cape: 1.2 })]])
  const shot = (g) => { const s = new THREE.Scene(); s.add(g); rd.render(s, cam); return rd.domElement.toDataURL('image/png') }
  const hero = HERO.map((t) => { const p = heroAt(t)
    const g = m.buildMakeyMake({ style: 'comic', dot: 9, liveLegs: true, face: face(t), gaze: [p.gx, p.gy], crouch: Math.max(0, p.crouch),
      arms: [{ raise: p.a0 + (t > 0.5 && t < 2.5 ? 0.35 * Math.sin((t - 0.5) * 11) : 0), forward: p.f0, bend: p.b0 }, { raise: p.a1, forward: p.f1, bend: p.b1 }],
      headYaw: p.yaw, headTilt: p.tilt, bow: p.bow, sway: t > 5.5 ? 0.04 : 0, lean: p.lean })
    g.rotation.y = p.ry; return shot(g) })
  const grip = []
  const evil = EVIL.map((t) => { const p = villAt(t), step = t < 4.3 ? Math.abs(Math.sin((t - 3) * 7)) * 0.12 : 0
    const g = m.buildMakeyMake({ style: 'comic', dot: 9, liveLegs: true, face: 'neutral', arms: [{ raise: p.a0, forward: p.f0, bend: p.b0 }, { raise: p.a1, forward: p.f1, bend: p.b1 }], headTilt: p.tilt, bow: p.bow, jump: step })
    dress(g, { THREE, K, style: 'comic', t, glow: p.glow, cape: p.cape }); g.rotation.y = p.ry
    const u = shot(g); g.updateMatrixWorld(true); const gr = []; g.traverse(o => o.name === 'grip' && gr.push(o))
    const v = gr[0].localToWorld(new THREE.Vector3(0, -0.25, 0)).project(cam); grip.push([Math.round((v.x + 1) / 2 * W), Math.round((1 - v.y) / 2 * H)]); return u })
  return { hero, evil, grip }
}, { W, H, FEET, S, HERO, EVIL })
await Promise.race([browser.close(), new Promise(ok => setTimeout(ok, 4000))])
for (const who of ['hero', 'evil']) {
  const rows = Math.ceil(got[who].length / COLS)
  const file = path.join(OUT, `${who}.webp`)
  await sharp({ create: { width: W * COLS, height: H * rows, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite(got[who].map((u, i) => ({ input: Buffer.from(u.split(',')[1], 'base64'), left: (i % COLS) * W, top: Math.floor(i / COLS) * H })))
    .webp({ quality: 62, alphaQuality: 80, effort: 6 }).toFile(file)
  console.log(who, Math.round(fs.statSync(file).size / 1024) + ' KB')
}
fs.writeFileSync(path.join(OUT, 'intro.json'), JSON.stringify({ w: W, h: H, feet: FEET, cols: COLS, grip: got.grip }) + '\n')
process.exit(0)
