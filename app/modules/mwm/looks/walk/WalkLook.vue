<script setup lang="ts">
/**
 * "One long walk": a side-scroller. The page scrolls down as usual and that walks Makey to the right along one unbroken
 * landscape, dawn to night (world.ts). The words are HTML on a track that moves sideways in whole cells with the world.
 * Panels, anchors and phone/desktop differences are in plan.ts. If a screen is too short for the boards (or there is no
 * script), the page falls back to a plain column (`flat`), so no text is ever cut off.
 */
import logo from '~/assets/img/mwm/logo.png'
import { useLandingContent } from '../../px/content'
import { useWeeks } from '../../px/useWeeks'
import { replayShift } from '../../px/useShift'
import { usePxSound } from '../../px/sound'
import PxStage from '../../px/PxStage.vue'
import { fitWord, vFitWord } from '../../px/fitWord'
import PxArt from '../../px/PxArt.vue'
import PxMakey from '../../px/PxMakey.vue'
import PxRich from '../../px/PxRich.vue'
import PxToggles from '../../px/PxToggles.vue'
import type { ArtName } from '../../px/art'
import type { PieceName } from '../../px/kit'
import type { Dir, Motion } from '../../px/kit'
import { back, CABLE, cam, front, type Stand } from './world'
import { BASE, FEET_UP, PLAN, STARTS, TALL, TOTAL } from './plan'
import './walk.css'

type Art = ArtName | PieceName
const c = useLandingContent()
const { weeks, latest, now, briefCta, next } = useWeeks()
const { play } = usePxSound()
const { state } = useMotion()
/** Only weeks that are already public have a drawing of their own; a later one gets the plain bulb. */
const weekArt = (w: { id: number }): Art => (['LED', 'Microphone', 'Air-monitor'] as Art[])[w.id] ?? 'Light-bulb'
const current = computed(() => latest.value.id)
const others = computed(() => weeks.value.filter(w => w.id !== current.value))
/** He stands on the box beside this week's crate and holds its lid: the next box, or the one before it in the last week. */
const beside = computed(() => current.value < 4 ? current.value + 1 : current.value - 1)
const place = (id: string) => c.value.where.places.find(p => p.id === id)!

const root = ref<HTMLElement>(), road = ref<HTMLElement>(), stage = ref<HTMLElement>(), track = ref<HTMLElement>(), menu = ref<HTMLDialogElement>(), bar = ref<HTMLElement>()
const under = ref<{ redraw: () => void }>(), over = ref<{ redraw: () => void }>()
const spot = ref('')
const flat = ref(false), land = ref({ x: 0, up: FEET_UP, k: 1 })
const anchors = PLAN.map((p, i) => ({ id: p.id, style: `--d:${STARTS.d[i]};--m:${STARTS.m[i]}` }))

let tall = false, H = 1, W = 1, u = 5, top0 = 0, lastX = 0, idle: ReturnType<typeof setTimeout> | undefined, raf = 0, glide = 0, touching = false, away = 1
const N = () => TOTAL[cam.set]
const target = (panel: number) => top0 + Math.round(panel * H)

