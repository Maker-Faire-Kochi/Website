<script setup lang="ts">
/**
 * The loading screen: the comic page with a bar that follows the real downloads, then the dimension shift (shift.ts).
 * Once per visit. The inline script in MwmEightBit.vue decides before the first paint (html.px-shift), so a page that
 * doesn't play it never flashes it. Skip, Esc, a scroll or a tap ends it. No flash of white: the blast is a ring.
 */
import { prepareShift, SHIFT_CUES, shift } from './shift'
import { endShift } from './useShift'
import { usePxSound } from './sound'

const cv = ref<HTMLCanvasElement>(), skip = ref<HTMLButtonElement>()
const done = ref(0), started = ref(false), on = ref(true)
const { play } = usePxSound()
const words = { comic: 'THE COMIC DIMENSION.', evil: 'EVIL MAKEY.', pixel: 'THE PIXEL DIMENSION.' }
let raf = 0, over = false
function finish() {
  if (over) return
  over = true; cancelAnimationFrame(raf); on.value = false; endShift()
}
onMounted(async () => {
  if (!document.documentElement.classList.contains('px-shift')) { finish(); return }
  document.documentElement.dataset.shift = 'run' // tells the inline script's safety timer that the page is alive
  const key = (e: KeyboardEvent) => { if (e.key === 'Escape') finish() }
  const go = () => finish()
  addEventListener('keydown', key); addEventListener('wheel', go, { passive: true, once: true }); addEventListener('touchmove', go, { passive: true, once: true }); addEventListener('resize', go, { once: true })
  onUnmounted(() => { removeEventListener('keydown', key); removeEventListener('wheel', go); removeEventListener('touchmove', go); removeEventListener('resize', go); finish() })
  const late = setTimeout(finish, 7000) // a slow line: the page matters more than its opening
  const kit = await prepareShift((n) => { done.value = n }).catch(() => null)
  clearTimeout(late)
  if (over) return
  if (!kit || !cv.value) { finish(); return }
  await nextTick()
  const film = shift(cv.value, kit, words), hold = Number(new URLSearchParams(location.search).get('at'))
  started.value = true
  if (hold) { film.frame(hold); return } // ?intro=1&at=3.4 holds one moment, for review
  let t0 = 0, cue = 0
  const tick = (now: number) => {
    t0 ||= now
    const t = (now - t0) / 1000
    while (cue < SHIFT_CUES.length && t >= SHIFT_CUES[cue]![0]) play(SHIFT_CUES[cue++]![1])
    if (t >= film.length) { finish(); return }
    film.frame(t); raf = requestAnimationFrame(tick)
  }
  raf = requestAnimationFrame(tick)
})
</script>

<template>
  <div v-if="on" class="px-intro" :class="{ 'is-on': started }" @click="finish">
    <canvas ref="cv" role="img" aria-label="Evil Makey blasts Makey out of the comic dimension and into the pixel dimension. His power fizzles there, and the page appears." />
    <div class="px-load" :hidden="started">
      <p>Make with<br>Makey</p>
      <div class="px-bar" role="progressbar" aria-label="Loading" aria-valuemin="0" aria-valuemax="100" :aria-valuenow="Math.round(done * 100)"><i v-for="n in 12" :key="n" :class="{ on: done * 12 >= n - 0.5 }" /></div>
    </div>
    <button ref="skip" type="button" class="px-btn px-intro-skip" @click.stop="finish">Skip</button>
  </div>
</template>

<style>
.px-intro { display: none; }
.px-shift .px-intro { display: block; position: fixed; inset: 0; z-index: 100; background: #3a3b9f; }
.px-shift .px-intro.is-on { background: none; }
.px-shift, .px-shift body { overflow: hidden; }
.px-intro canvas { position: absolute; inset: 0; width: 100%; height: 100%; }
.px-load { position: absolute; left: max(20px, 3.5vw); top: 9vh; color: #fff; }
.px-load[hidden] { display: none; }
.px-load p { font: 600 2rem/1.1 'Plex 8', monospace; text-transform: uppercase; }
.px-bar { display: flex; gap: 4px; width: min(300px, 70vw); margin-top: 20px; padding: 6px; background: #fff; border: 4px solid #141413; box-shadow: 5px 5px 0 #141413; }
.px-bar i { flex: 1; height: 18px; background: #cdd0f2; }
.px-bar i.on { background: #f31d23; }
.px-intro-skip { position: absolute; right: max(20px, 3.5vw); bottom: max(20px, 4vh); }
@media (max-width: 700px) { .px-load { top: 12vh; } .px-load p { font-size: 1.5rem; } }
</style>
