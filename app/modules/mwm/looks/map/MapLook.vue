<script setup lang="ts">
/**
 * The island map: the page is a sea chart, and every section a place on it. The layout below says where things stand:
 * `data-land` is a piece of land, `data-art` a drawing standing on its bottom edge, `data-makey` the middle of his feet,
 * `data-calm` words on the open sea (no waves behind them). chart.ts draws all of it on one canvas that scrolls with the
 * page, so the words on a shelf, a banner or a signboard are HTML and never drift from the picture.
 */
import logo from '~/assets/img/mwm/logo.png'
import PxStage from '../../px/PxStage.vue'
import { vFitWord } from '../../px/fitWord'
import PxArt from '../../px/PxArt.vue'
import PxRich from '../../px/PxRich.vue'
import PxToggles from '../../px/PxToggles.vue'
import { type ArtName } from '../../px/art'
import { LINKS, useLandingContent } from '../../px/content'
import type { PieceName } from '../../px/kit'
import type { Scene } from '../../px/types'
import { useWeeks } from '../../px/useWeeks'
import { replayShift, shifting } from '../../px/useShift'
import { Chart } from './chart'
import MiniMap from './MiniMap.vue'

const c = useLandingContent()
const { weeks, latest, now, briefCta, next } = useWeeks()
const root = ref<HTMLElement>(), stage = ref<InstanceType<typeof PxStage>>(), sea = ref<HTMLElement>(), menu = ref<HTMLDialogElement>()
const chart = shallowRef<Chart | null>(null), row = ref(0), rows = ref(1), tick = ref(-1), heroK = ref(1)
let dirty = true, top = 0

/** The canvas is taller than the screen and moves in jumps of 8 cells; between jumps it scrolls like the words on it. */
function place(u: number) {
  const el = root.value!, s = sea.value!, H = innerHeight, tall = Math.ceil(H * 1.8 / u), y = -el.getBoundingClientRect().top / u
  top = Math.max(0, Math.min(Math.floor((y - H * 0.4 / u) / 8) * 8, Math.floor(el.offsetHeight / u) - tall))
  s.style.height = tall * u + 'px'; s.style.top = top * u + 'px'
  row.value = Math.round(y); rows.value = Math.round(H / u)
}
const scene: Scene = {
  still: 1.6,
  load: async () => { const ch = new Chart(); await ch.load(root.value!); chart.value = ch },
  draw(f) {
    if (!chart.value || !root.value) return
    if (dirty) { dirty = false; chart.value.measure(root.value, f.u); tick.value++ }
    place(f.u)
    chart.value.draw(f, top, row.value, !(shifting() && row.value < 8))
  },
}
let raf = 0
const redraw = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; stage.value?.redraw() }) }
const again = () => { dirty = true; heroK.value = Number(getComputedStyle(document.getElementById('hero')!).getPropertyValue('--k')) || 1; redraw() }
onMounted(() => {
  place(parseFloat(getComputedStyle(root.value!).getPropertyValue('--u')) || 4); again()
  const ro = new ResizeObserver(again); ro.observe(root.value!.querySelector('main')!)
  addEventListener('scroll', redraw, { passive: true }); addEventListener('resize', again); addEventListener('px-landed', redraw)
  void document.fonts.ready.then(again)
  onUnmounted(() => { ro.disconnect(); cancelAnimationFrame(raf); removeEventListener('scroll', redraw); removeEventListener('resize', again); removeEventListener('px-landed', redraw) })
})
watch(weeks, () => nextTick(again))
const art = (n: string) => n as PieceName | ArtName
const BENCH = ['step-passport', 'step-brief', 'step-printer', 'step-folder']
const HOUSES = ['house', 'TinkerSpace-Kochi', 'TinkerSpace-Calicut', 'plot']
/** A place with nothing to click: its last sentence stands where the others have their button. */
const parts = (text: string, linked: boolean) => { const i = linked ? 0 : text.indexOf('. ') + 1; return i ? [text.slice(0, i), text.slice(i + 1)] : [text, ''] }
</script>

