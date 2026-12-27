<script setup lang="ts">
/** The bar every screen shares: the lockup, which of the eight screens this is, the controls. The index is the pause menu. */
import PxToggles from '../../px/PxToggles.vue'
import { type LandingContent, LINKS } from '../../px/content'
import { usePxSound } from '../../px/sound'
import type { WeekCard } from '../../px/useWeeks'

const props = defineProps<{ c: LandingContent, latest: WeekCard }>()
const { play } = usePxSound()
const menu = ref<HTMLDialogElement>(), here = ref('hero')
function measure() {
  const s = [...document.querySelectorAll<HTMLElement>('.cx > section')].findLast(x => x.getBoundingClientRect().top < innerHeight / 2)
  if (s) here.value = s.id
}
const at = computed(() => props.c.index.findIndex(s => s.id === here.value))
const open = () => { measure(); menu.value?.showModal(); play('select') }
const shut = () => menu.value?.close()
onMounted(() => {
  measure()
  addEventListener('scroll', measure, { passive: true }); addEventListener('resize', measure)
  onUnmounted(() => { removeEventListener('scroll', measure); removeEventListener('resize', measure) })
})
</script>

<template>
  <header class="hud">
    <a class="logo" href="#hero" aria-label="Make with Makey, start"><img src="~/assets/img/mwm/logo.png" alt="Maker Faire Kochi"></a>
    <span class="where-now" aria-hidden="true">{{ c.index[at]?.title }}<span><i v-for="(s, i) in c.index" :key="s.id" :class="{ on: i <= at }" /></span></span>
    <PxToggles button-class="key quiet wide-only" />
    <a class="key wide-only" :href="c.submit.href">{{ c.submit.label }}</a>
    <button type="button" class="key" aria-haspopup="dialog" @click="open">Index</button>
    <a class="key solid" :href="c.cta.href">{{ c.cta.label }}</a>
  </header>

  <dialog ref="menu" class="pause" aria-label="Index" @click.self="shut">
    <nav>
      <ol>
        <li v-for="s in c.index" :key="s.id"><a :href="'#' + s.id" :aria-current="here === s.id ? 'true' : undefined" @click="shut"><b class="px-head">{{ s.title }}</b><small>{{ s.note }}</small></a></li>
      </ol>
      <div class="side">
        <button type="button" class="px-btn is-plain" @click="shut">Close</button>
        <a class="px-btn" :href="c.cta.href">{{ c.cta.label }}</a>
        <ul>
          <li><a :href="LINKS.submit">Submit a build</a></li><li><a :href="LINKS.passport">Your passport</a></li><li><a :href="LINKS.events">Find an event</a></li><li><a :href="LINKS.host">Host an event</a></li><li><a :href="LINKS.guide">Sprint guide</a></li>
        </ul>
        <div class="toggles"><PxToggles button-class="key" /></div>
      </div>
    </nav>
  </dialog>
</template>
