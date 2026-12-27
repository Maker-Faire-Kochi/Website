<script setup lang="ts">
/** Five cartridges on a shelf. The one you pick leaves a gap, goes into the slot, and the television shows its brief; a sealed one shows snow. Week 0, the warm-up, is a small yellow one. */
import { vFitWord } from '../../px/fitWord'
import PxStage from '../../px/PxStage.vue'
import PxMakey from '../../px/PxMakey.vue'
import type { LandingContent } from '../../px/content'
import { usePxSound } from '../../px/sound'
import type { WeekCard } from '../../px/useWeeks'
import { room, snow } from './scenes'

const props = defineProps<{ c: LandingContent, weeks: WeekCard[], latest: WeekCard, cta: { label: string, href: string }, next: string[] }>()
const { play } = usePxSound()
const picked = ref<number | null>(null), id = computed(() => picked.value ?? props.latest.id), week = computed(() => props.weeks[id.value]!)
const pick = (n: number) => { if (n === id.value) return; picked.value = n; play(props.weeks[n]!.open ? 'drop' : 'fizzle') }
</script>

<template>
  <section id="challenges" class="cx-s cx-room" aria-labelledby="cx-ch">
    <PxStage :scene="room" />
    <div class="say">
      <h2 id="cx-ch" class="px-head">{{ c.challenges.title }}</h2>
      <p>{{ c.challenges.lead }}</p>
      <p class="next">{{ next[0] }}<b>{{ next[1] }}</b></p>
    </div>
    <div class="tv">
      <div class="glass" aria-live="polite">
        <PxStage v-if="!week.open" :scene="snow" />
        <div v-for="w in weeks" :key="w.id" class="show" :class="['w' + (w.open ? w.id : 'x')]" :hidden="w.id !== id">
          <p class="no">Week {{ w.id }}<span v-if="w.open">Opened {{ w.day }}</span></p>
          <h3 v-fit-word class="px-head">{{ w.title }}</h3>
          <p v-if="w.summary" class="sum">{{ w.summary }}</p>
          <a v-if="w.open" class="px-btn" :href="w.href">{{ w.id === latest.id ? cta.label : 'Read the brief' }}<span class="px-sr"> for week {{ w.id }}</span></a>
        </div>
      </div>
      <div class="deck" aria-hidden="true"><span class="slot"><span :key="id" class="in" :class="'w' + (week.open ? id : 'x')" /></span><i class="lamp" /><i class="pad" /></div>
    </div>
    <PxMakey class="fan" motion="Sit" dir="Front-left" :still="2" />
    <ol class="shelf">
      <li v-for="w in weeks" :key="w.id">
        <button type="button" class="cart" :class="['w' + (w.open ? w.id : 'x'), { out: w.id === id }]" :aria-pressed="w.id === id" @click="pick(w.id)"><i>Week {{ w.id }}</i><b>{{ w.open ? w.short : 'Sealed' }}</b></button>
      </li>
    </ol>
  </section>
</template>