function follow() {
  raf = 0
  if (flat.value || !track.value) return
  cam.p = Math.max(0, Math.min(N() - 1, (scrollY - top0) / H))
  if (state.value === 'reduced') cam.p = Math.round(cam.p) // no sideways movement: it cuts from board to board
  const x = Math.round(cam.p * cam.pw), dx = x - lastX
  cam.x = x
  if (dx) { cam.dir = dx > 0 ? 1 : -1; cam.moving = true; cam.fast = Math.abs(dx) > 7; clearTimeout(idle); idle = setTimeout(rest, 140) }
  lastX = x
  track.value.style.transform = `translate3d(${-x * u}px,0,0)`
  under.value?.redraw(); over.value?.redraw()
}
/** Where the visitor is: a stop, and how far to the next one. Kept so a new window width can put them back. */
let mark = { i: 0, f: 0 }, width = 0
const stops = () => [0, ...[...root.value!.querySelectorAll('.wk-anchor, #faq, .wk-end')].map(e => e.getBoundingClientRect().top + scrollY), document.documentElement.scrollHeight]
function note() {
  const s = stops(), i = Math.max(0, s.findLastIndex(t => t <= scrollY + 1))
  mark = { i, f: (scrollY - s[i]!) / Math.max(1, (s[i + 1] ?? s[i]!) - s[i]!) }
}
/** The bar floats over the walk's sky; over the column, the questions and the footer it needs a ground. */
const solid = () => bar.value?.classList.toggle('solid', flat.value ? scrollY > 4 : road.value!.getBoundingClientRect().bottom < bar.value.offsetHeight)
const onScroll = () => { if (innerWidth === width) note(); solid(); raf ||= requestAnimationFrame(follow) }
/** A phone's address bar also fires resize: only a new width moves the visitor. */
function onResize() {
  const moved = innerWidth !== width, was = mark
  // an address bar leaves one step of the walk as it was: the plain column has nothing to redo then
  if (!moved && flat.value && parseFloat(getComputedStyle(road.value!, '::before').height) === H) return
  measure()
  if (!moved) return
  nextTick(() => {
    const s = stops()
    let top = s[was.i]! + was.f * ((s[was.i + 1] ?? s[was.i]!) - s[was.i]!)
    // the Faire is the last board: a second screen of it on one width must not land half on the questions on another
    if (!flat.value && was.i === PLAN.length) top = Math.min(top, s[was.i + 1]! - stage.value!.clientHeight)
    halt(); scrollTo({ top, behavior: 'instant' })
    width = innerWidth; mark = was; solid(); follow()
  })
}

/** He never stops between two boards: when the scrolling stops, he walks on (or back) to the next one. */
function rest() {
  cam.moving = false
  over.value?.redraw()
  if (glide || touching || state.value !== 'running' || flat.value) return
  const p = (scrollY - top0) / H, off = Math.abs(p - Math.round(p))
  if (p <= 0 || p >= N() - 1 || off < 0.004) { if (off < 0.004 && away) { away = 0; play('blip', 0.2) } return }
  away = 1
  const from = scrollY, to = target(cam.dir > 0 ? Math.ceil(p) : Math.floor(p)), ms = 300 + 900 * Math.abs(to - from) / H, t0 = performance.now()
  const go = (t: number) => { const k = Math.min(1, (t - t0) / ms); scrollTo(0, from + (to - from) * (1 - (1 - k) ** 1.6)); glide = k < 1 ? requestAnimationFrame(go) : 0 }
  glide = requestAnimationFrame(go)
}
const halt = () => { cancelAnimationFrame(glide); glide = 0 }
/** The station a deep link asked for: held while the page still changes its size, until the visitor moves. */
let pin = ''
const toPin = () => { if (pin) { halt(); document.getElementById(pin)?.scrollIntoView() } }
const free = () => { pin = ''; halt() }
const down = () => { touching = true; free() }
const up = () => { touching = false; clearTimeout(idle); idle = setTimeout(rest, 160) }

