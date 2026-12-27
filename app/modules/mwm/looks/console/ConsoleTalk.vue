<script setup lang="ts">
/** The questions as a talk with Makey: pick a line, he answers in a speech box (on a phone, right under the question). Every answer is in the page. */
import PxMakey from '../../px/PxMakey.vue'
import PxRich from '../../px/PxRich.vue'
import PxStage from '../../px/PxStage.vue'
import type { LandingContent } from '../../px/content'
import { usePxSound } from '../../px/sound'
import { talk, TALK } from './scenes'

defineProps<{ c: LandingContent }>()
const { play } = usePxSound(), on = ref(0)
const ask = (i: number) => { on.value = i; play('select') }
</script>

<template>
  <section id="faq" class="cx-s cx-talk" aria-labelledby="cx-fq">
    <PxStage :scene="talk" />
    <h2 id="cx-fq" class="px-head px-out">{{ c.faq.title }}</h2>
    <div class="who"><PxMakey :key="on % 2" :motion="on % 2 ? 'Thumbs-up' : 'Think'" :k="TALK.k" :still="12" dark /></div>
    <ol class="ask">
      <li v-for="(f, i) in c.faq.items" :key="f.q"><button type="button" :aria-expanded="on === i" :aria-controls="'cx-a' + i" @click="ask(i)">{{ f.q }}</button><p :id="'cx-a' + i" class="box" :hidden="on !== i"><PxRich :text="f.a" /></p></li>
    </ol>
    <p class="more"><PxRich :text="c.faq.guide" /></p>
  </section>
</template>
