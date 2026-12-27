<script setup lang="ts">
/** How it works, as a one-screen platformer: four blocks, each higher than the last, and Makey on the one you are reading. The answer and the repo's file list have a screen of their own after it. */
import PxMakey from '../../px/PxMakey.vue'
import PxRich from '../../px/PxRich.vue'
import PxStage from '../../px/PxStage.vue'
import type { Motion } from '../../px/kit'
import type { LandingContent } from '../../px/content'
import { usePxSound } from '../../px/sound'
import { goal, level } from './scenes'

defineProps<{ c: LandingContent }>()
const { play } = usePxSound(), { state } = useMotion()
const ACTS: Motion[] = ['Wave', 'Think', 'Fix', 'Thumbs-up']
const root = ref<HTMLElement>(), at = ref(0), hopping = ref(false), spot = ref({ x: 0, y: 0 })
let steps: HTMLElement[] = [], land: ReturnType<typeof setTimeout> | undefined, seen = false, mine = false
function place() {
  const small = innerWidth < 900, s = steps[small ? 0 : at.value], b = root.value?.getBoundingClientRect(); if (!s || !b) return
  const r = s.getBoundingClientRect()
  spot.value = { x: Math.round(r.left - b.left + (small ? r.width - 62 : r.width / 2)), y: Math.round(r.top - b.top) }
}
function go(i: number, own = true) {
  if (own) mine = true
  if (i === at.value || innerWidth < 900) return // on a phone the steps are compact and he stays on the first
  at.value = i; place(); clearTimeout(land)
  if (state.value !== 'running') return
  hopping.value = true; play('hop', 0.25)
  land = setTimeout(() => { hopping.value = false; play('land', 0.25) }, 400)
}
onMounted(() => {
  steps = [...root.value!.querySelectorAll<HTMLElement>('.st')]
  const ro = new ResizeObserver(place); ro.observe(root.value!); place()
  const io = new IntersectionObserver(([e]) => { seen = !!e?.isIntersecting }, { threshold: 0.4 }); io.observe(root.value!)
  // until someone picks a step, he shows the way himself
  const demo = setInterval(() => { if (seen && !mine && state.value === 'running' && innerWidth >= 900) go((at.value + 1) % 4, false) }, 3200)
  onUnmounted(() => { ro.disconnect(); io.disconnect(); clearInterval(demo); clearTimeout(land) })
})
</script>

<template>
  <section id="how" class="cx-how" aria-labelledby="cx-hw">
    <div ref="root" class="cx-s cx-level">
    <PxStage :scene="level" />
    <div class="cx-lh"><h2 id="cx-hw" class="px-head px-out">{{ c.how.title }}</h2><p>{{ c.how.lead }}</p></div>
    <ol class="stairs">
      <li v-for="(s, i) in c.how.steps" :key="s.title" class="st" :class="['s' + (i + 1), { on: at === i }]" @pointerenter="(e) => e.pointerType === 'mouse' && go(i)">
        <div class="hd"><button type="button" class="px-head" :aria-label="`Step ${i + 1}: ${s.title}`" @click="go(i)">{{ i + 1 }}</button><h3 class="px-head">{{ s.title }}</h3></div>
        <p><PxRich :text="s.text" /></p>
      </li>
    </ol>
    <div class="cx-mk" :class="{ hop: hopping }" :style="{ transform: `translate(${spot.x}px, ${spot.y}px)` }"><PxMakey :key="at" :motion="hopping ? 'Jump' : ACTS[at]!" :dir="at === 3 ? 'Front-left' : 'Front-right'" dark /></div>
    </div>
    <div class="cx-s goal">
      <PxStage :scene="goal" />
      <div class="reply">
        <h3 class="px-head">{{ c.how.end.title }}</h3>
        <p>{{ c.how.end.accepted }} <PxRich :text="c.how.end.top" /></p>
        <p>{{ c.how.end.retry }} <a :href="c.how.end.template.href">{{ c.how.end.template.label }}</a></p>
      </div>
      <PxMakey class="end" motion="Thumbs-up" dark />
      <div class="repo"><b>{{ c.how.repo.name }}</b><ul><li v-for="[f, what] in c.how.repo.files" :key="f"><span>{{ f }}</span> <small>{{ what }}</small></li></ul></div>
    </div>
  </section>
</template>
