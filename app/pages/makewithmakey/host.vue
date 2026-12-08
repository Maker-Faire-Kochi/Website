<script setup lang="ts">
import { BUILD_DAYS, DOC_CHECKLIST, HOST_KIT } from '~~/shared/mwm/schedule'
import { CONTACT_EMAIL } from '~/composables/useCountdown'
import MwmSprintNav from '~/modules/mwm/components/MwmSprintNav.vue'
import { useMwmConfig } from '~/modules/mwm/composables/useMwmConfig'

definePageMeta({ layout: 'form' })
useSeoMeta({ title: 'Host kit · Make with Makey', description: HOST_KIT })
const { templateUrl } = useMwmConfig()
</script>

<template>
  <div class="mwm-sheet">
    <header class="field field-yellow sheet-title">
      <div class="wrap">
        <MwmSprintNav />
        <div class="hbox"><h1 class="display">Host a build day</h1></div>
        <p class="copy">{{ HOST_KIT }}</p>
        <div class="sheet-actions">
          <NuxtLink to="/makewithmakey/register" class="key key-red">Sprint sign-up</NuxtLink>
          <NuxtLink to="/makewithmakey/challenges/0" class="key">Challenge briefs</NuxtLink>
          <a v-if="templateUrl" :href="templateUrl" class="key" target="_blank" rel="noopener noreferrer">Documentation template</a>
        </div>
        <p>For help hosting a build day, <a :href="`mailto:${CONTACT_EMAIL}`">email Maker Faire Kochi</a>.</p>
      </div>
    </header>
    <section class="field field-paper sheet-body" aria-label="Host kit">
      <div class="wrap">
        <section class="sheet-ruled">
          <div class="hbox"><h2 class="display-2">What to prepare</h2></div>
          <ul>
            <li>Set up benches with power, Wi-Fi, and basic prototyping parts and tools.</li>
            <li>Assign one space lead and two or three mentors who can help with builds and documentation.</li>
            <li>Set aside ESP32 boards, sensors, OLED screens, microphones and 3D printer time. Brief participants on tool safety.</li>
          </ul>
        </section>
        <div class="sheet-columns">
          <section class="sheet-ruled">
            <div class="hbox"><h2 class="display-2">Build-day schedule</h2></div>
            <dl class="host-list">
              <div v-for="day in BUILD_DAYS" :key="day.iso">
                <dt><time :datetime="day.iso">{{ day.date }}</time> · {{ day.event }}</dt>
                <dd>{{ day.what }}</dd>
              </div>
            </dl>
          </section>
          <section class="sheet-ruled">
            <div class="hbox"><h2 class="display-2">Documentation checklist</h2></div>
            <dl class="host-list">
              <div v-for="item in DOC_CHECKLIST" :key="item.id">
                <dt>{{ item.section }}</dt>
                <dd>{{ item.needs }}</dd>
              </div>
            </dl>
          </section>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.host-list { display: grid; gap: 1rem; }
.host-list dt { font-weight: 700; }
.host-list dd { margin: 0.25rem 0 0; }
</style>
