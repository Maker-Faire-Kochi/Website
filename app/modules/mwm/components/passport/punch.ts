import { soundContext, noiseBuffer } from '~/composables/usePanelSound'

/** One punch (passport-stamp.css `pp-punch`) and where in it the die strikes. */
export const PUNCH_MS = 650
export const IMPACT_MS = 390
/** Next punch starts as the last one lifts away: one hand, never two in the air. */
export const PUNCH_GAP = 560

/** A small stable hash, so a stamp's angle and ink are the same on server and client. */
export function seed(text: string): number {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619)
  return (h >>> 0) / 4294967296
}

/** Per-stamp look: a slight angle (-7..+7deg), where the noise falls, which side bit harder. */
export function stampVars(id: string) {
  const a = seed(id), b = seed(`${id}:m`), c = seed(`${id}:p`)
  return {
    '--pp-rot': `${(a * 14 - 7).toFixed(1)}deg`,
    '--pp-mask-pos': `${Math.round(b * 120)}px ${Math.round(c * 120)}px`,
    '--pp-press': `${Math.round(c * 360)}deg`,
  }
}

/** An element's layout box in page space, from the offset chain: transforms (a book mid-turn, a jolting slot) do not move it. */
function layoutBox(el: HTMLElement) {
  let x = 0, y = 0
  for (let e: HTMLElement | null = el; e; e = e.offsetParent as HTMLElement | null) {
    x += e.offsetLeft + (e === el ? 0 : e.clientLeft)
    y += e.offsetTop + (e === el ? 0 : e.clientTop)
  }
  return { cx: x + el.offsetWidth / 2, cy: y + el.offsetHeight / 2 }
}

/**
 * Point each punching tool at its colour on the pad: sets --pp-pad-x/y on the
 * tool's positioned box (`origin`, centred on the stamp, where the die lands)
 * to the offset to the felt's centre. Measured in layout space, so it holds
 * while the book is still tilted or turning.
 */
export function aimAtPad(pad: Element | null, stamps: { origin: HTMLElement, ink: 'blue' | 'red' }[]) {
  if (!(pad instanceof HTMLElement)) return
  for (const { origin, ink } of stamps) {
    const felt = pad.querySelector<HTMLElement>(`[data-ink='${ink}']`) ?? pad
    const f = layoutBox(felt)
    const o = layoutBox(origin)
    origin.style.setProperty('--pp-pad-x', `${Math.round(f.cx - o.cx)}px`)
    origin.style.setProperty('--pp-pad-y', `${Math.round(f.cy - o.cy)}px`)
  }
}

/**
 * A short thunk at each impact (ms from now): a falling sine knock under a
 * slap of noise. Only through soundContext(): silent while the site's sound
 * switch is off or before the visitor has interacted with the page.
 */
export function thunkAt(delays: number[]) {
  const ac = soundContext()
  const noise = noiseBuffer()
  if (!ac) return
  for (const ms of delays) {
    const t = ac.currentTime + ms / 1000
    const o = ac.createOscillator()
    o.type = 'sine'
    o.frequency.setValueAtTime(190, t)
    o.frequency.exponentialRampToValueAtTime(55, t + 0.09)
    const g = ac.createGain()
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(0.32, t + 0.004)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.14)
    o.connect(g).connect(ac.destination)
    o.start(t)
    o.stop(t + 0.16)
    if (!noise) continue
    const src = ac.createBufferSource()
    src.buffer = noise
    const band = ac.createBiquadFilter()
    band.type = 'bandpass'
    band.frequency.value = 1400
    band.Q.value = 0.9
    const ng = ac.createGain()
    ng.gain.setValueAtTime(0.16, t)
    ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.035)
    src.connect(band).connect(ng).connect(ac.destination)
    src.start(t)
    src.stop(t + 0.05)
  }
}