function measure() {
  if (!root.value || !road.value || !stage.value || !track.value) return
  flat.value = false; root.value.classList.remove('flat')
  u = parseFloat(getComputedStyle(root.value).getPropertyValue('--u')) || 5
  W = stage.value.clientWidth
  const S = stage.value.clientHeight // what is visible; H is one step of the walk
  H = parseFloat(getComputedStyle(road.value, '::before').height) || S
  cam.set = matchMedia('(min-width: 1100px)').matches ? 'd' : 'm'
  cam.pw = Math.ceil(W / u)
  root.value.style.setProperty('--pw', cam.pw * u + 'px'); track.value.style.transform = 'none'
  track.value.querySelectorAll<HTMLElement>('.crate h3').forEach(fitWord)
  top0 = road.value.getBoundingClientRect().top + scrollY
  const t = track.value.getBoundingClientRect(), wide = cam.set === 'd'
  /** A box in cells: x along the track, rows from the top of the stage. */
  const box = (e: Element) => { const r = e.getBoundingClientRect(); return { l: (r.left - t.left) / u, r: (r.right - t.left) / u, t: (r.top - t.top) / u, b: (r.bottom - t.top) / u } }
  const words = [...track.value.querySelectorAll('[data-words]')].map(box).filter(b => b.r > b.l), rows = S / u
  // the river's far bank lies right under the words of its two panels; on wide screens the buildings stand on it
  root.value.style.removeProperty('--shore')
  const shore = [...track.value.querySelectorAll('[data-shore]')].map(e => box(e).b)
  const low = Math.max(...shore)
  cam.bank = Math.max(40, Math.floor(rows - low) + (wide ? 3 : -5))
  root.value.style.setProperty('--shore', Math.floor(low * u) + 'px')
  let tight = cam.bank < 44
  const stands: Stand[] = []
  for (const e of track.value.querySelectorAll<HTMLElement>('[data-stand]')) {
    if (!e.getClientRects().length && getComputedStyle(e).display === 'none') continue
    const at = box(e), i = Math.floor(at.l / cam.pw), d = e.dataset, dir = ((wide ? d.dir : d.dirM) ?? d.dir) as Dir
    // the words over his head say how large he may be
    const room = (k: number) => at.t - Math.max(6, ...words.filter(b => b.t < at.t - 4 && b.r > at.l - 22 * k && b.l < at.l + 22 * k).map(b => b.b)) >= TALL * k
    const k = room(1) ? Number((wide ? d.k : d.kM) ?? 1) === 2 && room(2) ? 2 : 1 : 0
    if (k < 1) tight = true
    const tied = d.to ? track.value.querySelector(d.to) : null, end = tied ? box(tied) : null
    stands[i] = { x: Math.round(at.l - i * cam.pw), up: Math.round(rows - at.t), k: Math.max(1, k), m: d.stand as Motion, d: dir, hold: d.hold, ax: end ? Math.round((d.hold === 'cable' || end.l > at.l ? end.r : end.r) - i * cam.pw) : 0, ay: end ? Math.round(rows - end.t) - (d.hold === 'cable' ? CABLE : 0) : 0 }
    if (d.hold === 'lid' && end && end.l > at.l) stands[i]!.ax = Math.round(end.l - i * cam.pw)
  }
  cam.stands = stands
  // nothing may stick out of its panel, or hang below the grass
  tight ||= [...track.value.querySelectorAll<HTMLElement>('[data-fit]')].some((e) => { const b = box(e), i = Math.floor((b.l + b.r) / 2 / cam.pw), n = Number(e.dataset.fit) || 1; return b.b > rows - BASE + 1.5 || b.l < i * cam.pw - 1 || b.r > (i + n) * cam.pw + 1 || e.scrollWidth > e.clientWidth + 2 * u })
  // judged with the address bar showing, so the page does not change shape as the bar comes and goes
  if (Math.abs(S - H) < 2 || innerWidth !== width) tall = H < 560 || tight
  if (tall) { flat.value = true; root.value.classList.add('flat'); track.value.style.transform = '' }
  const s0 = stands[0]
  cam.p = 0; if (s0) land.value = { x: s0.x * u, up: s0.up, k: s0.k }
  nextTick(() => { // anchors follow the sections in the plain column
    for (const a of road.value!.querySelectorAll<HTMLElement>('.wk-anchor')) { const s = flat.value ? track.value!.querySelector<HTMLElement>(`[data-stop="${a.id}"]`) : null; a.style.top = s ? s.offsetTop + 'px' : '' }
    toPin()
    follow()
  })
}
/** Tab to something further along: the walk goes there. */
function onFocus(e: FocusEvent) {
  if (flat.value) return
  const r = (e.target as HTMLElement).getBoundingClientRect(), t = track.value!.getBoundingClientRect()
  const panel = Math.floor((r.left + r.width / 2 - t.left) / (cam.pw * u))
  if (Math.abs(target(panel) - scrollY) > 2) { halt(); scrollTo(0, target(panel)) }
}
const go = (e: MouseEvent) => { if ((e.target as HTMLElement).closest('a')) menu.value?.close() }
function here() {
  const p = flat.value ? -1 : cam.p + 0.5
  const faq = document.getElementById('faq')!.getBoundingClientRect().top < innerHeight / 2
  spot.value = faq ? 'faq' : PLAN[PLAN.findLastIndex((_, i) => p >= STARTS[cam.set][i]!)]?.id ?? ''
  menu.value?.showModal()
}

