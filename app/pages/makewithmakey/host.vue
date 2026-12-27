<script setup lang="ts">
import { DOC_CHECKLIST, HOST_KIT, istDay, istMidnight, SEALED } from '~~/shared/mwm/schedule'
import { CONTACT_EMAIL } from '~/composables/useCountdown'
import MwmSprintNav from '~/modules/mwm/components/MwmSprintNav.vue'
import { useMwmConfig } from '~/modules/mwm/composables/useMwmConfig'

definePageMeta({ layout: 'form' })
useSiteSeo('Host a Build Day · Make with Makey Host Kit',
  'Run a Make with Makey build day at your college or makerspace in Kerala: the host kit has the challenge briefs, slides, the documentation checklist and sign-up.')
useBreadcrumbs([{ name: 'Make with Makey', path: '/makewithmakey' }, { name: 'Host kit', path: '/makewithmakey/host' }])
const { templateUrl } = useMwmConfig()
const sheet = useTemplateRef<HTMLElement>('sheet')
useReveal(sheet)
const weeks = useMwmWeeks()
</script>

<template>
  <div ref="sheet" class="mwm-sheet host-sheet">
    <header class="field field-yellow sheet-title">
      <div class="wrap">
        <MwmSprintNav />
        <div class="hbox"><h1 class="display">Host a build day</h1></div>
        <p class="copy">{{ HOST_KIT }}</p>
        <div class="sheet-actions">
          <NuxtLink to="/makewithmakey/events/request" class="key key-red">Request an event</NuxtLink>
          <NuxtLink to="/makewithmakey/register" class="key">Sprint sign-up</NuxtLink>
          <NuxtLink to="/makewithmakey/challenges/0" class="key">Challenge briefs</NuxtLink>
          <a v-if="templateUrl" :href="templateUrl" class="key" target="_blank" rel="noopener noreferrer">Documentation template</a>
        </div>
        <p>For help hosting a build day, <a :href="`mailto:${CONTACT_EMAIL}`">email Maker Faire Kochi</a>.</p>
      </div>
    </header>
    <section class="field field-paper sheet-body" aria-label="Host kit">
      <div class="wrap">
        <section class="sheet-ruled" data-reveal>
          <div class="hbox"><h2 class="display-2">What to prepare</h2></div>
          <ul>
            <li>Set up benches with power, Wi-Fi, and basic prototyping parts and tools.</li>
            <li>Assign one space lead and two or three mentors who can help with builds and documentation.</li>
            <li>Set aside ESP32 boards, sensors, OLED screens, microphones and 3D printer time. Brief participants on tool safety.</li>
          </ul>
        </section>
        <div class="sheet-columns" data-reveal-stagger>
          <section class="sheet-ruled" data-reveal>
            <div class="hbox"><h2 class="display-2">Build-day schedule</h2></div>
            <dl class="host-list">
              <div v-for="{ id, build } in weeks" :key="id">
                <template v-if="build">
                  <dt><time :datetime="build.date">{{ istDay(istMidnight(build.date)) }}</time> · {{ build.event }}</dt>
                  <dd>{{ build.what }}</dd>
                </template>
                <template v-else>
                  <dt>Week {{ id }}</dt>
                  <dd>{{ SEALED }}</dd>
                </template>
              </div>
            </dl>
          </section>
          <section class="sheet-ruled" data-reveal>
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

<style>
/*
 * Motion (root state + reduced motion; useReveal: below the fold only, final under Pause).
 * Each ruled block rises in while its top rule is drawn across, left to right, like a sheet
 * being ruled up; its list items follow one by one.
 */
@media (prefers-reduced-motion: no-preference) {
  html[data-motion='running'] .host-sheet .sheet-ruled:is([data-reveal-state='pending'], [data-reveal-state='entered']) {
    position: relative;
    border-top-color: transparent;
    --host-delay: calc(var(--reveal-i, 0) * 90ms);
  }

  html[data-motion='running'] .host-sheet .sheet-ruled:is([data-reveal-state='pending'], [data-reveal-state='entered'])::before {
    position: absolute;
    inset: -0.125rem 0 auto;
    height: 0.125rem;
    background: currentColor;
    transform-origin: 0 50%;
    content: '';
  }

  html[data-motion='running'] .host-sheet .sheet-ruled[data-reveal-state='pending']::before { transform: scaleX(0); }
  html[data-motion='running'] .host-sheet .sheet-ruled[data-reveal-state='entered']::before {
    animation: host-rule 560ms var(--ease-out) var(--host-delay) backwards;
  }

  html[data-motion='running'] .host-sheet .sheet-ruled[data-reveal-state='entered'] > .hbox {
    animation: host-rise 360ms var(--ease-out) calc(var(--host-delay) + 120ms) backwards;
  }

  html[data-motion='running'] .host-sheet .sheet-ruled[data-reveal-state='entered'] :is(li, .host-list > div) {
    animation: host-rise 320ms var(--ease-out) calc(var(--host-delay) + 200ms) backwards;
  }
  html[data-motion='running'] .host-sheet .sheet-ruled[data-reveal-state='entered'] :is(li, .host-list > div):nth-child(2) { animation-delay: calc(var(--host-delay) + 250ms); }
  html[data-motion='running'] .host-sheet .sheet-ruled[data-reveal-state='entered'] :is(li, .host-list > div):nth-child(3) { animation-delay: calc(var(--host-delay) + 300ms); }
  html[data-motion='running'] .host-sheet .sheet-ruled[data-reveal-state='entered'] :is(li, .host-list > div):nth-child(4) { animation-delay: calc(var(--host-delay) + 350ms); }
  html[data-motion='running'] .host-sheet .sheet-ruled[data-reveal-state='entered'] :is(li, .host-list > div):nth-child(n + 5) { animation-delay: calc(var(--host-delay) + 400ms); }
}

@keyframes host-rule {
  from { transform: scaleX(0); }
  to { transform: scaleX(1); }
}

@keyframes host-rise {
  from { opacity: 0; transform: translateY(0.5rem); }
  to { opacity: 1; transform: translateY(0); }
}
</style>
