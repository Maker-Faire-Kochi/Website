<script setup lang="ts">
/**
 * Makey OS (?look=os): the page is the desktop of Makey's own computer. Campaign yellow for wallpaper. The welcome, the
 * weekly drops, the visit and help are windows, named like files; the rest lies on the desktop as itself. It scrolls like any page; dragging and folding windows are extras.
 */
import PxStage from '../../px/PxStage.vue'
import PxMakey from '../../px/PxMakey.vue'
import PxArt from '../../px/PxArt.vue'
import PxRich from '../../px/PxRich.vue'
import PxToggles from '../../px/PxToggles.vue'
import { LINKS, useLandingContent } from '../../px/content'
import { useWeeks } from '../../px/useWeeks'
import { usePxSound } from '../../px/sound'
import { replayShift } from '../../px/useShift'
import OsWin from './OsWin.vue'
import OsIcon from './OsIcon.vue'
import OsWalker from './OsWalker.vue'
import { goto } from './desk'
import * as scene from './scenes'
import type { IconName } from './icons'
import './os.css'

const c = useLandingContent()
const { weeks, latest, now, briefCta, next } = useWeeks()
const { play } = usePxSound()

// ---- the index, and where the visitor is ----
const menu = ref<HTMLDialogElement>(), here = ref('hero')
function open() { menu.value?.showModal(); play('select') }
function visit(id: string) { menu.value?.close(); goto(id); play('blip') }
const DO = [['Submit a build', LINKS.submit], ['Your passport', LINKS.passport], ['Find an event', LINKS.events], ['Host an event', LINKS.host], ['Sprint guide', LINKS.guide]]

// ---- weekly drops ----
const picked = ref<number | null>(null), brief = ref<{ lift: () => void }>()
const week = computed(() => picked.value ?? latest.value.id)
function pick(id: number) { picked.value = id; brief.value?.lift(); play(weeks.value[id]!.open ? 'coin' : 'blip') }
const briefLabel = (id: number) => id === latest.value.id ? briefCta.value.label : id === 0 ? 'Read the warm-up brief' : 'Read this brief'

// ---- the passport: open weeks are inked, sealed ones are empty places; press one to read its line ----
const pressed = ref<number | null>(null), stamp = computed(() => pressed.value ?? latest.value.id)
function press(id: number) { pressed.value = id; play('land') }

// ---- names short enough for the taskbar; the index has them in full ----
const SHORT: Record<string, string> = { rewards: 'Swag', challenges: 'Weekly drops', how: 'How it works', where: 'Places', passport: 'Passport', faire: 'The Faire', faq: 'Help' }
const TOOLS = ['', 'Folder', 'Toolbox', 'Paper-plane'] as const

// ---- help: beside the topics there is always one answer open; on a phone a topic folds like any other ----
function topic(e: MouseEvent) {
  const d = (e.currentTarget as Element).parentElement as HTMLDetailsElement
  if (d.open && innerWidth >= 1000) e.preventDefault(); else play('blip')
}

onMounted(() => {
  const look = () => { here.value = c.value.index.findLast(s => (document.getElementById(s.id)?.getBoundingClientRect().top ?? 9e9) < innerHeight * 0.45)?.id ?? 'hero' }
  let raf = 0
  const onScroll = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(look) }
  addEventListener('scroll', onScroll, { passive: true }); look()
  onUnmounted(() => removeEventListener('scroll', onScroll))
})
</script>

