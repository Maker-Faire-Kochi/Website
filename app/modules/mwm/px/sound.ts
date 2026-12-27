/**
 * The 8-bit world's sounds, made the way an old console made them (two pulse waves, a stepped triangle, a noise register;
 * 16 volume levels, changes 60 times a second). The voices are the campaign's own (make-with-makey-8bit/src/chip.mjs).
 * Off until the visitor turns them on; `play()` does nothing while they are off.
 */
type Wave = 'p12' | 'p25' | 'p50' | 'tri' | 'noise'
type Voice = [start: number, len: number, from: number, to: number, wave: Wave, vol: number, end: number]
const run = (notes: number[], step: number, len: number, wave: Wave, vol: number, end = 0.2): Voice[] => notes.map((m, i) => [i * step, len, m, m, wave, vol, end])
const SOUNDS = {
  step: [[0, 0.035, 58, 46, 'tri', 0.7, 0.2], [0, 0.025, 96, 96, 'noise', 0.16, 0]],
  land: [[0, 0.11, 55, 31, 'tri', 0.9, 0.2], [0, 0.07, 84, 72, 'noise', 0.35, 0]],
  hop: [[0, 0.16, 62, 86, 'p25', 0.35, 0.3]],
  blip: [[0, 0.05, 81, 81, 'p50', 0.32, 0.5]],
  build: run([62, 64, 66, 69, 71, 74, 76, 78, 81, 83], 0.06, 0.045, 'p25', 0.28),
  pip: run([86, 93], 0.05, 0.06, 'p25', 0.28),
  coin: [[0, 0.07, 83, 83, 'p50', 0.34, 0.8], [0.07, 0.34, 88, 88, 'p50', 0.34, 0]],
  drop: [[0, 0.16, 90, 60, 'p25', 0.3, 0.5], [0.16, 0.08, 50, 34, 'tri', 0.8, 0.2]],
  select: run([74, 81], 0.06, 0.06, 'p50', 0.3),
  ready: [...run([74, 78, 81, 86], 0.09, 0.09, 'p25', 0.3, 0.6), [0.36, 0.5, 90, 90, 'p25', 0.3, 0], [0.36, 0.5, 62, 62, 'tri', 0.7, 0.1]],
  zap: [[0, 0.03, 100, 94, 'noise', 0.2, 0.4], [0.03, 0.03, 98, 86, 'p12', 0.14, 0]],
  glitch: [[0, 0.05, 90, 52, 'p12', 0.32, 0.8], [0.05, 0.04, 70, 97, 'p50', 0.26, 0.8], [0.1, 0.06, 88, 60, 'noise', 0.3, 0.5], [0.17, 0.05, 61, 85, 'p12', 0.3, 0.5], [0.23, 0.1, 95, 40, 'p25', 0.28, 0]],
  fizzle: [[0, 0.12, 74, 62, 'p50', 0.3, 0.7], [0.14, 0.24, 60, 41, 'p50', 0.3, 0], [0.14, 0.2, 80, 64, 'noise', 0.18, 0]],
  sweep: [[0, 0.5, 50, 92, 'noise', 0.32, 0.4], [0, 0.5, 45, 81, 'p12', 0.16, 0.6]],
} satisfies Record<string, Voice[]>
export type SoundName = keyof typeof SOUNDS

const KEY = 'mwm-8bit-sound'
const on = ref(false)
let ctx: AudioContext | null = null
const buffers = new Map<SoundName, AudioBuffer>()
const hz = (m: number) => 440 * 2 ** ((m - 69) / 12)

function render(name: SoundName, ac: AudioContext) {
  const SR = ac.sampleRate, voices = SOUNDS[name] as Voice[], N = Math.ceil(Math.max(...voices.map(v => v[0] + v[1])) * SR) + 64
  const out = ac.createBuffer(1, N, SR), buf = out.getChannelData(0), duty = { p12: 0.125, p25: 0.25, p50: 0.5 } as Record<string, number>
  for (const [start, len, from, to, wave, vol, end] of voices) {
    const n = Math.round(len * SR), i0 = Math.round(start * SR)
    let ph = 0, reg = 1, bit = 1
    for (let k = 0; k < n && i0 + k < N; k++) {
      const q = Math.min(1, Math.floor((k / SR) * 60) / Math.max(1, len * 60 - 1)), level = Math.round((1 + (end - 1) * q) * vol * 15 / 0.9) / 15, f = hz(from + (to - from) * q)
      let s = 0
      for (let o = 0; o < 4; o++) {
        ph += (wave === 'noise' ? f * 8 : f) / SR / 4
        if (ph >= 1) { ph %= 1; if (wave === 'noise') { const x = (reg ^ (reg >> 1)) & 1; reg = (reg >> 1) | (x << 14); bit = reg & 1 ? 1 : -1 } }
        s += wave === 'noise' ? bit : wave === 'tri' ? Math.round((1 - 4 * Math.abs(ph - 0.5)) * 7.5) / 7.5 : ph < duty[wave]! ? 1 : -1
      }
      buf[i0 + k]! += (s / 4) * level * Math.min(1, (n - k) / 48)
    }
  }
  return out
}
function play(name: SoundName, vol = 0.35) {
  if (!on.value || !ctx || ctx.state !== 'running') return
  if (!buffers.has(name)) buffers.set(name, render(name, ctx))
  const s = ctx.createBufferSource(), g = ctx.createGain()
  s.buffer = buffers.get(name)!; g.gain.value = vol
  s.connect(g).connect(ctx.destination); s.start()
}
async function toggle() {
  on.value = !on.value
  try { localStorage.setItem(KEY, on.value ? '1' : '0') } catch { /* private window */ }
  if (!on.value) return
  ctx ??= new AudioContext()
  await ctx.resume()
  play('coin')
}
/** `on` is false on the server and until the visitor presses the Sound button (or did on an earlier visit, once they touch the page). */
export function usePxSound() {
  onMounted(() => {
    let stored = false
    try { stored = localStorage.getItem(KEY) === '1' } catch { /* private window */ }
    if (!stored || on.value) return
    on.value = true
    addEventListener('pointerdown', () => { ctx ??= new AudioContext(); void ctx.resume() }, { once: true })
  })
  return { on, toggle, play }
}