let ro: ResizeObserver | undefined, gone = false
onUnmounted(() => {
  gone = true; ro?.disconnect(); halt(); clearTimeout(idle); cancelAnimationFrame(raf)
  removeEventListener('scroll', onScroll); removeEventListener('wheel', free); removeEventListener('keydown', free); removeEventListener('pointerdown', free); removeEventListener('touchstart', down); removeEventListener('touchend', up); removeEventListener('touchcancel', up); removeEventListener('resize', onResize); removeEventListener('px-landed', follow)
})
onMounted(async () => {
  await Promise.all(['500 16px "Plex 8"', '600 16px "Plex 8"', '20px "Jersey 10"'].map(f => document.fonts.load(f))).catch(() => {}) // measured with the real faces
  if (gone) return
  pin = location.hash.slice(1) // a deep link was resolved before the panels had their size
  measure()
  width = innerWidth
  // the boards grow when their art and the week cards arrive: measure again, once per frame
  let due = 0
  ro = new ResizeObserver(() => { due ||= requestAnimationFrame(() => { due = 0; if (!gone) measure() }) })
  for (const b of root.value!.querySelectorAll('[data-fit]')) ro.observe(b)
  const o = { passive: true } as const
  addEventListener('scroll', onScroll, o); addEventListener('wheel', free, o); addEventListener('keydown', free); addEventListener('pointerdown', free); addEventListener('touchstart', down, o); addEventListener('touchend', up, o); addEventListener('touchcancel', up, o); addEventListener('resize', onResize)
  addEventListener('px-landed', follow)
})
watch(() => weeks.value.map(w => w.title + w.summary).join(), () => nextTick(measure))
</script>