<template>
  <div class="os">
    <header class="os-menu">
      <a href="#hero" class="os-logo" aria-label="Make with Makey, start of the page"><img src="~/assets/img/mwm/logo.png" alt="Maker Faire Kochi"></a>
      <button type="button" class="os-key is-index" aria-haspopup="dialog" @click="open">Index</button>
      <span class="os-gap" />
      <PxToggles button-class="os-key is-mid" />
      <a class="os-key is-submit" :href="c.submit.href">{{ c.submit.label }}</a>
      <a class="os-key is-go" :href="c.cta.href">{{ c.cta.label }}</a>
    </header>

    <dialog ref="menu" class="os-start" aria-label="Index" @click.self="menu?.close()">
      <div class="os-start-in">
        <nav aria-label="On this page"><ol><li v-for="s in c.index" :key="s.id"><a :href="'#' + s.id" :aria-current="here === s.id || undefined" @click="visit(s.id)"><b>{{ s.title }}</b><span>{{ s.note }}</span></a></li></ol></nav>
        <div class="os-do">
          <ul><li v-for="[label, href] in DO" :key="href"><a :href="href">{{ label }}</a></li></ul>
          <div class="os-do-set"><PxToggles button-class="os-key" /></div>
          <a class="px-btn is-red" :href="c.cta.href">{{ c.cta.label }}</a>
          <button type="button" class="px-btn is-plain" @click="menu?.close()">Close</button>
        </div>
      </div>
    </dialog>

    <div class="os-task">
      <button type="button" class="os-key" aria-haspopup="dialog" @click="open">Index</button>
      <nav aria-label="Sections"><a v-for="s in c.index.slice(1)" :key="s.id" :href="'#' + s.id" :aria-current="here === s.id || undefined" @click="visit(s.id)"><OsIcon :name="('t-' + s.id) as IconName" />{{ SHORT[s.id] }}</a></nav>
      <div class="os-tray"><PxToggles button-class="os-key" /></div>
    </div>

    <main>
      <section id="hero" aria-labelledby="os-h">
        <h1 id="os-h" class="px-head"><span>Make with</span> <span class="red">Makey</span></h1>
        <OsWin class="w-hi" title="welcome.txt">
          <template #top><div class="os-stand"><i data-px-land data-k="2" /><PxMakey class="hero-makey" motion="Thumbs-up" dir="Front-left" :k="2" :still="34" label="Makey, thumb up" /></div></template>
          <div class="pitch">
            <p class="px-head lead"><template v-for="(w, i) in c.hero.lead.split(' ')" :key="i">{{ i ? ' ' : '' }}<span>{{ w }}</span></template></p>
            <p>{{ c.hero.text }}</p>
            <a class="px-btn is-red" :href="c.cta.href">{{ c.cta.label }}</a>
          </div>
          <div class="strip"><dl><div><dt>Sprint</dt><dd>{{ c.span }}</dd></div><div><dt>Maker Faire Kochi</dt><dd>{{ c.faire.when }}</dd></div></dl><p>{{ now.lead }} <a :href="now.href">{{ now.text }}</a></p></div>
        </OsWin>
      </section>

      <section id="rewards" aria-labelledby="os-rw">
        <h2 id="os-rw" class="px-head on-desk"><PxRich :text="c.rewards.title" /></h2>
        <ol class="files"><li v-for="(r, i) in c.rewards.items" :key="r.name"><span class="pic"><PxArt :name="(r.art as any)" /></span><i aria-hidden="true">{{ i + 1 }}</i><b>{{ r.name }}</b><span>{{ r.count }}</span></li></ol>
        <div class="prize"><p class="win"><span>{{ c.rewards.top.label }}</span><b class="px-head">{{ c.rewards.top.text }}</b></p><PxArt name="pico" :label="c.rewards.top.alt" /></div>
        <p class="claim">{{ c.rewards.claim }}</p>
      </section>

      <section id="challenges" aria-labelledby="os-dr">
        <OsWin class="w-disks" title="weeks.txt">
          <h2 id="os-dr" class="px-head">{{ c.challenges.title }}</h2>
          <p class="say">{{ c.challenges.lead }}</p>
          <ol class="disks">
            <li v-for="w in weeks" :key="w.id" :class="{ plain: w.id === 0 || !w.open }"><button type="button" :aria-pressed="week === w.id" @click="pick(w.id)"><i><OsIcon :name="(w.open ? 'disk-' + w.id : 'sealed') as IconName" /></i><b>Week {{ w.id }}</b><span>{{ w.open ? w.short : w.day }}</span></button></li>
          </ol>
          <p class="os-status">{{ next[0] }}<b>{{ next[1] }}</b></p>
        </OsWin>
        <OsWin ref="brief" class="w-brief" :title="'week-' + week + '.txt'" blue>
          <div v-for="w in weeks" :key="w.id" class="brief" :class="{ on: w.id === week }">
            <div class="top"><h3 class="px-head">{{ w.title }}</h3><p class="when">Week {{ w.id }} · {{ w.day }}</p></div>
            <p v-if="w.summary || !w.open" class="sum">{{ w.summary || c.challenges.lead }}</p>
            <a v-if="w.open" class="px-btn" :href="w.href">{{ briefLabel(w.id) }}</a>
          </div>
        </OsWin>
      </section>

      <section id="how" aria-labelledby="os-how">
        <div class="pad">
          <h2 id="os-how" class="px-head">{{ c.how.lead }}</h2>
          <ol class="todo"><li v-for="(s, i) in c.how.steps" :key="s.title"><span class="tool"><OsIcon v-if="i === 0" name="reg" /><PxArt v-else :name="(TOOLS[i] as any)" /></span><div><h3><i aria-hidden="true">{{ i + 1 }}</i>{{ s.title }}</h3><p><PxRich :text="s.text" /></p></div></li></ol>
        </div>
        <div class="says">
          <div class="bubble">
            <h3 class="px-head">{{ c.how.end.title }}</h3>
            <p>{{ c.how.end.accepted }}</p>
            <p><PxRich :text="c.how.end.top" /></p>
            <p>{{ c.how.end.retry }}</p>
          </div>
          <PxMakey motion="Point" dir="Front-left" :still="20" />
          <a class="px-btn" :href="c.how.end.template.href">{{ c.how.end.template.label }}</a>
        </div>
        <div class="term">
          <h3>{{ c.how.repo.name }}</h3>
          <dl><div v-for="[f, d] in c.how.repo.files" :key="f"><dt>{{ f }}</dt><dd>{{ d }}</dd></div></dl>
        </div>
      </section>

      <section id="where" aria-labelledby="os-wh">
        <h2 id="os-wh" class="px-head on-desk">{{ c.where.title }}</h2>
        <ul class="places"><li v-for="p in c.where.places" :key="p.id">
          <div class="view" :role="p.alt ? 'img' : undefined" :aria-label="p.alt"><PxStage :scene="(scene as any)[p.id]" /></div>
          <div class="about">
            <h3 class="px-head">{{ p.name }}</h3>
            <p v-if="p.sub" class="day">{{ p.sub }} <span>{{ p.day }}</span></p>
            <p><PxRich :text="p.text" /></p>
            <a v-if="p.link" class="px-btn" :href="p.link.href">{{ p.link.label }}</a>
          </div>
        </li></ul>
      </section>

      <section id="passport" aria-labelledby="os-pp">
        <div class="spread">
          <div class="page"><span class="photo"><PxArt name="makeyHead" /></span><b>{{ c.passport.data.number }}</b><i /><i /><i /></div>
          <ol class="page"><li v-for="w in weeks" :key="w.id" :class="{ inked: w.open }"><button type="button" :aria-pressed="stamp === w.id" :aria-label="'Week ' + w.id + ' stamp'" @click="press(w.id)"><PxArt :name="((w.open ? 'stamp-' : 'place-') + w.id) as any" /></button></li></ol>
        </div>
        <div class="words">
          <h2 id="os-pp" class="px-head">{{ c.passport.title }}</h2>
          <p><PxRich :text="c.passport.cover" /></p>
          <p>{{ c.passport.data.text }}</p>
          <div class="lines" aria-live="polite">
            <p v-for="w in weeks" :key="w.id" :class="{ on: stamp === w.id }"><b>Week {{ w.id }} · {{ w.title }}.</b> {{ c.passport.stamps[w.id] }}</p>
          </div>
          <a class="px-btn is-red" :href="c.passport.cta.href">{{ c.passport.cta.label }}</a>
        </div>
      </section>

      <section id="faire" aria-labelledby="os-fa">
        <PxStage :scene="scene.fair" />
        <div class="fa-top"><p class="cal"><b class="px-head">{{ c.faire.when.split(' ')[0] }}</b> <span>{{ c.faire.when.split(' ')[1] }}</span></p><h2 id="os-fa" class="px-head">{{ c.faire.title }}</h2></div>
        <OsWin class="w-visit" title="visit.txt">
          <div class="facts">
            <div><p class="name">{{ c.faire.name }}</p><p>{{ c.faire.place }}</p><a class="px-btn" :href="c.faire.link.href">{{ c.faire.link.label }}</a></div>
            <div><p><PxRich :text="c.faire.who" /></p><p class="by"><PxRich :text="c.faire.partners" /></p></div>
          </div>
        </OsWin>
        <p class="sign">{{ c.faire.spot }}</p>
      </section>

      <section id="faq" aria-labelledby="os-fq">
        <OsWin class="w-help" title="help.txt">
          <h2 id="os-fq" class="px-head">{{ c.faq.title }}</h2>
          <div class="qa">
            <details v-for="(q, i) in c.faq.items" :key="q.q" name="os-faq" :open="i === 0"><summary @click="topic">{{ q.q }}</summary><p><PxRich :text="q.a" /></p></details>
            <PxMakey motion="Think" dir="Front-left" :still="20" />
          </div>
          <p class="os-status"><PxRich :text="c.faq.guide" /></p>
        </OsWin>
      </section>
    </main>

    <footer id="end">
      <OsWalker />
      <div class="big"><h2 class="px-head">{{ c.end.till }}</h2><a class="px-btn is-red" :href="c.cta.href">{{ c.cta.label }}</a></div>
      <div class="cols"><div v-for="g in c.end.groups" :key="g.title"><h3>{{ g.title }}</h3><ul><li v-for="[label, href] in g.links" :key="href"><a :href="href" :rel="href.startsWith('http') ? 'noopener' : undefined">{{ label }}</a></li></ul></div></div>
      <p class="legal"><PxRich :text="c.end.legal" /></p>
      <button type="button" class="os-key" @click="replayShift">Replay the intro</button>
    </footer>
  </div>
</template>
