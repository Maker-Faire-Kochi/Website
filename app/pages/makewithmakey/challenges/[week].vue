<script setup lang="ts">
import { WEEKS } from '~~/shared/mwm/schedule'
import type { MwmChallenge } from '~~/shared/mwm/types'
import MwmSprintNav from '~/modules/mwm/components/MwmSprintNav.vue'
import { FINAL_LABEL, FINAL_MINUTE } from '~/modules/mwm/composables/phase'

definePageMeta({ layout: 'form', key: route => route.path })

const param = encodeURIComponent(String(useRoute().params.week))
const { data, error } = await useFetch<MwmChallenge>(`/api/mwm/challenges/${param}`, { credentials: 'omit' })
if (error.value) throw createError({
  statusCode: error.value.statusCode ?? 500,
  statusMessage: error.value.statusCode === 404 ? 'Challenge not found' : 'Challenge unavailable',
  fatal: true,
})

const brief = computed(() => data.value && 'summary' in data.value ? data.value : null)
const week = computed(() => WEEKS.find(({ id }) => id === data.value?.id))
const dropTime = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })

useSeoMeta({
  title: () => `${data.value?.label} · Make with Makey`,
  description: () => brief.value?.summary,
})
</script>

<template>
  <div v-if="data" class="mwm-sheet">
    <header class="field field-yellow sheet-title">
      <div class="wrap">
        <MwmSprintNav />
        <p class="label">Week {{ data.id }}<template v-if="!brief"> · Locked</template></p>
        <div class="hbox"><h1 class="display">{{ data.label }}</h1></div>
        <p v-if="brief" class="copy">{{ brief.summary }}</p>
        <p v-else class="copy">
          Drops <time :datetime="data.dropsAt">{{ week?.opensLabel }}, {{ dropTime.format(new Date(data.dropsAt)) }} IST</time>.
        </p>
      </div>
    </header>

    <section class="field field-paper sheet-body" aria-label="Sprint challenges">
      <div class="wrap">
        <template v-if="brief">
          <div class="sheet-columns">
            <section class="sheet-ruled">
              <div class="hbox"><h2 class="display-2">Must have</h2></div>
              <ul><li v-for="item in brief.mustHave" :key="item">{{ item }}</li></ul>
            </section>
            <section v-if="brief.stretch.length" class="sheet-ruled">
              <div class="hbox"><h2 class="display-2">Stretch</h2></div>
              <ul><li v-for="item in brief.stretch" :key="item">{{ item }}</li></ul>
            </section>
            <section class="sheet-ruled">
              <div class="hbox"><h2 class="display-2">Starting points</h2></div>
              <p>{{ brief.startingPoints }}</p>
            </section>
            <section class="sheet-ruled">
              <div class="hbox"><h2 class="display-2">Why it matters here</h2></div>
              <p>{{ brief.whyHere }}</p>
            </section>
          </div>
          <div class="sheet-ruled">
            <p v-if="week?.onTimeEnds">
              On-time deadline <time :datetime="week.onTimeEnds.toISOString()">{{ week.onTimeLabel }}</time>
            </p>
            <p>Final deadline <time :datetime="FINAL_MINUTE.toISOString()">{{ FINAL_LABEL }}</time></p>
            <NuxtLink to="/makewithmakey/submit" class="key key-red">Submit a build</NuxtLink>
          </div>
        </template>
        <nav class="sheet-actions" aria-label="Challenge weeks">
          <NuxtLink v-for="w in WEEKS" :key="w.id" :to="`/makewithmakey/challenges/${w.id}`" class="key"
            :class="{ 'is-lit': w.id === data.id }" :aria-current="w.id === data.id ? 'page' : undefined">
            Week {{ w.id }}
          </NuxtLink>
        </nav>
      </div>
    </section>
  </div>
</template>