<template>
  <div ref="root" class="walk" :class="{ flat }" :style="`--nd:${TOTAL.d};--nm:${TOTAL.m}`">
    <header ref="bar" class="wk-bar">
      <a href="#hero" class="wk-logo" aria-label="Maker Faire Kochi, to the start"><img :src="logo" alt="Maker Faire Kochi"></a>
      <div class="wk-tools">
        <PxToggles button-class="wk-soft wk-wide" />
        <a class="wk-key wk-wide" :href="c.submit.href">{{ c.submit.label }}</a>
        <button type="button" class="wk-key" aria-haspopup="dialog" @click="here">Index</button>
        <a class="wk-key is-reg" :href="c.cta.href">{{ c.cta.label }}</a>
      </div>
    </header>

    <dialog ref="menu" class="wk-menu" aria-label="Index" @click="go">
      <div class="wk-menu-in">
        <ol>
          <li v-for="s in c.index" :key="s.id"><a :href="'#' + s.id" :aria-current="s.id === spot ? 'true' : undefined"><b class="px-head">{{ s.title }}</b><span>{{ s.note }}</span></a></li>
        </ol>
        <div class="wk-menu-do">
          <ul><li v-for="[label, href] in [[c.submit.label, c.submit.href], ...c.end.groups[0]!.links.slice(1), ...c.end.groups[1]!.links.slice(0, 2)]" :key="href"><a :href="href">{{ label }}</a></li></ul>
          <div class="wk-menu-keys"><PxToggles button-class="wk-soft" /><button type="button" class="wk-key" @click="menu?.close()">Close</button></div>
          <a class="px-btn is-red" :href="c.cta.href">{{ c.cta.label }}</a>
        </div>
      </div>
    </dialog>

    <main>
      <div ref="road" class="wk-road">
        <span v-for="a in anchors" :id="a.id" :key="a.id" class="wk-anchor" :style="a.style" />
        <div ref="stage" class="wk-stage">
          <PxStage ref="under" class="wk-under" :scene="back" />
          <div ref="track" class="wk-track" @focusin="onFocus">
            <!-- dawn: the start -->
            <section data-stop="hero" aria-labelledby="wk-hero">
              <div class="pan wk-hero"><div data-fit>
                <h1 data-words id="wk-hero" class="px-head px-out" :aria-label="c.hero.title"><span aria-hidden="true">Make with</span><br aria-hidden="true"><span class="y" aria-hidden="true">Makey</span></h1>
                <p class="wk-claim px-head px-out" data-words>{{ c.hero.lead }}</p>
                <p class="wk-lead" data-words>{{ c.hero.text }}</p>
                <div class="wk-act">
                  <dl class="px-board wk-dates" data-words><div><dt>{{ c.hero.title }}</dt><dd class="px-head">{{ c.span }}</dd></div><div><dt>Maker Faire Kochi</dt><dd class="px-head">{{ c.faire.when }}</dd></div></dl>
                  <a class="px-btn is-red" data-words :href="c.cta.href">{{ c.cta.label }}</a>
                </div>
                <p class="wk-now" data-words>{{ now.lead }} <a :href="now.href">{{ now.text }}</a></p>
              </div><i data-stand="Wave" data-dir="Front-left" data-k="2" data-k-m="2" /></div>
            </section>

            <!-- morning: the prize stall -->
            <section data-stop="rewards" aria-labelledby="wk-rewards">
              <div class="pan wk-stall">
                <h2 id="wk-rewards" class="px-head px-out" data-words data-fit><PxRich :text="c.rewards.title" /></h2>
                <div class="stall" data-fit><ol data-words><li v-for="r in c.rewards.items" :key="r.name"><PxArt :name="r.art as Art" /><p><b>{{ r.name }}</b><br>{{ r.count }}</p></li></ol></div>
                <i data-stand="Hooray" data-dir="Front-right" data-dir-m="Front-left" data-k="1" data-k-m="2" />
              </div>
              <div class="pan wk-pico">
                <div data-words data-fit><p class="wk-tag">{{ c.rewards.top.label }}</p><p class="px-head px-out">{{ c.rewards.top.text }}</p><p class="wk-lead">{{ c.rewards.claim }}</p></div>
                <div class="slab" data-fit><i data-stand="Point" data-dir="Front-left" data-dir-m="Front-right" data-hold="cable" data-to=".wk-pico .px-art" /><PxArt :name="c.rewards.top.art as Art" :label="c.rewards.top.alt" /></div>
              </div>
            </section>

            <!-- the five weeks: this week's crate is open -->
            <section data-stop="challenges" aria-labelledby="wk-weeks">
              <div class="pan join wk-weeks">
                <div class="sub">
                  <div class="wk-top" data-words data-fit><h2 id="wk-weeks" class="px-head px-out">{{ c.challenges.title }}</h2><p class="wk-lead">{{ c.challenges.lead }} <span class="wk-next">{{ next[0] }}<b>{{ next[1] }}</b></span></p></div>
                  <article class="crate is-now" :class="{ later: latest.id > 2 }" data-fit :style="{ order: latest.id }">
                    <div class="slip"><PxArt :name="weekArt(latest)" /><p class="wk-tag">Week {{ latest.id }}<template v-if="latest.id === 0"> · {{ latest.short }}</template></p><p class="day">{{ latest.day }}</p><h3 v-fit-word class="px-head"><a :href="latest.href">{{ latest.title }}</a></h3><p v-if="latest.summary" class="sum">{{ latest.summary }}</p><a class="px-btn" :href="briefCta.href">{{ briefCta.label }}</a></div>
                    <i class="only-m" data-stand="Press" data-dir="Front-right" data-hold="lid" data-to=".crate.is-now .hinge" data-k-m="2" /><i class="hinge" />
                  </article>
                </div>
                <div class="sub wk-rest"><div class="pile" :class="{ full: others.filter(w => w.open).length > 2 }">
                  <article v-for="w in others" :key="w.id" class="crate" data-fit :class="{ sealed: !w.open, warm: w.id === 0 }" :style="{ order: w.id }">
                    <div class="slip"><template v-if="w.open"><PxArt :name="weekArt(w)" /></template><p class="wk-tag">Week {{ w.id }}<template v-if="w.id === 0"> · {{ w.short }}</template></p><h3 v-fit-word class="px-head"><a v-if="w.open" :href="w.href">{{ w.title }}</a><template v-else>{{ w.title }}</template></h3><p class="day">{{ w.day }}</p><p v-if="w.summary" class="sum">{{ w.summary }}</p></div>
                    <i v-if="w.id === beside" class="only-d" data-stand="Press" :data-dir="beside > current ? 'Front-left' : 'Front-right'" data-hold="lid" data-to=".crate.is-now .hinge" />
                  </article>
                  <i class="only-m on-pile" data-stand="Sit" data-dir="Front-right" />
                </div></div>
              </div>
            </section>

            <!-- noon: four steps, a bench and an answer -->
            <section data-stop="how" aria-labelledby="wk-how">
              <div class="pan wk-how">
                <div data-words data-fit><h2 id="wk-how" class="px-head px-out">{{ c.how.title }}</h2><p class="wk-lead">{{ c.how.lead }}</p></div>
                <div class="px-board wk-posts wk-two" data-words data-fit><div v-for="n in [0, 1]" :key="n" class="step"><i class="px-head" aria-hidden="true">{{ n + 1 }}</i><div><h3 class="px-head">{{ c.how.steps[n]!.title }}</h3><p><PxRich :text="c.how.steps[n]!.text" /></p></div></div></div>
                <i data-stand="Thumbs-up" data-dir="Front-left" data-k-m="2" />
              </div>
              <div class="pan wk-bench">
                <div class="tops">
                  <div class="sheet" data-words data-fit><div class="step"><i class="px-head" aria-hidden="true">3</i><div><h3 class="px-head">{{ c.how.steps[2]!.title }}</h3><p><PxRich :text="c.how.steps[2]!.text" /></p></div></div><PxArt name="Circuit-board" /></div>
                  <div class="lap" data-words><div class="step" data-fit><i class="px-head" aria-hidden="true">4</i><div><h3 class="px-head">{{ c.how.steps[3]!.title }}</h3><p><PxRich :text="c.how.steps[3]!.text" /></p></div></div></div>
                </div>
                <div class="table" data-fit />
                <i data-stand="Solder" data-dir="Front-right" data-k-m="2" />
              </div>
              <div class="pan wk-reply">
                <h3 class="px-head px-out" data-words data-fit>{{ c.how.end.title }}</h3>
                <div class="px-board wk-posts" data-words data-fit><p>{{ c.how.end.accepted }}</p><p><PxRich :text="c.how.end.top" /></p><p>{{ c.how.end.retry }}</p></div>
                <a class="px-btn is-plain" data-fit :href="c.how.end.template.href">{{ c.how.end.template.label }}</a>
                <div class="crate wk-repo" data-fit><div class="slip"><b>{{ c.how.repo.name }}</b><dl><div v-for="[f, note] in c.how.repo.files" :key="f"><dt>{{ f }}</dt><dd>{{ note }}</dd></div></dl></div><i class="only-m" data-stand="Thumbs-up" data-dir="Front-right" data-k-m="2" /></div>
                <i class="only-d" data-stand="Thumbs-up" data-dir="Front-right" data-k="2" />
              </div>
            </section>

            <!-- afternoon: across the river -->
            <section data-stop="where" aria-labelledby="wk-where">
              <div v-for="(two, i) in [['home', 'kochi'], ['calicut', 'town']]" :key="i" class="pan wk-bank">
                <h2 v-if="!i" id="wk-where" class="px-head px-out" data-fit>{{ c.where.title }}</h2>
                <div class="pair" data-shore data-words data-fit>
                  <div v-for="q in two.map(place)" :key="q.id" class="place" :class="q.id">
                    <h3 class="px-head px-out">{{ q.name }}</h3>
                    <p v-if="q.sub" class="at"><b>{{ q.sub }}</b> <span class="wk-tag">{{ q.day }}</span></p>
                    <p><PxRich :text="q.text" /></p>
                    <a v-if="q.link" class="px-btn" :href="q.link.href">{{ q.link.label }}</a>
                    <PxArt v-if="q.art" class="art" :name="q.art as Art" :label="q.alt" /><PxArt v-else-if="q.id === 'home'" class="art" name="Workbench" /><span v-else class="art"><PxArt name="Toolbox" /><PxArt name="Mug-blank" /></span>
                  </div>
                </div>
                <i :data-stand="i ? 'Wave' : 'Deep-breath'" :data-dir="i ? 'Front-left' : 'Front-right'" data-k-m="2" />
              </div>
            </section>

            <!-- dusk: one open passport -->
            <section data-stop="passport" aria-labelledby="wk-pass">
              <div class="pan join wk-book">
                <div class="sub"><div class="page is-l" data-words data-fit>
                  <h2 id="wk-pass" class="px-head">{{ c.passport.title }}</h2><p><PxRich :text="c.passport.cover" /></p><p class="wk-tag">{{ c.passport.data.number }}</p><p>{{ c.passport.data.text }}</p><a class="px-btn" :href="c.passport.cta.href">{{ c.passport.cta.label }}</a>
                </div><i class="only-m" data-stand="Point" data-dir="Front-right" data-k-m="2" /></div>
                <div class="sub"><div class="page is-r" data-words data-fit>
                  <ol><li v-for="w in weeks" :key="w.id"><PxArt :name="((w.open ? 'stamp-' : 'place-') + w.id) as Art" /><p><b>Week {{ w.id }} · {{ w.title }}</b><br>{{ c.passport.stamps[w.id] }}</p></li></ol>
                </div><i data-stand="Press" data-dir="Front-left" data-hold="stamp" data-k-m="2" /></div>
              </div>
            </section>

            <!-- night: the Faire -->
            <section data-stop="faire" class="wk-night" aria-labelledby="wk-faire">
              <div class="pan join wk-fair">
                <div class="sub"><div data-words data-fit>
                  <p class="wk-when px-head px-out">{{ c.faire.when }}</p>
                  <h2 id="wk-faire" class="px-head px-out">{{ c.faire.title }}</h2>
                  <p class="wk-lead"><b>{{ c.faire.name }}</b><br>{{ c.faire.place }}</p>
                  <a class="px-btn" :href="c.faire.link.href">{{ c.faire.link.label }}</a>
                </div><i class="only-m on-stage" data-stand="Hooray" data-dir="Front-right" data-k-m="2" /></div>
                <div class="sub">
                  <div class="px-board wk-posts" data-words data-fit><p><PxRich :text="c.faire.who" /></p><p class="wk-by"><PxRich :text="c.faire.partners" /></p></div>
                  <div class="wk-booth" data-fit><PxArt name="Maker-booth" /><b class="px-head">{{ c.faire.spot }}</b><i data-stand="Hooray" data-dir="Front-left" /></div>
                </div>
              </div>
            </section>
          </div>
          <PxStage ref="over" class="wk-over" :scene="front" />
          <i data-px-land :data-k="land.k" class="wk-land" :style="land.x ? { left: land.x + 'px', bottom: `calc(${land.up} * var(--u))` } : undefined" />
        </div>
      </div>

      <section id="faq" class="wk-faq" aria-labelledby="wk-faq-t">
        <div class="wk-faq-top"><h2 id="wk-faq-t" class="px-head px-out">{{ c.faq.title }}</h2><p><PxRich :text="c.faq.guide" /></p></div>
        <div class="wk-qs"><details v-for="(f, i) in c.faq.items" :key="f.q" class="px-board" :open="i === 0"><summary>{{ f.q }}</summary><p><PxRich :text="f.a" /></p></details></div>
        <PxMakey class="wk-sleep" motion="Sleep" dir="Front-left" dark :still="20" />
      </section>
    </main>

    <footer class="wk-end">
      <div class="wk-end-top"><h2 class="px-head">{{ c.end.till }}</h2><a class="px-btn is-red" :href="c.cta.href">{{ c.cta.label }}</a></div>
      <div class="wk-links"><div v-for="g in c.end.groups" :key="g.title"><b>{{ g.title }}</b><ul><li v-for="[label, href] in g.links" :key="href"><a :href="href" :rel="href.startsWith('http') ? 'noopener' : undefined">{{ label }}</a></li></ul></div></div>
      <div class="wk-legal"><p><PxRich :text="c.end.legal" /></p><button type="button" class="wk-key" @click="replayShift">Replay the intro</button></div>
    </footer>
  </div>
</template>
