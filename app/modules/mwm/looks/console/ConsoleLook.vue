<script setup lang="ts">
/**
 * "The console" (?look=console): every section is a screen from another kind of game: a title screen, a shop, a shelf of
 * cartridges and a television, a platformer, a stage select, a save file (the open passport), a last stage, a talk, the credits.
 * One HUD holds them together and names the screen you are on. Every word is HTML from px/content.ts.
 */
import PxArt from '../../px/PxArt.vue'
import PxMakey from '../../px/PxMakey.vue'
import PxRich from '../../px/PxRich.vue'
import PxStage from '../../px/PxStage.vue'
import { LINKS, useLandingContent } from '../../px/content'
import { usePxSound } from '../../px/sound'
import { useWeeks } from '../../px/useWeeks'
import { replayShift } from '../../px/useShift'
import ConsoleHud from './ConsoleHud.vue'
import ConsoleShelf from './ConsoleShelf.vue'
import ConsoleLevel from './ConsoleLevel.vue'
import ConsoleTalk from './ConsoleTalk.vue'
import { credits, finale, mat, places, shop, title, TITLE } from './scenes'
import './console.css'

const c = useLandingContent()
const { weeks, now, briefCta, next, latest } = useWeeks()
const { play } = usePxSound()

// the shop: four rewards, then the rare one
const goods = computed(() => [...c.value.rewards.items.map(i => ({ ...i, rare: false })), { art: c.value.rewards.top.art, name: c.value.rewards.top.text, count: c.value.rewards.top.label, rare: true }])
const item = ref(0)
// the opening hands Makey over: draw him in the same moment, not at the world's next step
const sky = ref<InstanceType<typeof PxStage>>()
onMounted(() => {
  const land = () => sky.value?.redraw()
  addEventListener('px-landed', land); onUnmounted(() => removeEventListener('px-landed', land))
})
const pickItem = (i: number) => { if (item.value !== i) play('coin'); item.value = i }

// the save file, open: the holder's page or a week's page on the left; on the right the five stamps, inked for the open weeks
const leaf = ref(-1)
const turn = (to: number) => { leaf.value = Math.max(-1, Math.min(4, to)); play(leaf.value < 0 ? 'blip' : 'land') }
</script>