<template>
  <div ref="root" class="im-chart">
    <div ref="sea" class="im-sea"><PxStage ref="stage" :scene="scene" /></div>
    <MiniMap :chart="chart" :row="row" :rows="rows" :tick="tick" :index="c.index" />

    <header class="im-bar">
      <a class="im-lockup" href="#hero" aria-label="Maker Faire Kochi, start of the page"><img :src="logo" alt="Maker Faire Kochi" width="864" height="144"></a>
      <PxToggles button-class="im-quiet im-wide" />
      <a class="im-tool im-wide" :href="c.submit.href">{{ c.submit.label }}</a>
      <a class="im-tool im-go" :href="c.cta.href">{{ c.cta.label }}</a>
      <button type="button" class="im-tool" aria-haspopup="dialog" @click="menu?.showModal()">Index</button>
    </header>

    <dialog ref="menu" class="im-menu" aria-label="Index" @click="($event.target as HTMLElement).closest('a') || $event.target === menu ? menu?.close() : 0">
      <div class="im-menu-in">
        <button type="button" class="px-btn is-plain" @click="menu?.close()">Close</button>
        <nav aria-label="Sections"><ol><li v-for="s in c.index" :key="s.id"><a :href="'#' + s.id"><b>{{ s.title }}</b><span>{{ s.note }}</span></a></li></ol></nav>
        <div class="im-menu-do">
          <a class="px-btn is-red" :href="c.cta.href">{{ c.cta.label }}</a>
          <ul><li v-for="[label, href] in [['Submit a build', LINKS.submit], ['Your passport', LINKS.passport], ['Find an event', LINKS.events], ['Host an event', LINKS.host], ['Sprint guide', LINKS.guide]]" :key="href"><a :href="href">{{ label }}</a></li></ul>
          <div class="im-menu-toggles"><PxToggles button-class="im-tool" /></div>
        </div>
      </div>
    </dialog>

    <main>
      <section id="hero" data-stop class="im-stop im-hero" aria-labelledby="t-hero">
        <div class="im-say" data-calm>
          <h1 id="t-hero" class="px-head px-out"><span>Make with</span> <span class="im-big">Makey</span></h1>
          <p class="im-lead px-head px-out"><template v-for="(w, i) in c.hero.lead.split(' ')" :key="i"><span class="im-one">{{ w }}</span>{{ ' ' }}</template></p>
          <p class="im-text">{{ c.hero.text }}</p>
          <ul class="im-dates"><li><b class="px-head px-out">{{ c.span }}</b> <span>{{ c.index[0]!.title }}</span></li><li><b class="px-head px-out">{{ c.faire.when }}</b> <span>{{ c.index[6]!.title }}</span></li></ul>
          <div class="im-do"><a class="px-btn is-red im-huge" :href="c.cta.href">{{ c.cta.label }}</a><p class="im-now">{{ now.lead }} <a :href="now.href">{{ now.text }}</a></p></div>
        </div>
        <div class="im-scene"><i class="im-land" data-land="sand" /><i class="im-net" data-art="net" />
          <i class="im-makey" data-makey="Wave" data-dir="Front-left" data-still="18" data-px-land :data-k="heroK" /></div>
      </section>

      <section id="rewards" data-stop class="im-stop" aria-labelledby="t-rewards">
        <h2 id="t-rewards" class="px-head px-out" data-calm><PxRich :text="c.rewards.title" /></h2>
        <div class="im-scene im-market"><i class="im-land" data-land="grass" />
          <div class="im-stall" data-art="stall">
            <ol><li v-for="s in c.rewards.items" :key="s.name"><PxArt :name="art(s.art)" /><p class="im-price"><b>{{ s.name }}</b> <span>{{ s.count }}</span></p></li></ol>
            <div class="im-counter"><div class="im-pico"><PxArt :name="art(c.rewards.top.art)" :label="c.rewards.top.alt" /><p>{{ c.rewards.top.label }}<b class="px-head">{{ c.rewards.top.text }}</b></p></div><p>{{ c.rewards.claim }}</p></div>
          </div>
          <i class="im-bush" data-art="Bush" /><i class="im-makey" data-makey="Cheer" data-dir="Front-left" />
        </div>
      </section>

      <section id="challenges" data-stop class="im-stop" aria-labelledby="t-weeks">
        <div class="im-top" data-calm><h2 id="t-weeks" class="px-head px-out">{{ c.challenges.title }}</h2>
          <p>{{ c.challenges.lead }} <span class="im-nx">{{ next[0] }}<b>{{ next[1] }}</b></span></p></div>
        <ol class="im-cards" :style="{ '--cols5': weeks.map(w => w.id === latest.id ? 'minmax(0, 1.5fr)' : w.open ? 'minmax(0, 1.1fr)' : 'minmax(0, .95fr)').join(' ') }">
          <li v-for="w in weeks" :key="w.id" :class="{ 'im-here': w.id === latest.id, 'im-shut': !w.open, 'im-warm': w.id === 0 }">
            <div class="im-isle"><i class="im-land" :data-land="w.id === latest.id ? 'grass' : 'sand'" />
              <i class="im-flag" :data-art="w.id === latest.id ? 'gate' : w.open ? 'sign' : 'sealed'" :data-text="w.id" />
              <i v-if="w.id === latest.id" class="im-makey" data-makey="Thumbs-up" data-dir="Front-right" /></div>
            <div class="px-board">
              <p class="im-wk"><b>Week {{ w.id }}<template v-if="w.id === 0"> · {{ w.short }}</template></b> <span>{{ w.day }}</span></p>
              <h3 v-fit-word class="px-head"><a v-if="w.open" :href="w.href">{{ w.title }}</a><template v-else>{{ w.title }}</template></h3>
              <p v-if="w.summary" class="im-sum">{{ w.summary }}</p>
              <a v-if="w.id === latest.id" class="px-btn im-line" :href="briefCta.href">{{ briefCta.label }}</a>
            </div>
          </li>
        </ol>
      </section>

      <section id="how" data-stop class="im-stop" aria-labelledby="t-how">
        <div class="im-top" data-calm><h2 id="t-how" class="px-head px-out">{{ c.how.title }}</h2><p>{{ c.how.lead }}</p></div>
        <div class="im-scene im-yard"><i class="im-land" data-land="plank" />
          <div class="im-shed" data-art="workshop">
            <i class="im-bench" data-art="bench" />
            <ol><li v-for="(s, i) in c.how.steps" :key="s.title">
              <div class="im-prop"><i class="im-obj" :data-art="BENCH[i]" :data-text="i + 1" /><i v-if="i === 2" class="im-makey" data-makey="Fix" data-dir="Front-left" /></div>
              <i class="im-plank" data-art="bench" /><div class="im-sheet"><h3 class="px-head">{{ s.title }}</h3><p><PxRich :text="s.text" /></p></div>
            </li></ol>
          </div>
        </div>
        <div class="im-after">
          <div class="px-board im-files"><b class="px-head">{{ c.how.repo.name }}</b><ul><li v-for="[f, d] in c.how.repo.files" :key="f"><b>{{ f }}</b> <span>{{ d }}</span></li></ul></div>
          <div class="px-board im-reply"><h3 class="px-head">{{ c.how.end.title }}</h3><p>{{ c.how.end.accepted }}</p><p><PxRich :text="c.how.end.top" /></p><p>{{ c.how.end.retry }} <a :href="c.how.end.template.href">{{ c.how.end.template.label }}</a></p></div>
        </div>
      </section>

      <section id="where" data-stop class="im-stop" aria-labelledby="t-where">
        <h2 id="t-where" class="px-head px-out" data-calm>{{ c.where.title }}</h2>
        <div class="im-scene im-shore"><i class="im-land" data-land="grass" />
          <ol>
            <li v-for="(p, i) in c.where.places" :key="p.id">
              <div class="im-pic"><i class="im-house" :data-art="HOUSES[i]" /><i v-if="p.id === 'town'" class="im-makey" data-makey="Carry" data-dir="Front-left" /></div>
              <div class="px-board">
                <div><h3 class="px-head">{{ p.name }}</h3><p v-if="p.sub"><b>{{ p.sub }}</b> · {{ p.day }}</p><p><PxRich :text="parts(p.text, !!p.link)[0]!" /></p></div>
                <a v-if="p.link" class="px-btn" :class="p.link.href === LINKS.register ? 'is-red' : 'im-line'" :href="p.link.href">{{ p.link.label }}</a>
                <p v-else class="im-soon">{{ parts(p.text, false)[1] }}</p>
                <span v-if="p.alt" class="px-sr">{{ p.alt }}</span>
              </div>
            </li>
          </ol>
        </div>
      </section>

      <section id="passport" data-stop class="im-stop" aria-labelledby="t-passport">
        <div class="im-top" data-calm><h2 id="t-passport" class="px-head px-out">{{ c.passport.title }}</h2></div>
        <div class="im-office">
          <div class="im-book">
            <div class="im-page im-id"><div class="im-face"><PxArt :name="art('makeyHead')" /></div><p class="im-num px-head">{{ c.passport.data.number }}</p><p>{{ c.passport.data.text }}</p></div>
            <div class="im-page im-visas">
              <ol><li v-for="(s, i) in c.passport.stamps" :key="i"><PxArt :name="art((weeks[i]!.open ? 'stamp-' : 'place-') + i)" /><p><b>Week {{ i }} · {{ weeks[i]!.title }}.</b> <template v-for="(t, k) in s.split(/(\d+–\d+\s\S+)/)" :key="k"><span v-if="k % 2" class="im-one">{{ t }}</span><template v-else>{{ t }}</template></template></p></li></ol>
              <div class="im-get"><p><PxRich :text="c.passport.cover" /></p><a class="px-btn is-red" :href="c.passport.cta.href">{{ c.passport.cta.label }}</a></div>
            </div>
          </div>
          <div class="im-scene im-quay"><i class="im-land" data-land="rock" /><i class="im-tower" data-art="lighthouse" /><i class="im-makey" data-makey="Hooray" data-dir="Front-left" data-still="18" /></div>
        </div>
      </section>

      <section id="faire" data-stop class="im-stop" aria-labelledby="t-faire">
        <h2 id="t-faire" class="px-head px-out" data-calm>{{ c.faire.title }}</h2>
        <div class="im-scene im-fair"><i class="im-land" data-land="grass" /><i class="im-sky" data-art="skyline" />
          <i class="im-booth im-a" data-art="stall" /><i class="im-booth im-b" data-art="stall" /><i class="im-ware im-a" data-art="3D-printer" /><i class="im-ware im-b" data-art="Rover" />
          <i class="im-truss" data-art="truss" /><i class="im-stage" data-art="Stage" /><i class="im-makey" data-makey="Cheer" data-dir="Front-right" />
          <p class="im-date px-head">{{ c.faire.when }}</p><p class="im-ask px-head">{{ c.faire.spot }}</p>
        </div>
        <div class="px-board im-facts">
          <div><p><b>{{ c.faire.name }}</b><br>{{ c.faire.place }}</p><a class="px-btn im-line" :href="c.faire.link.href">{{ c.faire.link.label }}</a></div>
          <p><PxRich :text="c.faire.who" /></p><p><PxRich :text="c.faire.partners" /></p>
        </div>
      </section>

      <section id="faq" data-stop class="im-stop" aria-labelledby="t-faq">
        <div class="px-board im-ask-board">
          <h2 id="t-faq" class="px-head">{{ c.faq.title }}</h2>
          <details v-for="(q, i) in c.faq.items" :key="q.q" name="faq" :open="i === 0"><summary>{{ q.q }}</summary><p><PxRich :text="q.a" /></p></details>
          <p><PxRich :text="c.faq.guide" /></p>
        </div>
        <div class="im-scene im-kada"><i class="im-land" data-land="sand" /><i class="im-tea" data-art="tea-stall" /><i class="im-makey" data-makey="Coffee-break" data-dir="Front-left" /></div>
      </section>
    </main>

    <footer class="im-end">
      <h2 class="px-head">{{ c.end.till }}</h2>
      <a class="px-btn is-red" :href="c.cta.href">{{ c.cta.label }}</a>
      <div class="im-groups"><div v-for="g in c.end.groups" :key="g.title"><h3>{{ g.title }}</h3><ul><li v-for="[label, href] in g.links" :key="label"><a :href="href" :rel="href.startsWith('http') ? 'noopener' : undefined">{{ label }}</a></li></ul></div></div>
      <p class="im-legal"><PxRich :text="c.end.legal" /></p>
      <button type="button" class="im-tool" @click="replayShift">Replay the intro</button>
    </footer>
  </div>
</template>

<style scoped src="./map.css"></style>