<template>
  <ConsoleHud :c="c" :latest="latest" />
  <main class="cx">
    <!-- 1. The title screen -->
    <section id="hero" class="cx-s cx-hero" aria-labelledby="cx-h1">
      <PxStage ref="sky" :scene="title" />
      <i class="cx-land" data-px-land :data-k="TITLE.k" />
      <h1 id="cx-h1" class="px-head px-out"><span>Make with</span> <span class="y">Makey</span></h1>
      <p class="px-head px-out cx-lead">{{ c.hero.lead }}</p>
      <p class="px-head px-out cx-span">{{ c.span }}</p>
      <a class="px-btn cx-go" :href="c.cta.href">{{ c.cta.label }}</a>
      <div class="cx-start">
        <p class="cx-now">{{ now.lead }} <a :href="now.href">{{ now.text }}</a></p>
        <p>{{ c.hero.text }}</p>
      </div>
    </section>

    <!-- 2. The shop -->
    <section id="rewards" class="cx-s cx-shop" aria-labelledby="cx-rw">
      <PxStage :scene="shop" />
      <h2 id="cx-rw" class="px-head"><PxRich :text="c.rewards.title" /></h2>
      <div class="cx-show" aria-hidden="true">
        <span :key="item" class="cx-big" :class="'g' + item"><PxArt :name="(goods[item]!.art as 'sticker')" :k="1" /></span>
      </div>
      <div class="cx-said">
        <div class="cx-pick" aria-hidden="true"><p class="px-head">{{ goods[item]!.rare ? 'Raspberry Pi Pico' : goods[item]!.name }}</p><p class="cx-price">{{ goods[item]!.count }}</p></div>
        <p class="cx-claim">{{ c.rewards.claim }}</p>
        <a class="px-btn is-navy" :href="c.cta.href">{{ c.cta.label }}</a>
      </div>
      <ul class="cx-goods">
        <li v-for="(g, i) in goods" :key="g.name" :class="{ rare: g.rare }">
          <button type="button" :aria-pressed="item === i" @click="pickItem(i)" @pointerenter="(e) => e.pointerType === 'mouse' && pickItem(i)">
            <i v-if="!g.rare" class="px-head" aria-hidden="true">{{ i + 1 }}</i>
            <span class="pic"><PxArt :name="(g.art as 'sticker')" :k="1" :label="g.rare ? c.rewards.top.alt : undefined" /></span>
            <b>{{ g.name }}</b><small>{{ g.count }}</small>
          </button>
        </li>
      </ul>
    </section>

    <!-- 3. The cartridges -->
    <ConsoleShelf :c="c" :weeks="weeks" :latest="latest" :cta="briefCta" :next="next" />

    <!-- 4. The platformer -->
    <ConsoleLevel :c="c" />

    <!-- 5. Choose a stage -->
    <section id="where" class="cx-s cx-where" aria-labelledby="cx-wh">
      <h2 id="cx-wh" class="px-head">{{ c.where.title }}</h2>
      <ul>
        <li v-for="p in c.where.places" :key="p.id" :class="'p-' + p.id">
          <div class="pic" :role="'alt' in p ? 'img' : undefined" :aria-label="'alt' in p ? p.alt : undefined"><PxStage :scene="places[p.id]!" /></div>
          <div class="txt">
            <h3 class="px-head">{{ p.name }}</h3>
            <p v-if="'sub' in p" class="sub">{{ p.sub }}<span v-if="p.day">{{ p.day }}</span></p>
            <p><PxRich :text="p.text" /></p>
            <a v-if="'link' in p && p.link" class="px-btn" :href="p.link.href">{{ p.link.label }}</a>
          </div>
        </li>
      </ul>
    </section>

    <!-- 6. The save file -->
    <section id="passport" class="cx-s cx-pass" aria-labelledby="cx-pp">
      <PxStage :scene="mat" />
      <div class="cx-file">
        <h2 id="cx-pp" class="px-head px-out">{{ c.passport.title }}</h2>
        <p><PxRich :text="c.passport.cover" /></p>
        <a class="px-btn" :href="c.passport.cta.href">{{ c.passport.cta.label }}</a>
      </div>
      <div class="cx-open">
        <div class="cx-book">
          <div class="page" aria-live="polite">
            <div :hidden="leaf !== -1" class="in">
              <span class="photo" aria-hidden="true"><PxArt name="makeyHead" :k="1" /></span>
              <p class="px-head no">{{ c.passport.data.number }}</p>
              <p>{{ c.passport.data.text }}</p>
            </div>
            <div v-for="(w, i) in weeks" :key="w.id" :hidden="leaf !== w.id" class="in">
              <p class="px-head no">Week {{ w.id }}</p>
              <p><b>{{ w.title }}</b></p>
              <p>{{ c.passport.stamps[i] }}</p>
              <PxMakey v-if="leaf === w.id" motion="Press" :still="20" />
            </div>
          </div>
          <ol class="page five">
            <li v-for="w in weeks" :key="w.id" :class="{ got: w.open, now: leaf === w.id }"><button type="button" :aria-label="`Show the page for week ${w.id}`" :aria-pressed="leaf === w.id" @click="turn(w.id)"><PxArt :name="(`${w.open ? 'stamp' : 'place'}-${w.id}` as 'stamp-0')" :k="1" /></button></li>
          </ol>
        </div>
        <button type="button" class="turn back" :disabled="leaf === -1" @click="turn(leaf - 1)">← Previous page</button>
        <button type="button" class="turn" :disabled="leaf === 4" @click="turn(leaf + 1)">Next page →</button>
      </div>
    </section>

    <!-- 7. The last stage -->
    <section id="faire" class="cx-s cx-faire" aria-labelledby="cx-fa">
      <PxStage :scene="finale" />
      <div class="cx-date">
        <h2 id="cx-fa" class="px-head">{{ c.faire.title }}</h2>
        <p class="px-head name" aria-hidden="true">{{ c.faire.name.split('. ')[0] }}</p>
        <p class="px-head when">{{ c.faire.when }}</p>
      </div>
      <p class="px-head cx-spot">{{ c.faire.spot }}</p>
      <div class="cx-visit">
        <div><p><b>{{ c.faire.name }}</b><br>{{ c.faire.place }}</p><a class="px-btn" :href="c.faire.link.href">{{ c.faire.link.label }}</a></div>
        <p><PxRich :text="c.faire.who" /></p>
        <p class="by"><PxRich :text="c.faire.partners" /></p>
      </div>
    </section>

    <!-- 8. The talk -->
    <ConsoleTalk :c="c" />
  </main>

  <!-- 9. The credits -->
  <footer id="end" class="cx-s cx-end">
    <PxStage :scene="credits" />
    <h2 class="px-head">{{ c.end.till }}</h2>
    <a class="px-btn cx-huge" :href="c.cta.href">{{ c.cta.label }}</a>
    <dl>
      <div v-for="g in c.end.groups" :key="g.title"><dt>{{ g.title }}</dt><dd v-for="[label, href] in g.links" :key="href"><a :href="href" :rel="href.startsWith('http') ? 'noopener' : undefined">{{ label }}</a></dd></div>
    </dl>
    <p class="legal"><PxRich :text="c.end.legal" /></p>
    <button type="button" class="again" @click="replayShift">Replay the intro</button>
  </footer>
</template>
